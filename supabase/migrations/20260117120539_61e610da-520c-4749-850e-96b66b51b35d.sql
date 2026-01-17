-- Remove the public SELECT policy that exposes emails
DROP POLICY IF EXISTS "Anyone can check if email is allowed" ON public.allowed_emails;

-- Create a secure function that only returns true/false without exposing emails
CREATE OR REPLACE FUNCTION public.check_email_allowed(check_email text)
RETURNS TABLE (is_allowed boolean, is_used boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    EXISTS (SELECT 1 FROM public.allowed_emails WHERE email = lower(trim(check_email))) as is_allowed,
    EXISTS (SELECT 1 FROM public.allowed_emails WHERE email = lower(trim(check_email)) AND used_at IS NOT NULL) as is_used
$$;

-- Create a function to mark email as used (called after successful signup)
CREATE OR REPLACE FUNCTION public.mark_email_used(used_email text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.allowed_emails 
  SET used_at = now() 
  WHERE email = lower(trim(used_email)) AND used_at IS NULL;
END;
$$;