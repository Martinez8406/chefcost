
-- =======================
-- 1. Rename inventory_products to base_products
-- =======================
ALTER TABLE public.inventory_products RENAME TO base_products;

-- =======================
-- 2. Create product_aliases table
-- =======================
CREATE TABLE public.product_aliases (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  invoice_name TEXT NOT NULL,
  normalized_name TEXT NOT NULL,
  supplier_name TEXT,
  base_product_id UUID NOT NULL REFERENCES public.base_products(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Each user can only have one alias with the same normalized name
  CONSTRAINT unique_alias_per_user UNIQUE (normalized_name, user_id)
);

-- Enable RLS
ALTER TABLE public.product_aliases ENABLE ROW LEVEL SECURITY;

-- RLS policies for product_aliases
CREATE POLICY "Users can view their own product aliases"
ON public.product_aliases
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own product aliases"
ON public.product_aliases
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own product aliases"
ON public.product_aliases
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own product aliases"
ON public.product_aliases
FOR DELETE
USING (auth.uid() = user_id);

-- Trigger for updated_at
CREATE TRIGGER update_product_aliases_updated_at
BEFORE UPDATE ON public.product_aliases
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Index for faster lookups
CREATE INDEX idx_product_aliases_normalized_name ON public.product_aliases(normalized_name, user_id);
CREATE INDEX idx_product_aliases_base_product_id ON public.product_aliases(base_product_id);

-- =======================
-- 3. Create normalization function
-- =======================
CREATE OR REPLACE FUNCTION public.normalize_product_name(name TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
BEGIN
  RETURN lower(
    translate(
      trim(regexp_replace(name, '\s+', ' ', 'g')),
      'ąćęłńóśźżĄĆĘŁŃÓŚŹŻ',
      'acelnoszzACELNOSZZ'
    )
  );
END;
$$;

-- =======================
-- 4. Auto-create aliases for existing base_products
-- =======================
INSERT INTO public.product_aliases (invoice_name, normalized_name, base_product_id, user_id)
SELECT 
  product_name,
  public.normalize_product_name(product_name),
  id,
  user_id
FROM public.base_products
ON CONFLICT (normalized_name, user_id) DO NOTHING;
