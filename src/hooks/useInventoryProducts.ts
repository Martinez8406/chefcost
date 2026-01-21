import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { InvoiceEntry, LineItem } from '@/types/invoice';
import { ProductAlias } from '@/hooks/useProductAliases';

export interface InventoryProduct {
  id: string;
  product_name: string;
  unit: 'kg' | 'szt' | 'l';
  current_stock: number;
  yellow_threshold: number;
  red_threshold: number;
  stock_group_id: string | null;
  created_at: Date;
  updated_at: Date;
}

export type InventoryAlertStatus = 'red' | 'yellow' | 'ok';

export interface InventoryProductWithStatus extends InventoryProduct {
  status: InventoryAlertStatus;
  calculated_stock: number; // Stock calculated from invoices
  effective_stock: number; // Total effective stock (invoices + corrections)
}

export function getInventoryStatus(
  currentStock: number,
  yellowThreshold: number,
  redThreshold: number
): InventoryAlertStatus {
  // If both thresholds are 0, alerts are disabled
  if (yellowThreshold === 0 && redThreshold === 0) return 'ok';
  
  if (currentStock <= redThreshold) return 'red';
  if (currentStock <= yellowThreshold) return 'yellow';
  return 'ok';
}

// Helper to normalize name for comparison - remove extra spaces and lowercase
function normalizeProductName(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, ' ');
}

// Helper to parse quantity that might be in Polish format (comma as decimal separator)
function parseQuantity(quantity: string | number): number {
  if (typeof quantity === 'number') return quantity;
  if (!quantity) return 0;
  
  // Remove units like "kg", "szt", "x" from the string
  let cleaned = String(quantity).replace(/[a-zA-Z\s]/g, '').trim();
  // Replace comma with dot for decimal
  cleaned = cleaned.replace(',', '.');
  return parseFloat(cleaned) || 0;
}

// Check if a name contains any of the search terms
function nameContainsProduct(itemName: string, productName: string): boolean {
  const normalizedItem = normalizeProductName(itemName);
  const normalizedProduct = normalizeProductName(productName);
  
  // Direct match
  if (normalizedItem === normalizedProduct) return true;
  
  // Item contains product name
  if (normalizedItem.includes(normalizedProduct)) return true;
  
  // Product words all appear in item (e.g., "jabłko czerwone" matches "jabłko pol czerwone")
  const productWords = normalizedProduct.split(' ').filter(w => w.length > 2);
  if (productWords.length > 0 && productWords.every(word => normalizedItem.includes(word))) {
    return true;
  }
  
  return false;
}

// Helper to calculate stock from invoices for a product and its aliases
function calculateStockFromInvoices(
  productId: string,
  productName: string,
  invoices: InvoiceEntry[],
  aliases: ProductAlias[]
): number {
  // Get all names that map to this product (product name + all alias invoice_names)
  const productAliases = aliases.filter(a => a.base_product_id === productId);
  
  // Build a list of all names that should match this product
  const allNames: string[] = [productName];
  
  productAliases.forEach(alias => {
    allNames.push(alias.invoice_name);
    allNames.push(alias.normalized_name);
  });

  let totalWeight = 0;
  let totalPieces = 0;

  invoices.forEach(invoice => {
    invoice.data.line_items.forEach((item: LineItem) => {
      const itemProductName = item.product_name || '';
      const itemBaseName = item.base_product || '';
      
      // Check if this item matches any of the product names or aliases
      const matches = allNames.some(name => 
        nameContainsProduct(itemProductName, name) || 
        nameContainsProduct(itemBaseName, name)
      );
      
      if (matches) {
        const quantity = parseQuantity(item.quantity);
        const packageWeight = item.package_weight ? Number(item.package_weight) : null;
        
        // Determine if it's weight or pieces based on decimals or package_weight
        const hasDecimals = quantity !== Math.floor(quantity);
        if (hasDecimals || packageWeight) {
          // It's weight
          totalWeight += packageWeight ? quantity * packageWeight : quantity;
        } else {
          totalPieces += quantity;
        }
      }
    });
  });

  // Return combined (prefer weight if available, otherwise pieces)
  return totalWeight > 0 ? totalWeight : totalPieces;
}

interface UseInventoryProductsOptions {
  invoices?: InvoiceEntry[];
  aliases?: ProductAlias[];
}

