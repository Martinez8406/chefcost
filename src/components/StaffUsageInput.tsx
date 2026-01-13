import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Users, Sparkles, Loader2, Plus, Check } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { StaffUsageEntry } from '@/types/invoice';

interface ParsedUsage {
  product_base: string;
  product_variant: string;
  quantity_used: string;
  unit_cost: number | null;
  cost_purpose: string;
  note: string;
}

interface StaffUsageInputProps {
  onAddUsage: (usage: StaffUsageEntry) => void;
}

export const StaffUsageInput = ({ onAddUsage }: StaffUsageInputProps) => {
  const [userInput, setUserInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [parsedData, setParsedData] = useState<ParsedUsage | null>(null);

  const handleParse = async () => {
    if (!userInput.trim()) {
      toast.error('Wpisz opis zużycia produktu');
      return;
    }

    setIsProcessing(true);
    setParsedData(null);

    try {
      const { data, error } = await supabase.functions.invoke('parse-staff-usage', {
        body: { userInput }
      });

      if (error) {
        console.error('Edge function error:', error);
        toast.error('Błąd podczas przetwarzania');
        return;
      }

      if (data?.error) {
        console.error('API error:', data.error);
        toast.error(data.error);
        return;
      }

      if (data?.data) {
        setParsedData(data.data);
        toast.success('Dane zostały przetworzone!');
      }
    } catch (err) {
      console.error('Error parsing usage:', err);
      toast.error('Wystąpił błąd');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirm = () => {
    if (!parsedData) return;

    const newEntry: StaffUsageEntry = {
      id: crypto.randomUUID(),
      product_base: parsedData.product_base,
      product_variant: parsedData.product_variant,
      quantity_used: parsedData.quantity_used,
      unit_cost: parsedData.unit_cost,
      cost_purpose: parsedData.cost_purpose,
      note: parsedData.note,
      createdAt: new Date()
    };

    onAddUsage(newEntry);
    setUserInput('');
    setParsedData(null);
    toast.success('Zużycie zostało dodane');
  };

  const handleClear = () => {
    setUserInput('');
    setParsedData(null);
  };

  return (
    <Card className="shadow-elevated">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Users className="w-5 h-5 text-primary" />
          Rejestruj zużycie dla personelu
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Textarea
            placeholder="Opisz zużycie naturalnym językiem, np.: Zrobiliśmy dziś kotlety mielone z wieprzowiny dla personelu – zeszło około 5 kg"
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            className="min-h-[100px] resize-none"
            disabled={isProcessing}
          />
          <p className="text-xs text-muted-foreground">
            Wpisz naturalnym językiem co zostało zużyte na posiłki pracownicze
          </p>
        </div>

        {!parsedData && (
          <Button 
            onClick={handleParse} 
            disabled={isProcessing || !userInput.trim()}
            className="w-full gap-2"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Przetwarzam...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Rozpoznaj produkt
              </>
            )}
          </Button>
        )}

        {parsedData && (
          <div className="space-y-4 animate-slide-up">
            <div className="bg-secondary/30 rounded-lg p-4 space-y-3">
              <h4 className="font-medium text-sm text-foreground">Rozpoznane dane:</h4>
              
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-muted-foreground">Produkt bazowy:</span>
                  <p className="font-medium">{parsedData.product_base}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Wariant:</span>
                  <Badge variant="outline" className="mt-1">
                    {parsedData.product_variant}
                  </Badge>
                </div>
                <div>
                  <span className="text-muted-foreground">Ilość:</span>
                  <p className="font-medium">{parsedData.quantity_used}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Koszt jedn.:</span>
                  <p className="font-medium">
                    {parsedData.unit_cost !== null ? `${parsedData.unit_cost.toFixed(2)} zł` : 'nie podano'}
                  </p>
                </div>
              </div>
              
              {parsedData.note && (
                <div className="text-sm">
                  <span className="text-muted-foreground">Notatka:</span>
                  <p className="italic text-foreground">{parsedData.note}</p>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <Button 
                variant="outline" 
                onClick={handleClear}
                className="flex-1"
              >
                Anuluj
              </Button>
              <Button 
                onClick={handleConfirm}
                className="flex-1 gap-2"
              >
                <Check className="w-4 h-4" />
                Potwierdź i dodaj
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
