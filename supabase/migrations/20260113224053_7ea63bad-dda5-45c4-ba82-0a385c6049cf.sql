-- Create invoices table
CREATE TABLE public.invoices (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  supplier_name TEXT,
  invoice_date TEXT,
  invoice_number TEXT,
  total_gross NUMERIC,
  edited_total_gross NUMERIC,
  line_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  page_count INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create staff_usages table
CREATE TABLE public.staff_usages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  product_base TEXT NOT NULL,
  product_variant TEXT,
  quantity_used TEXT NOT NULL,
  quantity_numeric NUMERIC,
  unit_price NUMERIC,
  total_cost NUMERIC,
  cost_purpose TEXT,
  note TEXT,
  matched_product TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on both tables
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_usages ENABLE ROW LEVEL SECURITY;

-- RLS policies for invoices
CREATE POLICY "Users can view their own invoices"
ON public.invoices FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own invoices"
ON public.invoices FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own invoices"
ON public.invoices FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own invoices"
ON public.invoices FOR DELETE
USING (auth.uid() = user_id);

-- RLS policies for staff_usages
CREATE POLICY "Users can view their own staff usages"
ON public.staff_usages FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own staff usages"
ON public.staff_usages FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own staff usages"
ON public.staff_usages FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own staff usages"
ON public.staff_usages FOR DELETE
USING (auth.uid() = user_id);

-- Create indexes for better query performance
CREATE INDEX idx_invoices_user_id ON public.invoices(user_id);
CREATE INDEX idx_invoices_created_at ON public.invoices(created_at);
CREATE INDEX idx_staff_usages_user_id ON public.staff_usages(user_id);
CREATE INDEX idx_staff_usages_created_at ON public.staff_usages(created_at);