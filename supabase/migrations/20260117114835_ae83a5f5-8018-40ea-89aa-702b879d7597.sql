-- Create allowed_emails table for registration whitelist
CREATE TABLE public.allowed_emails (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email text NOT NULL UNIQUE,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  used_at timestamp with time zone DEFAULT NULL
);

-- Enable RLS
ALTER TABLE public.allowed_emails ENABLE ROW LEVEL SECURITY;

-- Allow anyone to check if their email is allowed (for signup validation)
CREATE POLICY "Anyone can check if email is allowed"
ON public.allowed_emails
FOR SELECT
USING (true);

-- Only service role can manage the whitelist (you'll add emails via Lovable Cloud)