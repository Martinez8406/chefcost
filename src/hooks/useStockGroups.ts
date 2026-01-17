import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface StockGroup {
  id: string;
  name: string;
  unit: 'kg' | 'szt' | 'l';
  yellow_threshold: number;
  red_threshold: number;
  created_at: Date;
  updated_at: Date;
}

export interface StockGroupWithStatus extends StockGroup {
  total_stock: number;
  status: 'red' | 'yellow' | 'ok';
  product_count: number;
}

export function useStockGroups(userId: string | undefined) {
  const [groups, setGroups] = useState<StockGroup[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchGroups = useCallback(async () => {
    if (!userId) {
      setGroups([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('stock_groups')
        .select('*')
        .eq('user_id', userId)
        .order('name', { ascending: true });

      if (error) throw error;

      const groupsData: StockGroup[] = (data || []).map((item) => ({
        id: item.id,
        name: item.name,
        unit: item.unit as 'kg' | 'szt' | 'l',
        yellow_threshold: Number(item.yellow_threshold),
        red_threshold: Number(item.red_threshold),
        created_at: new Date(item.created_at),
        updated_at: new Date(item.updated_at),
      }));

      setGroups(groupsData);
    } catch (error) {
      console.error('Error fetching stock groups:', error);
      toast.error('Błąd podczas pobierania grup magazynowych');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  const addGroup = useCallback(
    async (group: Omit<StockGroup, 'id' | 'created_at' | 'updated_at'>) => {
      if (!userId) return null;

      try {
        const { data, error } = await supabase
          .from('stock_groups')
          .insert({
            user_id: userId,
            name: group.name,
            unit: group.unit,
            yellow_threshold: group.yellow_threshold,
            red_threshold: group.red_threshold,
          })
          .select()
          .single();

        if (error) throw error;

        const newGroup: StockGroup = {
          id: data.id,
          name: data.name,
          unit: data.unit as 'kg' | 'szt' | 'l',
          yellow_threshold: Number(data.yellow_threshold),
          red_threshold: Number(data.red_threshold),
          created_at: new Date(data.created_at),
          updated_at: new Date(data.updated_at),
        };

        setGroups((prev) => [...prev, newGroup].sort((a, b) => a.name.localeCompare(b.name)));
        toast.success('Grupa magazynowa utworzona');
        return newGroup;
      } catch (error) {
        console.error('Error adding stock group:', error);
        toast.error('Błąd podczas tworzenia grupy magazynowej');
        return null;
      }
    },
    [userId]
  );

  const updateGroup = useCallback(
    async (id: string, updates: Partial<Omit<StockGroup, 'id' | 'created_at' | 'updated_at'>>) => {
      try {
        const { data, error } = await supabase
          .from('stock_groups')
          .update(updates)
          .eq('id', id)
          .select()
          .single();

        if (error) throw error;

        const updatedGroup: StockGroup = {
          id: data.id,
          name: data.name,
          unit: data.unit as 'kg' | 'szt' | 'l',
          yellow_threshold: Number(data.yellow_threshold),
          red_threshold: Number(data.red_threshold),
          created_at: new Date(data.created_at),
          updated_at: new Date(data.updated_at),
        };

        setGroups((prev) =>
          prev.map((g) => (g.id === id ? updatedGroup : g)).sort((a, b) => a.name.localeCompare(b.name))
        );
        toast.success('Grupa zaktualizowana');
        return updatedGroup;
      } catch (error) {
        console.error('Error updating stock group:', error);
        toast.error('Błąd podczas aktualizacji grupy');
        return null;
      }
    },
    []
  );

  const deleteGroup = useCallback(async (id: string) => {
    try {
      const { error } = await supabase.from('stock_groups').delete().eq('id', id);

      if (error) throw error;

      setGroups((prev) => prev.filter((g) => g.id !== id));
      toast.success('Grupa usunięta');
    } catch (error) {
      console.error('Error deleting stock group:', error);
      toast.error('Błąd podczas usuwania grupy');
    }
  }, []);

  const clearAll = useCallback(async () => {
    if (!userId) return;

    try {
      // First, unassign all products from groups
      const { error: productsError } = await supabase
        .from('base_products')
        .update({ stock_group_id: null })
        .eq('user_id', userId);

      if (productsError) throw productsError;

      // Then delete all stock groups
      const { error: groupsError } = await supabase
        .from('stock_groups')
        .delete()
        .eq('user_id', userId);

      if (groupsError) throw groupsError;

      setGroups([]);
      toast.success('Wszystkie grupy zostały usunięte');
    } catch (error) {
      console.error('Error clearing stock groups:', error);
      toast.error('Błąd podczas czyszczenia grup');
    }
  }, [userId]);

  return {
    groups,
    loading,
    addGroup,
    updateGroup,
    deleteGroup,
    clearAll,
    refetch: fetchGroups,
  };
}
