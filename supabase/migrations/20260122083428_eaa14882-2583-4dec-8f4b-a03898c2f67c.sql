-- Fix mark_email_used to only allow users to mark their own email
CREATE OR REPLACE FUNCTION public.mark_email_used(used_email text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  calling_user_email text;
BEGIN
  -- Get the email of the currently authenticated user
  SELECT email INTO calling_user_email 
  FROM auth.users 
  WHERE id = auth.uid();
  
  -- Only allow marking if the email matches the authenticated user
  IF lower(trim(calling_user_email)) = lower(trim(used_email)) THEN
    UPDATE public.allowed_emails 
    SET used_at = now() 
    WHERE email = lower(trim(used_email)) AND used_at IS NULL;
  ELSE
    RAISE EXCEPTION 'Cannot mark email as used for another user';
  END IF;
END;
$$;