-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create inventory_products table for stock tracking with thresholds
CREATE TABLE public.inventory_products (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  product_name TEXT NOT NULL,
  unit TEXT NOT NULL CHECK (unit IN ('kg', 'szt', 'l')),
  current_stock NUMERIC NOT NULL DEFAULT 0,
  yellow_threshold NUMERIC NOT NULL CHECK (yellow_threshold > 0),
  red_threshold NUMERIC NOT NULL CHECK (red_threshold > 0),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT thresholds_valid CHECK (yellow_threshold > red_threshold)
);

-- Enable Row Level Security
ALTER TABLE public.inventory_products ENABLE ROW LEVEL SECURITY;

-- Create policies for user access
CREATE POLICY "Users can view their own inventory products" 
ON public.inventory_products 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own inventory products" 
ON public.inventory_products 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own inventory products" 
ON public.inventory_products 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own inventory products" 
ON public.inventory_products 
FOR DELETE 
USING (auth.uid() = user_id);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_inventory_products_updated_at
BEFORE UPDATE ON public.inventory_products
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();