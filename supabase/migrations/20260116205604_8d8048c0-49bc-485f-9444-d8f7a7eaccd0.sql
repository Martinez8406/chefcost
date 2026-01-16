-- Add price_per_unit column to base_products table
ALTER TABLE public.base_products 
ADD COLUMN price_per_unit numeric DEFAULT NULL;

-- Add a comment for clarity
COMMENT ON COLUMN public.base_products.price_per_unit IS 'Price per unit (kg, szt, or l depending on product unit)';