import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Package, Info, AlertCircle, Layers } from 'lucide-react';
import { InventoryProductWithStatus } from '@/hooks/useInventoryProducts';
import { useLanguage } from '@/hooks/useLanguage';

interface GroupAlert {
  id: string;
  name: string;
  unit: string;
  total_stock: number;
  yellow_threshold: number;
  red_threshold: number;
  status: 'red' | 'yellow' | 'ok';
  product_count: number;
}

interface InventoryAlertsProps {
  alertProducts: InventoryProductWithStatus[];
  groupAlerts?: GroupAlert[];
  loading?: boolean;
}

export function InventoryAlerts({ alertProducts, groupAlerts = [], loading }: InventoryAlertsProps) {
  const { t } = useLanguage();

  if (loading) {
    return (
      <Card className="shadow-elevated">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="w-5 h-5 text-amber-500" />
            {t('inventoryAlerts')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-muted-foreground text-sm">{t('loading')}</div>
        </CardContent>
      </Card>
    );
  }

  const hasAlerts = alertProducts.length > 0 || groupAlerts.length > 0;

  return (
    <Card className="shadow-elevated">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="w-5 h-5 text-amber-500" />
          {t('inventoryAlerts')}
        </CardTitle>
        <CardDescription>
          {t('inventoryAlertsDesc')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!hasAlerts ? (
          <Alert>
            <Info className="w-4 h-4" />
            <AlertTitle>{t('noAlerts')}</AlertTitle>
            <AlertDescription>
              {t('productsAndGroupsOk')}
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-3">
            {groupAlerts.map((group) => (
              <GroupAlertCard key={group.id} group={group} />
            ))}
            {alertProducts.map((product) => (
              <InventoryAlertCard key={product.id} product={product} />
            ))}
          </div>
        )}

        <div className="text-xs text-muted-foreground pt-2 border-t border-border">
          <p>{t('alertLegend')}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function GroupAlertCard({ group }: { group: GroupAlert }) {
  const { t } = useLanguage();
  const isRed = group.status === 'red';
  const bgClass = isRed 
    ? 'bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-800' 
    : 'bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800';

  return (
    <div className={`rounded-lg border p-4 ${bgClass}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1 flex-1">
          <div className="flex items-center gap-2">
            <Layers className={`w-4 h-4 ${isRed ? 'text-red-600' : 'text-amber-600'}`} />
            <span className="font-semibold text-foreground">{group.name}</span>
            <Badge variant="outline" className="text-xs">{t('group')}</Badge>
          </div>
          <div className="text-sm text-muted-foreground">
            {t('sum')}: {group.total_stock.toFixed(2)} {group.unit} ({group.product_count} {t('prod')})
          </div>
        </div>
        <Badge variant={isRed ? 'destructive' : 'secondary'} className={isRed ? '' : 'bg-amber-500 text-white'}>
          {isRed ? t('critical') : t('lowStock')}
        </Badge>
      </div>
    </div>
  );
}

function InventoryAlertCard({ product }: { product: InventoryProductWithStatus }) {
  const { t } = useLanguage();
  const isRed = product.status === 'red';
  const bgClass = isRed 
    ? 'bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-800' 
    : 'bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800';

  return (
    <div className={`rounded-lg border p-4 ${bgClass}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1 flex-1">
          <div className="flex items-center gap-2">
            <AlertCircle className={`w-4 h-4 ${isRed ? 'text-red-600' : 'text-amber-600'}`} />
            <span className="font-semibold text-foreground">{product.product_name}</span>
          </div>
          <div className="text-sm text-muted-foreground">
            {t('stock')}: {product.calculated_stock ?? product.current_stock} {product.unit}
          </div>
        </div>
        <Badge variant={isRed ? 'destructive' : 'secondary'} className={isRed ? '' : 'bg-amber-500 text-white'}>
          {isRed ? t('critical') : t('lowStock')}
        </Badge>
      </div>
    </div>
  );
}
