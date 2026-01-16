import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface ProductAlias {
  id: string;
  base_product_id: string;
  invoice_name: string;
  normalized_name: string;
  supplier_name: string | null;
  created_at: Date;
  updated_at: Date;
}

export function useProductAliases(userId: string | undefined) {
  const [aliases, setAliases] = useState<ProductAlias[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAliases = useCallback(async () => {
    if (!userId) {
      setAliases([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('product_aliases')
        .select('*')
        .eq('user_id', userId)
        .order('invoice_name', { ascending: true });

      if (error) throw error;

      const aliasesData: ProductAlias[] = (data || []).map((item) => ({
        id: item.id,
        base_product_id: item.base_product_id,
        invoice_name: item.invoice_name,
        normalized_name: item.normalized_name,
        supplier_name: item.supplier_name,
        created_at: new Date(item.created_at),
        updated_at: new Date(item.updated_at),
      }));

      setAliases(aliasesData);
    } catch (error) {
      console.error('Error fetching product aliases:', error);
      toast.error('Błąd podczas pobierania aliasów produktów');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchAliases();
  }, [fetchAliases]);

  const addAlias = useCallback(
    async (alias: { base_product_id: string; invoice_name: string; supplier_name?: string | null }) => {
      if (!userId) return null;

      const normalizedName = alias.invoice_name.toLowerCase().trim();

      try {
        const { data, error } = await supabase
          .from('product_aliases')
          .insert({
            user_id: userId,
            base_product_id: alias.base_product_id,
            invoice_name: alias.invoice_name,
            normalized_name: normalizedName,
            supplier_name: alias.supplier_name || null,
          })
          .select()
          .single();

        if (error) throw error;

        const newAlias: ProductAlias = {
          id: data.id,
          base_product_id: data.base_product_id,
          invoice_name: data.invoice_name,
          normalized_name: data.normalized_name,
          supplier_name: data.supplier_name,
          created_at: new Date(data.created_at),
          updated_at: new Date(data.updated_at),
        };

        setAliases((prev) => [...prev, newAlias].sort((a, b) => 
          a.invoice_name.localeCompare(b.invoice_name)
        ));

        return newAlias;
      } catch (error) {
        console.error('Error adding product alias:', error);
        toast.error('Błąd podczas dodawania aliasu produktu');
        return null;
      }
    },
    [userId]
  );

  const deleteAlias = useCallback(async (id: string) => {
    try {
      const { error } = await supabase
        .from('product_aliases')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setAliases((prev) => prev.filter((a) => a.id !== id));
      toast.success('Alias usunięty');
    } catch (error) {
      console.error('Error deleting product alias:', error);
      toast.error('Błąd podczas usuwania aliasu');
    }
  }, []);

  const deleteAliasesByBaseProduct = useCallback(async (baseProductId: string) => {
    try {
      const { error } = await supabase
        .from('product_aliases')
        .delete()
        .eq('base_product_id', baseProductId);

      if (error) throw error;

      setAliases((prev) => prev.filter((a) => a.base_product_id !== baseProductId));
    } catch (error) {
      console.error('Error deleting product aliases:', error);
    }
  }, []);

  // Get aliases for a specific base product
  const getAliasesForProduct = useCallback((baseProductId: string) => {
    return aliases.filter((a) => a.base_product_id === baseProductId);
  }, [aliases]);

  // Find base product ID by invoice name
  const findBaseProductByInvoiceName = useCallback((invoiceName: string) => {
    const normalizedName = invoiceName.toLowerCase().trim();
    const alias = aliases.find((a) => a.normalized_name === normalizedName);
    return alias?.base_product_id || null;
  }, [aliases]);

  return {
    aliases,
    loading,
    addAlias,
    deleteAlias,
    deleteAliasesByBaseProduct,
    getAliasesForProduct,
    findBaseProductByInvoiceName,
    refetch: fetchAliases,
  };
}
