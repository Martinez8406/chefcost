import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { InvoiceEntry, ExtractedInvoiceData, LineItem } from '@/types/invoice';
import { toast } from 'sonner';
import { Json } from '@/integrations/supabase/types';

export const useInvoices = (userId: string | undefined) => {
  const [invoices, setInvoices] = useState<InvoiceEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchInvoices = useCallback(async () => {
    if (!userId) {
      setInvoices([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('invoices')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const mappedInvoices: InvoiceEntry[] = (data || []).map((row) => ({
        id: row.id,
        data: {
          supplier_name: row.supplier_name,
          invoice_date: row.invoice_date,
          invoice_number: row.invoice_number,
          total_gross: row.total_gross ? Number(row.total_gross) : null,
          line_items: (row.line_items as unknown as LineItem[]) || [],
        },
        pageCount: row.page_count || 1,
        createdAt: new Date(row.created_at),
        editedTotalGross: row.edited_total_gross ? Number(row.edited_total_gross) : null,
      }));

      setInvoices(mappedInvoices);
    } catch (error) {
      console.error('Error fetching invoices:', error);
      toast.error('Błąd podczas pobierania faktur');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const addInvoice = useCallback(async (
    extractedData: ExtractedInvoiceData,
    pageCount: number
  ): Promise<InvoiceEntry | null> => {
    if (!userId) return null;

    try {
      const { data, error } = await supabase
        .from('invoices')
        .insert([{
          user_id: userId,
          supplier_name: extractedData.supplier_name,
          invoice_date: extractedData.invoice_date,
          invoice_number: extractedData.invoice_number,
          total_gross: extractedData.total_gross,
          line_items: JSON.parse(JSON.stringify(extractedData.line_items)) as Json,
          page_count: pageCount,
        }])
        .select()
        .single();

      if (error) throw error;

      const newInvoice: InvoiceEntry = {
        id: data.id,
        data: extractedData,
        pageCount: pageCount,
        createdAt: new Date(data.created_at),
        editedTotalGross: null,
      };

      setInvoices((prev) => [newInvoice, ...prev]);
      return newInvoice;
    } catch (error) {
      console.error('Error adding invoice:', error);
      toast.error('Błąd podczas dodawania faktury');
      return null;
    }
  }, [userId]);

  const updateInvoiceGross = useCallback(async (invoiceId: string, newValue: number | null) => {
    try {
      const { error } = await supabase
        .from('invoices')
        .update({ edited_total_gross: newValue })
        .eq('id', invoiceId);

      if (error) throw error;

      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === invoiceId ? { ...inv, editedTotalGross: newValue } : inv
        )
      );
    } catch (error) {
      console.error('Error updating invoice:', error);
      toast.error('Błąd podczas aktualizacji faktury');
    }
  }, []);

  const deleteInvoice = useCallback(async (invoiceId: string) => {
    try {
      const { error } = await supabase
        .from('invoices')
        .delete()
        .eq('id', invoiceId);

      if (error) throw error;

      setInvoices((prev) => prev.filter((inv) => inv.id !== invoiceId));
      toast.success('Faktura usunięta');
    } catch (error) {
      console.error('Error deleting invoice:', error);
      toast.error('Błąd podczas usuwania faktury');
    }
  }, []);

  return {
    invoices,
    loading,
    addInvoice,
    updateInvoiceGross,
    deleteInvoice,
    refetch: fetchInvoices,
  };
};
