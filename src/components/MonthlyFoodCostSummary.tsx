import { useState, useMemo } from 'react';
import { InvoiceEntry, StaffUsageEntry } from '@/types/invoice';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { TrendingDown, TrendingUp, Minus, PieChart, FileDown } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { pl, enUS, uk } from 'date-fns/locale';
import { useLanguage } from '@/hooks/useLanguage';

interface MonthlyFoodCostSummaryProps {
  invoices: InvoiceEntry[];
  staffUsages: StaffUsageEntry[];
  selectedMonth: Date;
}

export const MonthlyFoodCostSummary = ({ invoices, staffUsages, selectedMonth }: MonthlyFoodCostSummaryProps) => {
  const { t, language } = useLanguage();
  const [revenue, setRevenue] = useState<string>('');

  const totalGross = useMemo(() => {
    return invoices.reduce((sum, inv) => {
      const value = inv.editedTotalGross ?? inv.data.total_gross ?? 0;
      return sum + value;
    }, 0);
  }, [invoices]);

  const totalStaffCost = useMemo(() => {
    return staffUsages.reduce((sum, usage) => sum + (usage.total_cost ?? 0), 0);
  }, [staffUsages]);

  // Koszt restauracji = Faktury - Zużycie personelu (bo personel zużywa z magazynu)
  const restaurantCost = Math.max(0, totalGross - totalStaffCost);

  const foodCostResult = useMemo(() => {
    const revenueNum = parseFloat(revenue);
    
    if (restaurantCost === 0 || isNaN(revenueNum) || revenueNum <= 0) {
      return null;
    }
    
    const percentage = (restaurantCost / revenueNum) * 100;
    return Math.round(percentage * 100) / 100;
  }, [restaurantCost, revenue]);

  const getCostStatus = (percentage: number | null) => {
    if (percentage === null) return { label: t('enterData'), color: 'text-muted-foreground', icon: Minus, bgColor: 'bg-secondary' };
    if (percentage <= 30) return { label: t('optimal'), color: 'text-green-600', icon: TrendingDown, bgColor: 'bg-green-50 dark:bg-green-950' };
    if (percentage <= 35) return { label: t('acceptable'), color: 'text-yellow-600', icon: Minus, bgColor: 'bg-yellow-50 dark:bg-yellow-950' };
    return { label: t('high'), color: 'text-red-600', icon: TrendingUp, bgColor: 'bg-red-50 dark:bg-red-950' };
  };

  const getLocale = () => {
    switch (language) {
      case 'uk': return uk;
      case 'en': return enUS;
      default: return pl;
    }
  };

  const currentMonth = format(selectedMonth, 'LLLL yyyy', { locale: getLocale() });

  const status = getCostStatus(foodCostResult);
  const StatusIcon = status.icon;

  const exportToPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Title
    doc.setFontSize(20);
    doc.text('Food Cost Report', pageWidth / 2, 20, { align: 'center' });
    
    // Month
    doc.setFontSize(14);
    doc.text(currentMonth.charAt(0).toUpperCase() + currentMonth.slice(1), pageWidth / 2, 30, { align: 'center' });
    
    // Generation date
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Generated: ${new Date().toLocaleString(language === 'pl' ? 'pl-PL' : language === 'uk' ? 'uk-UA' : 'en-US')}`, pageWidth / 2, 38, { align: 'center' });
    
    // Reset text color
    doc.setTextColor(0);
    
    // Separator line
    doc.setDrawColor(200);
    doc.line(20, 45, pageWidth - 20, 45);
    
    // Summary section
    let yPos = 55;
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text('Cost Summary', 20, yPos);
    
    yPos += 12;
    doc.setFont(undefined, 'normal');
    doc.text(`Invoices (${invoices.length}):`, 25, yPos);
    doc.text(`${totalGross.toFixed(2)} PLN`, pageWidth - 25, yPos, { align: 'right' });
    
    yPos += 8;
    doc.text(`Staff usage (${staffUsages.length}):`, 25, yPos);
    doc.text(`${totalStaffCost.toFixed(2)} PLN`, pageWidth - 25, yPos, { align: 'right' });
    
    yPos += 8;
    doc.setDrawColor(200);
    doc.line(25, yPos, pageWidth - 25, yPos);
    
    yPos += 8;
    doc.setFont(undefined, 'bold');
    doc.text('Restaurant cost (invoices - staff):', 25, yPos);
    doc.text(`${restaurantCost.toFixed(2)} PLN`, pageWidth - 25, yPos, { align: 'right' });
    
    // Revenue section
    yPos += 18;
    doc.setFont(undefined, 'bold');
    doc.text('Revenue', 20, yPos);
    
    yPos += 10;
    doc.setFont(undefined, 'normal');
    const revenueNum = parseFloat(revenue);
    if (!isNaN(revenueNum) && revenueNum > 0) {
      doc.text('Restaurant revenue:', 25, yPos);
      doc.text(`${revenueNum.toFixed(2)} PLN`, pageWidth - 25, yPos, { align: 'right' });
    } else {
      doc.text('Revenue: Not entered', 25, yPos);
    }
    
    // Food Cost Result
    yPos += 18;
    doc.setFont(undefined, 'bold');
    doc.setFontSize(14);
    doc.text('Food Cost Result', 20, yPos);
    
    yPos += 12;
    doc.setFontSize(16);
    if (foodCostResult !== null) {
      doc.text(`${foodCostResult.toFixed(2)}%`, 25, yPos);
      
      doc.setFontSize(12);
      doc.setFont(undefined, 'normal');
      const statusLabel = status.label;
      doc.text(`Status: ${statusLabel}`, 70, yPos);
      
      yPos += 12;
      doc.setFontSize(10);
      doc.text(`Formula: (${restaurantCost.toFixed(2)} PLN / ${revenueNum.toFixed(2)} PLN) x 100 = ${foodCostResult.toFixed(2)}%`, 25, yPos);
    } else {
      doc.setFont(undefined, 'normal');
      doc.setFontSize(12);
      doc.text('No data - enter revenue', 25, yPos);
    }
    
    // Legend
    yPos += 20;
    doc.setFontSize(10);
    doc.setFont(undefined, 'bold');
    doc.text('Legend:', 20, yPos);
    
    yPos += 8;
    doc.setFont(undefined, 'normal');
    doc.text(`• <= 30% - ${t('optimal')}`, 25, yPos);
    yPos += 6;
    doc.text(`• 31-35% - ${t('acceptable')}`, 25, yPos);
    yPos += 6;
    doc.text(`• > 35% - ${t('high')}`, 25, yPos);
    
    // Footer
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text('Report automatically generated by Food Cost Calculator', pageWidth / 2, 280, { align: 'center' });
    
    // Save the PDF
    const fileName = `food-cost-report-${new Date().toISOString().slice(0, 7)}.pdf`;
    doc.save(fileName);
    
    toast.success(t('pdfDownloaded'));
  };

  return (
    <Card className="bg-card border-border shadow-elevated">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <PieChart className="w-5 h-5 text-primary" />
            Food Cost - {currentMonth}
          </CardTitle>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={exportToPDF}
            className="gap-2"
          >
            <FileDown className="w-4 h-4" />
            {t('exportPdf')}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Summary Stats */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-secondary/30 rounded-lg p-4">
            <p className="text-sm text-muted-foreground mb-1">{t('list')} ({invoices.length})</p>
            <p className="text-2xl font-bold font-mono text-foreground">{totalGross.toFixed(2)} PLN</p>
          </div>
          <div className="bg-secondary/30 rounded-lg p-4">
            <p className="text-sm text-muted-foreground mb-1">{t('staff')} ({staffUsages.length})</p>
            <p className="text-2xl font-bold font-mono text-foreground">{totalStaffCost.toFixed(2)} PLN</p>
          </div>
        </div>
        
        {/* Restaurant Cost (after staff deduction) */}
        <div className="bg-primary/10 rounded-lg p-4 border border-primary/20">
          <p className="text-sm text-muted-foreground mb-1">{t('restaurantCost')}</p>
          <p className="text-3xl font-bold font-mono text-primary">{restaurantCost.toFixed(2)} PLN</p>
        </div>

        {/* Revenue Input */}
        <div className="space-y-2">
          <Label htmlFor="monthly-revenue" className="text-sm text-muted-foreground">
            {t('restaurantRevenue')}
          </Label>
          <div className="flex items-center gap-2">
            <Input
              id="monthly-revenue"
              type="number"
              step="0.01"
              min="0"
              placeholder={t('enterRevenue')}
              value={revenue}
              onChange={(e) => setRevenue(e.target.value)}
              className="font-mono"
            />
            <span className="text-sm text-muted-foreground">PLN</span>
          </div>
        </div>

        {/* Food Cost Result */}
        <div className={`rounded-lg p-6 ${status.bgColor}`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground mb-1">{t('foodCostPercent')}</p>
              <p className="text-4xl font-bold font-mono text-foreground">
                {foodCostResult !== null ? `${foodCostResult.toFixed(2)}%` : '—'}
              </p>
            </div>
            <div className={`flex flex-col items-center gap-1 ${status.color}`}>
              <StatusIcon className="w-8 h-8" />
              <span className="text-sm font-medium">{status.label}</span>
            </div>
          </div>
          
          {foodCostResult !== null && (
            <div className="mt-4 pt-4 border-t border-border/50">
              <p className="text-xs text-muted-foreground">
                {t('formula')}: ({restaurantCost.toFixed(2)} PLN / {parseFloat(revenue).toFixed(2)} PLN) × 100 = {foodCostResult.toFixed(2)}%
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                ({t('list')}: {totalGross.toFixed(2)} − {t('staff')}: {totalStaffCost.toFixed(2)})
              </p>
            </div>
          )}
        </div>

        {/* Legend */}
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-green-500" />
            <span className="text-muted-foreground">≤30% {t('optimal')}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-yellow-500" />
            <span className="text-muted-foreground">31-35% {t('acceptable')}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500" />
            <span className="text-muted-foreground">&gt;35% {t('high')}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
