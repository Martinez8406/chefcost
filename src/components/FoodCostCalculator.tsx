import { useState, useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Calculator, TrendingDown, TrendingUp, Minus } from 'lucide-react';

interface FoodCostCalculatorProps {
  totalGross: number | null;
}

export const FoodCostCalculator = ({ totalGross }: FoodCostCalculatorProps) => {
  const [revenue, setRevenue] = useState<string>('');

  const foodCostResult = useMemo(() => {
    const revenueNum = parseFloat(revenue);
    
    if (totalGross === null || isNaN(revenueNum) || revenueNum <= 0) {
      return null;
    }
    
    const percentage = (totalGross / revenueNum) * 100;
    return Math.round(percentage * 100) / 100; // Round to 2 decimal places
  }, [totalGross, revenue]);

  const getCostStatus = (percentage: number | null) => {
    if (percentage === null) return { label: 'Wprowadź dane', color: 'text-muted-foreground', icon: Minus };
    if (percentage <= 30) return { label: 'Optymalny', color: 'text-green-600', icon: TrendingDown };
    if (percentage <= 35) return { label: 'Akceptowalny', color: 'text-yellow-600', icon: Minus };
    return { label: 'Wysoki', color: 'text-red-600', icon: TrendingUp };
  };

  const status = getCostStatus(foodCostResult);
  const StatusIcon = status.icon;

  return (
    <Card className="bg-card border-border shadow-elevated">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Calculator className="w-5 h-5 text-primary" />
          Kalkulator kosztu żywności
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="totalGross" className="text-sm text-muted-foreground">
              Koszt faktur (brutto)
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id="totalGross"
                type="text"
                value={totalGross !== null ? totalGross.toFixed(2) : '—'}
                disabled
                className="font-mono bg-muted"
              />
              <span className="text-sm text-muted-foreground">PLN</span>
            </div>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="revenue" className="text-sm text-muted-foreground">
              Przychód restauracji
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id="revenue"
                type="number"
                step="0.01"
                min="0"
                placeholder="Wprowadź przychód..."
                value={revenue}
                onChange={(e) => setRevenue(e.target.value)}
                className="font-mono"
              />
              <span className="text-sm text-muted-foreground">PLN</span>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Koszt żywności (%)</p>
              <p className="text-2xl font-bold font-mono text-foreground">
                {foodCostResult !== null ? `${foodCostResult.toFixed(2)}%` : '—'}
              </p>
            </div>
            <div className={`flex items-center gap-2 ${status.color}`}>
              <StatusIcon className="w-5 h-5" />
              <span className="text-sm font-medium">{status.label}</span>
            </div>
          </div>
          
          {foodCostResult !== null && (
            <p className="text-xs text-muted-foreground mt-2">
              Formuła: (Koszt brutto faktur / Przychód) × 100
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
