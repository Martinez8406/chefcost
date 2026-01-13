import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { ExtractedInvoiceData } from '@/types/invoice';

interface ExtractedDataTableProps {
  data: ExtractedInvoiceData;
}

export const ExtractedDataTable = ({ data }: ExtractedDataTableProps) => {
  return (
    <div className="space-y-6 animate-slide-up">
      {/* Header Info */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card rounded-lg border border-border p-4 shadow-elevated">
          <p className="text-sm text-muted-foreground mb-1">Dostawca</p>
          <p className="font-semibold text-foreground">
            {data.supplier_name || <span className="text-muted-foreground italic">Nie znaleziono</span>}
          </p>
        </div>
        <div className="bg-card rounded-lg border border-border p-4 shadow-elevated">
          <p className="text-sm text-muted-foreground mb-1">Data faktury</p>
          <p className="font-semibold text-foreground">
            {data.invoice_date || <span className="text-muted-foreground italic">Nie znaleziono</span>}
          </p>
        </div>
        <div className="bg-card rounded-lg border border-border p-4 shadow-elevated">
          <p className="text-sm text-muted-foreground mb-1">Nr faktury</p>
          <p className="font-semibold text-foreground font-mono">
            {data.invoice_number || <span className="text-muted-foreground italic">Nie znaleziono</span>}
          </p>
        </div>
        <div className="bg-card rounded-lg border border-border p-4 shadow-elevated">
          <p className="text-sm text-muted-foreground mb-1">Suma brutto</p>
          <p className="font-semibold text-foreground font-mono">
            {data.total_gross !== null 
              ? `${data.total_gross.toFixed(2)} PLN` 
              : <span className="text-muted-foreground italic">Nie znaleziono</span>
            }
          </p>
        </div>
      </div>

      {/* Line Items Table */}
      <div className="bg-card rounded-lg border border-border shadow-elevated overflow-hidden">
        <div className="px-4 py-3 border-b border-border">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-foreground">Pozycje</h3>
            <Badge variant="secondary" className="font-mono">
              {data.line_items.length} {data.line_items.length === 1 ? 'pozycja' : 'pozycji'}
            </Badge>
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="font-semibold">Produkt bazowy</TableHead>
                <TableHead className="font-semibold">Wariant</TableHead>
                <TableHead className="font-semibold">Waga opak.</TableHead>
                <TableHead className="font-semibold">Ilość</TableHead>
                <TableHead className="font-semibold text-right">Cena jedn.</TableHead>
                <TableHead className="font-semibold text-right">Wartość brutto</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.line_items.length > 0 ? (
                data.line_items.map((item, index) => (
                  <TableRow key={index}>
                    <TableCell className="font-medium">
                      {item.base_product || item.product_name || <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-normal">
                        {item.variant || 'standard'}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono">
                      {item.package_weight !== null 
                        ? `${item.package_weight} kg` 
                        : <span className="text-muted-foreground">—</span>
                      }
                    </TableCell>
                    <TableCell>
                      {item.quantity || <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {item.unit_price !== null 
                        ? item.unit_price.toFixed(2) 
                        : <span className="text-muted-foreground">—</span>
                      }
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {item.line_total !== null 
                        ? item.line_total.toFixed(2) 
                        : <span className="text-muted-foreground">—</span>
                      }
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    Nie znaleziono pozycji
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
};
