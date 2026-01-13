import { InvoiceEntry, LineItem } from '@/types/invoice';
import { startOfMonth, subMonths, format, parseISO, isValid } from 'date-fns';

export interface PriceAlert {
  product_name: string;
  base_product: string;
  variant: string | null;
  percentage_change: number;
  old_average_price: number;
  new_average_price: number;
  old_month: string;
  new_month: string;
  occurrences_old: number;
  occurrences_new: number;
}

export interface PriceAlertResult {
  alerts: PriceAlert[];
  threshold_percent: number;
  minimum_occurrences: number;
  current_month: string;
  previous_month: string;
}

interface ProductPriceData {
  prices: number[];
  count: number;
}

type ProductPriceMap = Map<string, ProductPriceData>;

/**
 * Generates a unique key for a product based on base_product and variant
 */
function getProductKey(item: LineItem): string | null {
  const base = item.base_product?.trim().toLowerCase();
  if (!base) return null;
  
  const variant = item.variant?.trim().toLowerCase() || 'standard';
  return `${base}||${variant}`;
}

/**
 * Parses invoice date from various formats
 */
function parseInvoiceDate(dateStr: string | null): Date | null {
  if (!dateStr) return null;
  
  // Try ISO format first
  const isoDate = parseISO(dateStr);
  if (isValid(isoDate)) return isoDate;
  
  // Try common Polish formats (DD.MM.YYYY, DD/MM/YYYY, DD-MM-YYYY)
  const patterns = [
    /^(\d{2})\.(\d{2})\.(\d{4})$/,
    /^(\d{2})\/(\d{2})\/(\d{4})$/,
    /^(\d{2})-(\d{2})-(\d{4})$/,
  ];
  
  for (const pattern of patterns) {
    const match = dateStr.match(pattern);
    if (match) {
      const [, day, month, year] = match;
      const parsed = new Date(Number(year), Number(month) - 1, Number(day));
      if (isValid(parsed)) return parsed;
    }
  }
  
  return null;
}

/**
 * Checks if invoice date falls within the specified month
 */
function isInMonth(invoice: InvoiceEntry, targetMonth: Date): boolean {
  // Use invoice_date if available and valid, otherwise fall back to createdAt
  const invoiceDate = parseInvoiceDate(invoice.data.invoice_date) || invoice.createdAt;
  
  const targetStart = startOfMonth(targetMonth);
  const targetYear = targetStart.getFullYear();
  const targetMonthNum = targetStart.getMonth();
  
  return invoiceDate.getFullYear() === targetYear && invoiceDate.getMonth() === targetMonthNum;
}

/**
 * Collects price data for all products in invoices for a given month
 */
function collectPriceData(invoices: InvoiceEntry[], targetMonth: Date): ProductPriceMap {
  const priceMap: ProductPriceMap = new Map();
  
  const monthInvoices = invoices.filter(inv => isInMonth(inv, targetMonth));
  
  for (const invoice of monthInvoices) {
    for (const item of invoice.data.line_items) {
      const key = getProductKey(item);
      if (!key) continue;
      
      // Skip items without valid unit price
      if (item.unit_price === null || item.unit_price <= 0) continue;
      
      const existing = priceMap.get(key);
      if (existing) {
        existing.prices.push(item.unit_price);
        existing.count++;
      } else {
        priceMap.set(key, {
          prices: [item.unit_price],
          count: 1,
        });
      }
    }
  }
  
  return priceMap;
}

/**
 * Calculates average price from an array of prices
 */
function calculateAverage(prices: number[]): number {
  if (prices.length === 0) return 0;
  const sum = prices.reduce((acc, p) => acc + p, 0);
  return sum / prices.length;
}

/**
 * Analyzes price changes between two months and generates alerts
 */
export function analyzePriceChanges(
  invoices: InvoiceEntry[],
  currentMonth: Date,
  thresholdPercent: number = 5,
  minOccurrences: number = 3
): PriceAlertResult {
  const previousMonth = subMonths(currentMonth, 1);
  
  const currentPrices = collectPriceData(invoices, currentMonth);
  const previousPrices = collectPriceData(invoices, previousMonth);
  
  const alerts: PriceAlert[] = [];
  
  // Iterate over products in current month
  for (const [key, currentData] of currentPrices) {
    const previousData = previousPrices.get(key);
    
    // Skip if product doesn't meet minimum occurrences in both months
    if (currentData.count < minOccurrences) continue;
    if (!previousData || previousData.count < minOccurrences) continue;
    
    const currentAvg = calculateAverage(currentData.prices);
    const previousAvg = calculateAverage(previousData.prices);
    
    // Calculate percentage change
    const percentChange = ((currentAvg - previousAvg) / previousAvg) * 100;
    
    // Check if change exceeds threshold (both increases and decreases)
    if (Math.abs(percentChange) >= thresholdPercent) {
      const [base, variant] = key.split('||');
      
      alerts.push({
        product_name: base.charAt(0).toUpperCase() + base.slice(1),
        base_product: base,
        variant: variant === 'standard' ? null : variant,
        percentage_change: Math.round(percentChange * 100) / 100,
        old_average_price: Math.round(previousAvg * 100) / 100,
        new_average_price: Math.round(currentAvg * 100) / 100,
        old_month: format(previousMonth, 'yyyy-MM'),
        new_month: format(currentMonth, 'yyyy-MM'),
        occurrences_old: previousData.count,
        occurrences_new: currentData.count,
      });
    }
  }
  
  // Sort by absolute percentage change (highest first)
  alerts.sort((a, b) => Math.abs(b.percentage_change) - Math.abs(a.percentage_change));
  
  return {
    alerts,
    threshold_percent: thresholdPercent,
    minimum_occurrences: minOccurrences,
    current_month: format(currentMonth, 'yyyy-MM'),
    previous_month: format(previousMonth, 'yyyy-MM'),
  };
}
