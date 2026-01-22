-- Add policy to completely block unauthenticated access to admin_audit_logs
-- The existing SELECT policy already checks for admin role, but let's ensure it's secure

-- Drop existing policy if exists and recreate with proper security
DROP POLICY IF EXISTS "Admins can view audit logs" ON public.admin_audit_logs;

-- Create more restrictive policy that explicitly requires authentication
CREATE POLICY "Only authenticated admins can view audit logs"
ON public.admin_audit_logs
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));