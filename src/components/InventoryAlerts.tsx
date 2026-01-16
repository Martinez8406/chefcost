import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Package, Info, AlertCircle } from 'lucide-react';
import { InventoryProductWithStatus } from '@/hooks/useInventoryProducts';

interface InventoryAlertsProps {
  alertProducts: InventoryProductWithStatus[];
  loading?: boolean;
}

export function InventoryAlerts({ alertProducts, loading }: InventoryAlertsProps) {
  if (loading) {
    return (
      <Card className="shadow-elevated">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="w-5 h-5 text-amber-500" />
            Alerty magazynowe
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-muted-foreground text-sm">Ładowanie...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-elevated">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="w-5 h-5 text-amber-500" />
          Alerty magazynowe
        </CardTitle>
        <CardDescription>
          Produkty z niskim stanem magazynowym
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {alertProducts.length === 0 ? (
          <Alert>
            <Info className="w-4 h-4" />
            <AlertTitle>Brak alertów</AlertTitle>
            <AlertDescription>
              Wszystkie produkty mają wystarczający stan magazynowy.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-3">
            {alertProducts.map((product) => (
              <InventoryAlertCard key={product.id} product={product} />
            ))}
          </div>
        )}

        <div className="text-xs text-muted-foreground pt-2 border-t border-border">
          <p>
            🔴 Czerwony: stan ≤ próg krytyczny | 🟡 Żółty: stan ≤ próg ostrzegawczy
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

interface InventoryAlertCardProps {
  product: InventoryProductWithStatus;
}

function InventoryAlertCard({ product }: InventoryAlertCardProps) {
  const isRed = product.status === 'red';
  const bgClass = isRed 
    ? 'bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-800' 
    : 'bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800';
  const badgeVariant = isRed ? 'destructive' : 'secondary';
  const badgeClass = isRed 
    ? '' 
    : 'bg-amber-500 text-white hover:bg-amber-600';

  return (
    <div className={`rounded-lg border p-4 ${bgClass}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1 flex-1">
          <div className="flex items-center gap-2">
            <AlertCircle className={`w-4 h-4 ${isRed ? 'text-red-600' : 'text-amber-600'}`} />
            <span className="font-semibold text-foreground">
              {product.product_name}
            </span>
          </div>
          <div className="text-sm text-muted-foreground">
            <span className="font-medium">
              Aktualny stan: {product.calculated_stock ?? product.current_stock} {product.unit}
            </span>
          </div>
          <div className="text-xs text-muted-foreground">
            Progi: Żółty: {product.yellow_threshold} {product.unit} | 
            Czerwony: {product.red_threshold} {product.unit}
          </div>
        </div>
        <Badge variant={badgeVariant} className={badgeClass}>
          {isRed ? 'Krytyczny' : 'Niski stan'}
        </Badge>
      </div>
    </div>
  );
}
