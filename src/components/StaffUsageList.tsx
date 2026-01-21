import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Users, Trash2, Package, Receipt } from 'lucide-react';
import { StaffUsageEntry } from '@/types/invoice';
import { format } from 'date-fns';
import { pl, enUS, uk } from 'date-fns/locale';
import { useLanguage } from '@/hooks/useLanguage';

interface StaffUsageListProps {
  usages: StaffUsageEntry[];
  onDeleteUsage: (id: string) => void;
}

export const StaffUsageList = ({ usages, onDeleteUsage }: StaffUsageListProps) => {
  const { t, language } = useLanguage();
  const totalCost = usages.reduce((sum, u) => sum + (u.total_cost || 0), 0);

  const getLocale = () => {
    switch (language) {
      case 'uk': return uk;
      case 'en': return enUS;
      default: return pl;
    }
  };

  if (usages.length === 0) {
    return (
      <Card className="shadow-elevated">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Package className="w-5 h-5 text-primary" />
            {t('staffUsage')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Users className="w-12 h-12 text-muted-foreground/40 mb-3" />
            <p className="text-muted-foreground">
              {t('noRegisteredUsage')}
            </p>
            <p className="text-sm text-muted-foreground/70">
              {t('useFormAbove')}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-elevated">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-lg">
            <Package className="w-5 h-5 text-primary" />
            {t('staffUsage')}
          </span>
          <Badge variant="secondary">{usages.length} {t('items')}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Total summary */}
        <div className="bg-primary/10 rounded-lg p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-primary" />
            <span className="font-medium">{t('staffCostsTotal')}</span>
          </div>
          <span className="text-2xl font-bold text-primary">
            {totalCost.toFixed(2)} zł
          </span>
        </div>

        <ScrollArea className="max-h-[350px]">
          <div className="space-y-3">
            {usages.map((usage) => (
              <div 
                key={usage.id}
                className="flex items-start justify-between p-3 bg-secondary/30 rounded-lg hover:bg-secondary/50 transition-colors"
              >
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-foreground">
                      {usage.product_base}
                    </span>
                    <Badge variant="outline" className="text-xs">
                      {usage.product_variant}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <span className="text-muted-foreground">
                      {usage.quantity_used}
                    </span>
                    {usage.unit_price !== null && (
                      <>
                        <span className="text-muted-foreground">×</span>
                        <span className="text-muted-foreground">
                          {usage.unit_price.toFixed(2)} zł
                        </span>
                      </>
                    )}
                    {usage.total_cost !== null && (
                      <>
                        <span className="text-muted-foreground">=</span>
                        <span className="font-semibold text-primary">
                          {usage.total_cost.toFixed(2)} zł
                        </span>
                      </>
                    )}
                    {usage.total_cost === null && (
                      <span className="text-muted-foreground italic">
                        {t('noPrice')}
                      </span>
                    )}
                  </div>
                  {usage.matched_product && (
                    <p className="text-xs text-muted-foreground">
                      {t('fromInvoice')} {usage.matched_product}
                    </p>
                  )}
                  {usage.note && (
                    <p className="text-sm italic text-muted-foreground">
                      {usage.note}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground/70">
                    {format(usage.createdAt, 'd MMM yyyy, HH:mm', { locale: getLocale() })}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onDeleteUsage(usage.id)}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};
