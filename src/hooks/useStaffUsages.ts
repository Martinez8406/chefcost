import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { StaffUsageEntry } from '@/types/invoice';
import { toast } from 'sonner';

export const useStaffUsages = (userId: string | undefined) => {
  const [staffUsages, setStaffUsages] = useState<StaffUsageEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchStaffUsages = useCallback(async () => {
    if (!userId) {
      setStaffUsages([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('staff_usages')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const mappedUsages: StaffUsageEntry[] = (data || []).map((row) => ({
        id: row.id,
        product_base: row.product_base,
        product_variant: row.product_variant || '',
        quantity_used: row.quantity_used,
        quantity_numeric: row.quantity_numeric ? Number(row.quantity_numeric) : null,
        unit_price: row.unit_price ? Number(row.unit_price) : null,
        total_cost: row.total_cost ? Number(row.total_cost) : null,
        cost_purpose: row.cost_purpose || '',
        note: row.note || '',
        matched_product: row.matched_product,
        createdAt: new Date(row.created_at),
      }));

      setStaffUsages(mappedUsages);
    } catch (error) {
      console.error('Error fetching staff usages:', error);
      toast.error('Błąd podczas pobierania zużycia personelu');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchStaffUsages();
  }, [fetchStaffUsages]);

  const addStaffUsage = useCallback(async (
    usage: Omit<StaffUsageEntry, 'id' | 'createdAt'>
  ): Promise<StaffUsageEntry | null> => {
    if (!userId) return null;

    try {
      const { data, error } = await supabase
        .from('staff_usages')
        .insert({
          user_id: userId,
          product_base: usage.product_base,
          product_variant: usage.product_variant || null,
          quantity_used: usage.quantity_used,
          quantity_numeric: usage.quantity_numeric,
          unit_price: usage.unit_price,
          total_cost: usage.total_cost,
          cost_purpose: usage.cost_purpose || null,
          note: usage.note || null,
          matched_product: usage.matched_product,
        })
        .select()
        .single();

      if (error) throw error;

      const newUsage: StaffUsageEntry = {
        id: data.id,
        product_base: data.product_base,
        product_variant: data.product_variant || '',
        quantity_used: data.quantity_used,
        quantity_numeric: data.quantity_numeric ? Number(data.quantity_numeric) : null,
        unit_price: data.unit_price ? Number(data.unit_price) : null,
        total_cost: data.total_cost ? Number(data.total_cost) : null,
        cost_purpose: data.cost_purpose || '',
        note: data.note || '',
        matched_product: data.matched_product,
        createdAt: new Date(data.created_at),
      };

      setStaffUsages((prev) => [newUsage, ...prev]);
      return newUsage;
    } catch (error) {
      console.error('Error adding staff usage:', error);
      toast.error('Błąd podczas dodawania zużycia');
      return null;
    }
  }, [userId]);

  const deleteStaffUsage = useCallback(async (usageId: string) => {
    try {
      const { error } = await supabase
        .from('staff_usages')
        .delete()
        .eq('id', usageId);

      if (error) throw error;

      setStaffUsages((prev) => prev.filter((u) => u.id !== usageId));
      toast.success('Zużycie usunięte');
    } catch (error) {
      console.error('Error deleting staff usage:', error);
      toast.error('Błąd podczas usuwania zużycia');
    }
  }, []);

  return {
    staffUsages,
    loading,
    addStaffUsage,
    deleteStaffUsage,
    refetch: fetchStaffUsages,
  };
};
