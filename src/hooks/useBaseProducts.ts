import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface BaseProduct {
  id: string;
  product_name: string;
  unit: 'kg' | 'szt' | 'l';
  current_stock: number;
  yellow_threshold: number;
  red_threshold: number;
  created_at: Date;
  updated_at: Date;
}

export interface ProductAlias {
  id: string;
  invoice_name: string;
  normalized_name: string;
  supplier_name: string | null;
  base_product_id: string;
  created_at: Date;
  updated_at: Date;
}

export type InventoryAlertStatus = 'red' | 'yellow' | 'ok';

export interface BaseProductWithStatus extends BaseProduct {
  status: InventoryAlertStatus;
  aliases: ProductAlias[];
}

// Text normalization function (matching DB function)
export function normalizeProductName(name: string): string {
  const polishMap: Record<string, string> = {
    'ą': 'a', 'ć': 'c', 'ę': 'e', 'ł': 'l', 'ń': 'n',
    'ó': 'o', 'ś': 's', 'ź': 'z', 'ż': 'z',
    'Ą': 'A', 'Ć': 'C', 'Ę': 'E', 'Ł': 'L', 'Ń': 'N',
    'Ó': 'O', 'Ś': 'S', 'Ź': 'Z', 'Ż': 'Z'
  };
  
  return name
    .replace(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g, char => polishMap[char] || char)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function getInventoryStatus(
  currentStock: number,
  yellowThreshold: number,
  redThreshold: number
): InventoryAlertStatus {
  if (currentStock <= redThreshold) return 'red';
  if (currentStock <= yellowThreshold) return 'yellow';
  return 'ok';
}

export function useBaseProducts(userId: string | undefined) {
  const [products, setProducts] = useState<BaseProductWithStatus[]>([]);
  const [aliases, setAliases] = useState<ProductAlias[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchProducts = useCallback(async () => {
    if (!userId) {
      setProducts([]);
      setAliases([]);
      setLoading(false);
      return;
    }

    try {
      // Fetch base products
      const { data: productsData, error: productsError } = await supabase
        .from('base_products')
        .select('*')
        .eq('user_id', userId)
        .order('product_name', { ascending: true });

      if (productsError) throw productsError;

      // Fetch all aliases
      const { data: aliasesData, error: aliasesError } = await supabase
        .from('product_aliases')
        .select('*')
        .eq('user_id', userId);

      if (aliasesError) throw aliasesError;

      const aliasesList: ProductAlias[] = (aliasesData || []).map(item => ({
        id: item.id,
        invoice_name: item.invoice_name,
        normalized_name: item.normalized_name,
        supplier_name: item.supplier_name,
        base_product_id: item.base_product_id,
        created_at: new Date(item.created_at),
        updated_at: new Date(item.updated_at),
      }));

      setAliases(aliasesList);

      const productsWithStatus: BaseProductWithStatus[] = (productsData || []).map((item) => ({
        id: item.id,
        product_name: item.product_name,
        unit: item.unit as 'kg' | 'szt' | 'l',
        current_stock: Number(item.current_stock),
        yellow_threshold: Number(item.yellow_threshold),
        red_threshold: Number(item.red_threshold),
        created_at: new Date(item.created_at),
        updated_at: new Date(item.updated_at),
        status: getInventoryStatus(
          Number(item.current_stock),
          Number(item.yellow_threshold),
          Number(item.red_threshold)
        ),
        aliases: aliasesList.filter(a => a.base_product_id === item.id),
      }));

      setProducts(productsWithStatus);
    } catch (error) {
      console.error('Error fetching base products:', error);
      toast.error('Błąd podczas pobierania produktów');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Find base product by invoice name (using aliases)
  const findBaseProductByInvoiceName = useCallback(
    (invoiceName: string): BaseProductWithStatus | null => {
      const normalized = normalizeProductName(invoiceName);
      const alias = aliases.find(a => a.normalized_name === normalized);
      if (alias) {
        return products.find(p => p.id === alias.base_product_id) || null;
      }
      return null;
    },
    [aliases, products]
  );

  // Check if invoice name is already mapped
  const isInvoiceNameMapped = useCallback(
    (invoiceName: string): boolean => {
      const normalized = normalizeProductName(invoiceName);
      return aliases.some(a => a.normalized_name === normalized);
    },
    [aliases]
  );

  // Add new base product
  const addBaseProduct = useCallback(
    async (product: Omit<BaseProduct, 'id' | 'created_at' | 'updated_at'>) => {
      if (!userId) return null;

      try {
        const { data, error } = await supabase
          .from('base_products')
          .insert({
            user_id: userId,
            product_name: product.product_name,
            unit: product.unit,
            current_stock: product.current_stock,
            yellow_threshold: product.yellow_threshold,
            red_threshold: product.red_threshold,
          })
          .select()
          .single();

        if (error) throw error;

        // Auto-create alias with same name
        const normalizedName = normalizeProductName(product.product_name);
        await supabase
          .from('product_aliases')
          .insert({
            user_id: userId,
            invoice_name: product.product_name,
            normalized_name: normalizedName,
            base_product_id: data.id,
          });

        await fetchProducts();
        toast.success('Produkt dodany do magazynu');
        return data;
      } catch (error) {
        console.error('Error adding base product:', error);
        toast.error('Błąd podczas dodawania produktu');
        return null;
      }
    },
    [userId, fetchProducts]
  );

  // Update base product
  const updateBaseProduct = useCallback(
    async (
      id: string,
      updates: Partial<Omit<BaseProduct, 'id' | 'created_at' | 'updated_at'>>
    ) => {
      try {
        const { data, error } = await supabase
          .from('base_products')
          .update(updates)
          .eq('id', id)
          .select()
          .single();

        if (error) throw error;

        await fetchProducts();
        toast.success('Produkt zaktualizowany');
        return data;
      } catch (error) {
        console.error('Error updating base product:', error);
        toast.error('Błąd podczas aktualizacji produktu');
        return null;
      }
    },
    [fetchProducts]
  );

  // Delete base product (aliases will be cascade deleted)
  const deleteBaseProduct = useCallback(async (id: string) => {
    try {
      const { error } = await supabase
        .from('base_products')
        .delete()
        .eq('id', id);

      if (error) throw error;

      await fetchProducts();
      toast.success('Produkt usunięty');
    } catch (error) {
      console.error('Error deleting base product:', error);
      toast.error('Błąd podczas usuwania produktu');
    }
  }, [fetchProducts]);

  // Add alias to base product
  const addAlias = useCallback(
    async (baseProductId: string, invoiceName: string, supplierName?: string) => {
      if (!userId) return null;

      const normalizedName = normalizeProductName(invoiceName);

      // Check if alias already exists
      const existing = aliases.find(a => a.normalized_name === normalizedName);
      if (existing) {
        toast.error('Taki alias już istnieje');
        return null;
      }

      try {
        const { data, error } = await supabase
          .from('product_aliases')
          .insert({
            user_id: userId,
            invoice_name: invoiceName,
            normalized_name: normalizedName,
            supplier_name: supplierName || null,
            base_product_id: baseProductId,
          })
          .select()
          .single();

        if (error) throw error;

        await fetchProducts();
        toast.success('Alias dodany');
        return data;
      } catch (error) {
        console.error('Error adding alias:', error);
        toast.error('Błąd podczas dodawania aliasu');
        return null;
      }
    },
    [userId, aliases, fetchProducts]
  );

  // Delete alias
  const deleteAlias = useCallback(async (aliasId: string) => {
    try {
      const { error } = await supabase
        .from('product_aliases')
        .delete()
        .eq('id', aliasId);

      if (error) throw error;

      await fetchProducts();
      toast.success('Alias usunięty');
    } catch (error) {
      console.error('Error deleting alias:', error);
      toast.error('Błąd podczas usuwania aliasu');
    }
  }, [fetchProducts]);

  // Update alias (change base product assignment)
  const updateAlias = useCallback(
    async (aliasId: string, newBaseProductId: string) => {
      try {
        const { error } = await supabase
          .from('product_aliases')
          .update({ base_product_id: newBaseProductId })
          .eq('id', aliasId);

        if (error) throw error;

        await fetchProducts();
        toast.success('Przypisanie zmienione');
      } catch (error) {
        console.error('Error updating alias:', error);
        toast.error('Błąd podczas zmiany przypisania');
      }
    },
    [fetchProducts]
  );

  // Update stock for a base product
  const updateStock = useCallback(
    async (baseProductId: string, stockChange: number) => {
      const product = products.find(p => p.id === baseProductId);
      if (!product) return;

      const newStock = product.current_stock + stockChange;
      await updateBaseProduct(baseProductId, { current_stock: Math.max(0, newStock) });
    },
    [products, updateBaseProduct]
  );

  // Get products with alerts
  const alertProducts = products
    .filter((p) => p.status !== 'ok')
    .sort((a, b) => {
      if (a.status === 'red' && b.status !== 'red') return -1;
      if (a.status !== 'red' && b.status === 'red') return 1;
      return a.product_name.localeCompare(b.product_name);
    });

  const hasRedAlert = products.some((p) => p.status === 'red');
  const hasYellowAlert = products.some((p) => p.status === 'yellow');

  return {
    products,
    aliases,
    alertProducts,
    loading,
    addBaseProduct,
    updateBaseProduct,
    deleteBaseProduct,
    addAlias,
    deleteAlias,
    updateAlias,
    updateStock,
    findBaseProductByInvoiceName,
    isInvoiceNameMapped,
    hasRedAlert,
    hasYellowAlert,
    refetch: fetchProducts,
  };
}
