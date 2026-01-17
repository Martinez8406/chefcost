-- Remove the CHECK constraints that require thresholds > 0
-- Allow 0/0 to disable alerts

-- For base_products table
ALTER TABLE public.base_products DROP CONSTRAINT IF EXISTS thresholds_valid;
ALTER TABLE public.base_products DROP CONSTRAINT IF EXISTS base_products_yellow_threshold_check;
ALTER TABLE public.base_products DROP CONSTRAINT IF EXISTS base_products_red_threshold_check;

-- Add new constraint that allows 0/0 OR valid thresholds
ALTER TABLE public.base_products ADD CONSTRAINT thresholds_valid 
  CHECK (
    (yellow_threshold = 0 AND red_threshold = 0) OR 
    (yellow_threshold > 0 AND red_threshold > 0 AND yellow_threshold > red_threshold)
  );

-- For stock_groups table
ALTER TABLE public.stock_groups DROP CONSTRAINT IF EXISTS stock_groups_thresholds_check;
ALTER TABLE public.stock_groups DROP CONSTRAINT IF EXISTS stock_groups_yellow_threshold_check;
ALTER TABLE public.stock_groups DROP CONSTRAINT IF EXISTS stock_groups_red_threshold_check;

-- Add new constraint that allows 0/0 OR valid thresholds
ALTER TABLE public.stock_groups ADD CONSTRAINT stock_groups_thresholds_check 
  CHECK (
    (yellow_threshold = 0 AND red_threshold = 0) OR 
    (yellow_threshold > 0 AND red_threshold > 0 AND yellow_threshold > red_threshold)
  );