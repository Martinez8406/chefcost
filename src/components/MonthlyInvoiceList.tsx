import { InvoiceEntry } from '@/types/invoice';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FileText, Trash2, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/hooks/useLanguage';

interface MonthlyInvoiceListProps {
  invoices: InvoiceEntry[];
  onSelectInvoice: (invoice: InvoiceEntry) => void;
  onDeleteInvoice: (id: string) => void;
  selectedInvoiceId: string | null;
}

export const MonthlyInvoiceList = ({
  invoices,
  onSelectInvoice,
  onDeleteInvoice,
  selectedInvoiceId
}: MonthlyInvoiceListProps) => {
  const { t, language } = useLanguage();
  
  const currentMonth = new Date().toLocaleDateString(
    language === 'pl' ? 'pl-PL' : language === 'uk' ? 'uk-UA' : 'en-US', 
    { month: 'long', year: 'numeric' }
  );

  const totalGross = invoices.reduce((sum, inv) => {
    const value = inv.editedTotalGross ?? inv.data.total_gross ?? 0;
    return sum + value;
  }, 0);

  const getInvoicesLabel = (count: number) => {
    if (count === 1) return t('invoice');
    if (count >= 2 && count <= 4) return t('invoices234');
    return t('invoices5plus');
  };

  if (invoices.length === 0) {
    return (
      <Card className="bg-card border-border shadow-elevated">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <FileText className="w-5 h-5 text-primary" />
            {t('invoicesMonth').replace('{month}', currentMonth)}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-8">
            {t('noInvoicesThisMonth')}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card border-border shadow-elevated">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <FileText className="w-5 h-5 text-primary" />
            {t('invoicesMonth').replace('{month}', currentMonth)}
          </CardTitle>
          <Badge variant="secondary" className="font-mono">
            {invoices.length} {getInvoicesLabel(invoices.length)}
          </Badge>
        </div>
        <div className="mt-2 p-3 bg-secondary/50 rounded-lg">
          <p className="text-sm text-muted-foreground">{t('grossSum')}:</p>
          <p className="text-xl font-bold font-mono text-foreground">
            {totalGross.toFixed(2)} PLN
          </p>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {invoices.map((invoice) => {
          const displayGross = invoice.editedTotalGross ?? invoice.data.total_gross;
          const isSelected = selectedInvoiceId === invoice.id;
          
          return (
            <div
              key={invoice.id}
              onClick={() => onSelectInvoice(invoice)}
              className={`
                p-3 rounded-lg cursor-pointer transition-all
                ${isSelected 
                  ? 'bg-primary/10 border border-primary/30' 
                  : 'bg-secondary/30 hover:bg-secondary/50 border border-transparent'
                }
              `}
            >
              {/* Top row: Icon, Supplier, Delete button */}
              <div className="flex items-center gap-3">
                <div className="flex-shrink-0 w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                  <FileText className="w-5 h-5 text-primary" />
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-foreground truncate">
                      {invoice.data.supplier_name || t('unknownSupplier')}
                    </p>
                    {invoice.pageCount > 1 && (
                      <Badge variant="outline" className="text-xs flex-shrink-0">
                        {invoice.pageCount} {t('pages')}
                      </Badge>
                    )}
                  </div>
                </div>
                
                <Button
                  variant="ghost"
                  size="icon"
                  className="flex-shrink-0 opacity-50 hover:opacity-100"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteInvoice(invoice.id);
                  }}
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
              
              {/* Bottom row: Date, Invoice number, Gross value */}
              <div className="flex items-center justify-between mt-2 pl-13 sm:pl-0 sm:ml-13">
                <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {invoice.createdAt.toLocaleString(
                      language === 'pl' ? 'pl-PL' : language === 'uk' ? 'uk-UA' : 'en-US',
                      {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      }
                    )}
                  </span>
                  {invoice.data.invoice_number && (
                    <span className="truncate max-w-[120px] sm:max-w-none">
                      Nr: {invoice.data.invoice_number}
                    </span>
                  )}
                </div>
                
                <div className="text-right flex-shrink-0 ml-2">
                  <p className="font-mono font-semibold text-foreground text-sm">
                    {displayGross !== null ? `${displayGross.toFixed(2)} PLN` : '—'}
                  </p>
                  {invoice.editedTotalGross !== null && invoice.editedTotalGross !== invoice.data.total_gross && (
                    <p className="text-xs text-muted-foreground line-through">
                      {invoice.data.total_gross?.toFixed(2)} PLN
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};