export function useInventoryProducts(userId: string | undefined, options: UseInventoryProductsOptions = {}) {
  const { invoices = [], aliases = [] } = options;
  const [products, setProducts] = useState<InventoryProduct[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchProducts = useCallback(async () => {
    if (!userId) {
      setProducts([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('base_products')
        .select('*')
        .eq('user_id', userId)
        .order('product_name', { ascending: true });

      if (error) throw error;

      const productsData: InventoryProduct[] = (data || []).map((item) => ({
        id: item.id,
        product_name: item.product_name,
        unit: item.unit as 'kg' | 'szt' | 'l',
        current_stock: Number(item.current_stock),
        yellow_threshold: Number(item.yellow_threshold),
        red_threshold: Number(item.red_threshold),
        stock_group_id: item.stock_group_id || null,
        created_at: new Date(item.created_at),
        updated_at: new Date(item.updated_at),
      }));

      setProducts(productsData);
    } catch (error) {
      console.error('Error fetching inventory products:', error);
      toast.error('Błąd podczas pobierania produktów magazynowych');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Calculate products with status including invoice-based stock + manual current_stock
  const productsWithStatus = useMemo((): InventoryProductWithStatus[] => {
    return products.map((product) => {
      // Calculate stock from invoices (considering aliases)
      const calculatedStock = calculateStockFromInvoices(
        product.id,
        product.product_name,
        invoices,
        aliases
      );

      // Total stock = invoice stock + manual current_stock (corrections/additions)
      const effectiveStock = calculatedStock + product.current_stock;

      return {
        ...product,
        calculated_stock: calculatedStock,
        effective_stock: effectiveStock,
        // Keep original current_stock for display purposes
        current_stock: product.current_stock,
        status: getInventoryStatus(
          effectiveStock,
          product.yellow_threshold,
          product.red_threshold
        ),
      };
    });
  }, [products, invoices, aliases]);

  const addProduct = useCallback(
    async (product: Omit<InventoryProduct, 'id' | 'created_at' | 'updated_at'>) => {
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

        const newProduct: InventoryProduct = {
          id: data.id,
          product_name: data.product_name,
          unit: data.unit as 'kg' | 'szt' | 'l',
          current_stock: Number(data.current_stock),
          yellow_threshold: Number(data.yellow_threshold),
          red_threshold: Number(data.red_threshold),
          stock_group_id: data.stock_group_id || null,
          created_at: new Date(data.created_at),
          updated_at: new Date(data.updated_at),
        };

        setProducts((prev) => [...prev, newProduct].sort((a, b) => 
          a.product_name.localeCompare(b.product_name)
        ));

        toast.success('Produkt dodany do magazynu');
        return newProduct;
      } catch (error) {
        console.error('Error adding inventory product:', error);
        toast.error('Błąd podczas dodawania produktu');
        return null;
      }
    },
    [userId]
  );

  const updateProduct = useCallback(
    async (
      id: string,
      updates: Partial<Omit<InventoryProduct, 'id' | 'created_at' | 'updated_at'>>
    ) => {
      try {
        const { data, error } = await supabase
          .from('base_products')
          .update(updates)
          .eq('id', id)
          .select()
          .single();

        if (error) throw error;

        const updatedProduct: InventoryProduct = {
          id: data.id,
          product_name: data.product_name,
          unit: data.unit as 'kg' | 'szt' | 'l',
          current_stock: Number(data.current_stock),
          yellow_threshold: Number(data.yellow_threshold),
          red_threshold: Number(data.red_threshold),
          stock_group_id: data.stock_group_id || null,
          created_at: new Date(data.created_at),
          updated_at: new Date(data.updated_at),
        };

        setProducts((prev) =>
          prev.map((p) => (p.id === id ? updatedProduct : p))
        );

        toast.success('Produkt zaktualizowany');
        return updatedProduct;
      } catch (error) {
        console.error('Error updating inventory product:', error);
        toast.error('Błąd podczas aktualizacji produktu');
        return null;
      }
    },
    []
  );

  const deleteProduct = useCallback(async (id: string) => {
    try {
      const { error } = await supabase
        .from('base_products')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setProducts((prev) => prev.filter((p) => p.id !== id));
      toast.success('Produkt usunięty');
    } catch (error) {
      console.error('Error deleting inventory product:', error);
      toast.error('Błąd podczas usuwania produktu');
    }
  }, []);

  // Assign product to a stock group
  const assignToGroup = useCallback(
    async (productId: string, groupId: string | null) => {
      try {
        const { data, error } = await supabase
          .from('base_products')
          .update({ stock_group_id: groupId })
          .eq('id', productId)
          .select()
          .single();

        if (error) throw error;

        const updatedProduct: InventoryProduct = {
          id: data.id,
          product_name: data.product_name,
          unit: data.unit as 'kg' | 'szt' | 'l',
          current_stock: Number(data.current_stock),
          yellow_threshold: Number(data.yellow_threshold),
          red_threshold: Number(data.red_threshold),
          stock_group_id: data.stock_group_id || null,
          created_at: new Date(data.created_at),
          updated_at: new Date(data.updated_at),
        };

        setProducts((prev) =>
          prev.map((p) => (p.id === productId ? updatedProduct : p))
        );

        toast.success(groupId ? 'Produkt przypisany do grupy' : 'Produkt usunięty z grupy');
        return updatedProduct;
      } catch (error) {
        console.error('Error assigning product to group:', error);
        toast.error('Błąd podczas przypisywania produktu do grupy');
        return null;
      }
    },
    []
  );

  // Clear all products for this user
  const clearAll = useCallback(async () => {
    if (!userId) return;
    
    try {
      // First delete all aliases (they reference base_products)
      const { error: aliasError } = await supabase
        .from('product_aliases')
        .delete()
        .eq('user_id', userId);
      
      if (aliasError) throw aliasError;
      
      // Then delete all products
      const { error: productError } = await supabase
        .from('base_products')
        .delete()
        .eq('user_id', userId);
      
      if (productError) throw productError;
      
      setProducts([]);
      toast.success('Magazyn został wyczyszczony');
    } catch (error) {
      console.error('Error clearing inventory:', error);
      toast.error('Błąd podczas czyszczenia magazynu');
    }
  }, [userId]);

  // Get only products with alerts (red or yellow status)
  const alertProducts = productsWithStatus
    .filter((p) => p.status !== 'ok')
    .sort((a, b) => {
      // Sort by status priority: red first, then yellow
      if (a.status === 'red' && b.status !== 'red') return -1;
      if (a.status !== 'red' && b.status === 'red') return 1;
      return a.product_name.localeCompare(b.product_name);
    });

  const hasRedAlert = productsWithStatus.some((p) => p.status === 'red');
  const hasYellowAlert = productsWithStatus.some((p) => p.status === 'yellow');

  return {
    products: productsWithStatus,
    alertProducts,
    loading,
    addProduct,
    updateProduct,
    deleteProduct,
    assignToGroup,
    clearAll,
    hasRedAlert,
    hasYellowAlert,
    refetch: fetchProducts,
  };
}
