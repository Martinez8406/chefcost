import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface InventoryProduct {
  id: string;
  product_name: string;
  unit: 'kg' | 'szt' | 'l';
  current_stock: number;
  yellow_threshold: number;
  red_threshold: number;
  created_at: Date;
  updated_at: Date;
}

export type InventoryAlertStatus = 'red' | 'yellow' | 'ok';

export interface InventoryProductWithStatus extends InventoryProduct {
  status: InventoryAlertStatus;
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

export function useInventoryProducts(userId: string | undefined) {
  const [products, setProducts] = useState<InventoryProductWithStatus[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchProducts = useCallback(async () => {
    if (!userId) {
      setProducts([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('inventory_products')
        .select('*')
        .eq('user_id', userId)
        .order('product_name', { ascending: true });

      if (error) throw error;

      const productsWithStatus: InventoryProductWithStatus[] = (data || []).map((item) => ({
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
      }));

      setProducts(productsWithStatus);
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

  const addProduct = useCallback(
    async (product: Omit<InventoryProduct, 'id' | 'created_at' | 'updated_at'>) => {
      if (!userId) return null;

      try {
        const { data, error } = await supabase
          .from('inventory_products')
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

        const newProduct: InventoryProductWithStatus = {
          id: data.id,
          product_name: data.product_name,
          unit: data.unit as 'kg' | 'szt' | 'l',
          current_stock: Number(data.current_stock),
          yellow_threshold: Number(data.yellow_threshold),
          red_threshold: Number(data.red_threshold),
          created_at: new Date(data.created_at),
          updated_at: new Date(data.updated_at),
          status: getInventoryStatus(
            Number(data.current_stock),
            Number(data.yellow_threshold),
            Number(data.red_threshold)
          ),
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
          .from('inventory_products')
          .update(updates)
          .eq('id', id)
          .select()
          .single();

        if (error) throw error;

        const updatedProduct: InventoryProductWithStatus = {
          id: data.id,
          product_name: data.product_name,
          unit: data.unit as 'kg' | 'szt' | 'l',
          current_stock: Number(data.current_stock),
          yellow_threshold: Number(data.yellow_threshold),
          red_threshold: Number(data.red_threshold),
          created_at: new Date(data.created_at),
          updated_at: new Date(data.updated_at),
          status: getInventoryStatus(
            Number(data.current_stock),
            Number(data.yellow_threshold),
            Number(data.red_threshold)
          ),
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
        .from('inventory_products')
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

  // Get only products with alerts (red or yellow status)
  const alertProducts = products
    .filter((p) => p.status !== 'ok')
    .sort((a, b) => {
      // Sort by status priority: red first, then yellow
      if (a.status === 'red' && b.status !== 'red') return -1;
      if (a.status !== 'red' && b.status === 'red') return 1;
      return a.product_name.localeCompare(b.product_name);
    });

  const hasRedAlert = products.some((p) => p.status === 'red');
  const hasYellowAlert = products.some((p) => p.status === 'yellow');

  return {
    products,
    alertProducts,
    loading,
    addProduct,
    updateProduct,
    deleteProduct,
    hasRedAlert,
    hasYellowAlert,
    refetch: fetchProducts,
  };
}
