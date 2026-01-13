export interface LineItem {
  product_name: string | null;
  base_product: string | null;
  variant: string | null;
  quantity: string | null;
  unit_price: number | null;
  line_total: number | null;
  package_weight: number | null; // waga w kg (przeliczona z gramów jeśli podana w gramach)
}

export interface ExtractedInvoiceData {
  supplier_name: string | null;
  invoice_date: string | null;
  invoice_number: string | null;
  total_gross: number | null;
  line_items: LineItem[];
}

export interface InvoiceEntry {
  id: string;
  data: ExtractedInvoiceData;
  pageCount: number;
  createdAt: Date;
  editedTotalGross: number | null;
}

export interface StaffUsageEntry {
  id: string;
  product_base: string;
  product_variant: string;
  quantity_used: string;
  unit_cost: number | null; // koszt jednostkowy w PLN
  cost_purpose: string;
  note: string;
  createdAt: Date;
}
