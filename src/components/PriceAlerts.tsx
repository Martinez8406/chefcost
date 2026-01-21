import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { TrendingUp, TrendingDown, AlertTriangle, Info, Settings2 } from 'lucide-react';
import { InvoiceEntry } from '@/types/invoice';
import { analyzePriceChanges, PriceAlert } from '@/lib/priceAlertAnalyzer';
import { format } from 'date-fns';
import { pl, enUS, uk } from 'date-fns/locale';
import { useLanguage } from '@/hooks/useLanguage';

interface PriceAlertsProps {
  invoices: InvoiceEntry[];
  selectedMonth: Date;
}

const THRESHOLD_OPTIONS = [
  { value: '5', label: '5%' },
  { value: '8', label: '8%' },
  { value: '10', label: '10%' },
  { value: '15', label: '15%' },
];

export function PriceAlerts({ invoices, selectedMonth }: PriceAlertsProps) {
  const { t, language } = useLanguage();
  const [thresholdPercent, setThresholdPercent] = useState<number>(5);
  const minOccurrences = 3;

  const result = useMemo(() => {
    return analyzePriceChanges(invoices, selectedMonth, thresholdPercent, minOccurrences);
  }, [invoices, selectedMonth, thresholdPercent]);

  const getLocale = () => {
    switch (language) {
      case 'uk': return uk;
      case 'en': return enUS;
      default: return pl;
    }
  };

  const currentMonthLabel = format(selectedMonth, 'LLLL yyyy', { locale: getLocale() });

  return (
    <Card className="shadow-elevated">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              {t('priceAlerts')}
            </CardTitle>
            <CardDescription>
              {t('priceAlertsComparison').replace('{month}', currentMonthLabel)}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-muted-foreground" />
            <Select
              value={String(thresholdPercent)}
              onValueChange={(val) => setThresholdPercent(Number(val))}
            >
              <SelectTrigger className="w-24">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {THRESHOLD_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    ≥ {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {result.alerts.length === 0 ? (
          <Alert>
            <Info className="w-4 h-4" />
            <AlertTitle>{t('noAlerts')}</AlertTitle>
            <AlertDescription>
              {t('noSignificantPriceChanges')
                .replace('{threshold}', String(thresholdPercent))
                .replace('{minOccurrences}', String(minOccurrences))}
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-3">
            {result.alerts.map((alert, index) => (
              <PriceAlertCard key={index} alert={alert} t={t} />
            ))}
          </div>
        )}

        <div className="text-xs text-muted-foreground pt-2 border-t border-border">
          <p>
            {t('analyzedProductsInfo').replace('{minOccurrences}', String(minOccurrences))}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

interface PriceAlertCardProps {
  alert: PriceAlert;
  t: (key: string) => string;
}

function PriceAlertCard({ alert, t }: PriceAlertCardProps) {
  const isIncrease = alert.percentage_change > 0;
  const Icon = isIncrease ? TrendingUp : TrendingDown;
  const colorClass = isIncrease ? 'text-red-600' : 'text-green-600';
  const bgClass = isIncrease ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200';

  return (
    <div className={`rounded-lg border p-4 ${bgClass}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-foreground">
              {alert.product_name}
            </span>
            {alert.variant && (
              <Badge variant="outline" className="text-xs">
                {alert.variant}
              </Badge>
            )}
          </div>
          <div className="text-sm text-muted-foreground">
            <span className="font-medium">{alert.old_average_price.toFixed(2)} zł</span>
            <span className="mx-2">→</span>
            <span className="font-medium">{alert.new_average_price.toFixed(2)} zł</span>
            <span className="ml-2 text-xs">
              ({t('basedOnInvoices')
                .replace('{old}', String(alert.occurrences_old))
                .replace('{new}', String(alert.occurrences_new))})
            </span>
          </div>
        </div>
        <div className={`flex items-center gap-1 font-bold ${colorClass}`}>
          <Icon className="w-5 h-5" />
          <span>
            {isIncrease ? '+' : ''}
            {alert.percentage_change.toFixed(1)}%
          </span>
        </div>
      </div>
    </div>
  );
}
