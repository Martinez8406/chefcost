import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Users, Sparkles, Loader2, Check, AlertCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { StaffUsageEntry, LineItem } from '@/types/invoice';
import { OnboardingTooltip } from '@/components/OnboardingTooltip';

interface ParsedUsage {
  product_base: string;
  product_variant: string;
  quantity_used: string;
  quantity_numeric: number | null;
  unit_price: number | null;
  total_cost: number | null;
  matched_product: string | null;
  cost_purpose: string;
  note: string;
}

interface StaffUsageInputProps {
  onAddUsage: (usage: StaffUsageEntry) => void;
  invoiceLineItems: LineItem[];
}

export const StaffUsageInput = ({ onAddUsage, invoiceLineItems }: StaffUsageInputProps) => {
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
        body: { 
          userInput,
          invoiceLineItems 
        }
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
      quantity_numeric: parsedData.quantity_numeric,
      unit_price: parsedData.unit_price,
      total_cost: parsedData.total_cost,
      matched_product: parsedData.matched_product,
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
          <OnboardingTooltip step="add-usage" side="top">
            <Textarea
              placeholder="Opisz zużycie naturalnym językiem, np.: Zrobiliśmy dziś kotlety mielone z wieprzowiny dla personelu – zeszło około 5 kg"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              className="min-h-[100px] resize-none"
              disabled={isProcessing}
            />
          </OnboardingTooltip>
          <p className="text-xs text-muted-foreground">
            Wpisz naturalnym językiem co zostało zużyte na posiłki pracownicze. 
            Ceny zostaną pobrane automatycznie z faktur.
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
                  <span className="text-muted-foreground">Cena jedn.:</span>
                  <p className="font-medium">
                    {parsedData.unit_price !== null 
                      ? `${parsedData.unit_price.toFixed(2)} zł` 
                      : <span className="text-muted-foreground">brak w fakturach</span>
                    }
                  </p>
                </div>
              </div>

              {/* Matched product info */}
              {parsedData.matched_product && (
                <div className="text-sm pt-2 border-t border-border">
                  <span className="text-muted-foreground">Dopasowany produkt z faktury:</span>
                  <p className="font-medium text-primary">{parsedData.matched_product}</p>
                </div>
              )}
              
              {!parsedData.matched_product && invoiceLineItems.length > 0 && (
                <div className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400 pt-2 border-t border-border">
                  <AlertCircle className="w-4 h-4" />
                  <span>Nie znaleziono pasującego produktu w fakturach</span>
                </div>
              )}

              {/* Total cost */}
              <div className="bg-primary/10 rounded-lg p-3 mt-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Koszt zużycia:</span>
                  <span className="text-xl font-bold text-primary">
                    {parsedData.total_cost !== null 
                      ? `${parsedData.total_cost.toFixed(2)} zł`
                      : '—'
                    }
                  </span>
                </div>
                {parsedData.total_cost !== null && parsedData.quantity_numeric && parsedData.unit_price && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {parsedData.quantity_numeric} × {parsedData.unit_price.toFixed(2)} zł
                  </p>
                )}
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
              <OnboardingTooltip step="save-usage" side="top">
                <Button 
                  onClick={handleConfirm}
                  className="flex-1 gap-2"
                >
                  <Check className="w-4 h-4" />
                  Potwierdź i dodaj
                </Button>
              </OnboardingTooltip>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
