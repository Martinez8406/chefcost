-- Remove ALL old check constraints from base_products that prevent 0 values
ALTER TABLE public.base_products DROP CONSTRAINT IF EXISTS inventory_products_red_threshold_check;
ALTER TABLE public.base_products DROP CONSTRAINT IF EXISTS inventory_products_yellow_threshold_check;
ALTER TABLE public.base_products DROP CONSTRAINT IF EXISTS inventory_products_thresholds_check;