import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface AllowedEmail {
  id: string;
  email: string;
  created_at: string;
  used_at: string | null;
}

export const useAllowedEmails = () => {
  const queryClient = useQueryClient();

  const { data: allowedEmails = [], isLoading } = useQuery({
    queryKey: ['allowed-emails'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('allowed_emails')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as AllowedEmail[];
    },
  });

  const addEmail = useMutation({
    mutationFn: async (email: string) => {
      const { error } = await supabase
        .from('allowed_emails')
        .insert({ email: email.toLowerCase().trim() });
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['allowed-emails'] });
      toast.success('Email dodany do whitelisty');
    },
    onError: (error: Error) => {
      if (error.message.includes('duplicate')) {
        toast.error('Ten email już istnieje na liście');
      } else {
        toast.error('Błąd dodawania emaila: ' + error.message);
      }
    },
  });

  const deleteEmail = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('allowed_emails')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['allowed-emails'] });
      toast.success('Email usunięty z whitelisty');
    },
    onError: (error: Error) => {
      toast.error('Błąd usuwania emaila: ' + error.message);
    },
  });

  return {
    allowedEmails,
    isLoading,
    addEmail,
    deleteEmail,
  };
};
