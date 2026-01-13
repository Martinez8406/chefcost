import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Users, Trash2, Package } from 'lucide-react';
import { StaffUsageEntry } from '@/types/invoice';
import { format } from 'date-fns';
import { pl } from 'date-fns/locale';

interface StaffUsageListProps {
  usages: StaffUsageEntry[];
  onDeleteUsage: (id: string) => void;
}

export const StaffUsageList = ({ usages, onDeleteUsage }: StaffUsageListProps) => {
  if (usages.length === 0) {
    return (
      <Card className="shadow-elevated">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Package className="w-5 h-5 text-primary" />
            Zużycie personelu
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Users className="w-12 h-12 text-muted-foreground/40 mb-3" />
            <p className="text-muted-foreground">
              Brak zarejestrowanego zużycia
            </p>
            <p className="text-sm text-muted-foreground/70">
              Użyj formularza powyżej, aby dodać zużycie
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
            Zużycie personelu
          </span>
          <Badge variant="secondary">{usages.length} pozycji</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="max-h-[400px]">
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
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {usage.quantity_used}
                    </span>
                    {usage.unit_cost !== null && (
                      <>
                        <span>•</span>
                        <span className="font-medium text-primary">
                          {usage.unit_cost.toFixed(2)} zł
                        </span>
                      </>
                    )}
                    <span>•</span>
                    <Badge variant="secondary" className="text-xs">
                      {usage.cost_purpose}
                    </Badge>
                  </div>
                  {usage.note && (
                    <p className="text-sm italic text-muted-foreground">
                      {usage.note}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground/70">
                    {format(usage.createdAt, 'd MMM yyyy, HH:mm', { locale: pl })}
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
