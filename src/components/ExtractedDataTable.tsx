import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

interface LineItem {
  product_name: string | null;
  quantity: string | null;
  unit_price: number | null;
}

interface ExtractedData {
  supplier_name: string | null;
  invoice_date: string | null;
  line_items: LineItem[];
}

interface ExtractedDataTableProps {
  data: ExtractedData;
}

export const ExtractedDataTable = ({ data }: ExtractedDataTableProps) => {
  return (
    <div className="space-y-6 animate-slide-up">
      {/* Header Info */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                <TableHead className="font-semibold">Nazwa produktu</TableHead>
                <TableHead className="font-semibold">Ilość</TableHead>
                <TableHead className="font-semibold text-right">Cena jedn.</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.line_items.length > 0 ? (
                data.line_items.map((item, index) => (
                  <TableRow key={index}>
                    <TableCell className="font-medium">
                      {item.product_name || <span className="text-muted-foreground">—</span>}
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
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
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
