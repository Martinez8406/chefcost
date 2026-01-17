-- Create stock_groups table for manual product grouping
CREATE TABLE public.stock_groups (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  unit TEXT NOT NULL CHECK (unit IN ('kg', 'szt', 'l')),
  yellow_threshold NUMERIC NOT NULL CHECK (yellow_threshold > 0),
  red_threshold NUMERIC NOT NULL CHECK (red_threshold > 0),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT stock_groups_thresholds_check CHECK (yellow_threshold > red_threshold)
);

-- Enable RLS
ALTER TABLE public.stock_groups ENABLE ROW LEVEL SECURITY;

-- RLS policies for stock_groups
CREATE POLICY "Users can view their own stock groups"
ON public.stock_groups FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own stock groups"
ON public.stock_groups FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own stock groups"
ON public.stock_groups FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own stock groups"
ON public.stock_groups FOR DELETE
USING (auth.uid() = user_id);

-- Add stock_group_id to base_products (nullable FK)
ALTER TABLE public.base_products
ADD COLUMN stock_group_id UUID REFERENCES public.stock_groups(id) ON DELETE SET NULL;

-- Create trigger for updated_at on stock_groups
CREATE TRIGGER update_stock_groups_updated_at
BEFORE UPDATE ON public.stock_groups
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();