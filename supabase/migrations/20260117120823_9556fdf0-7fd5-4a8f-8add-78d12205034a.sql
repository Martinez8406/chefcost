-- Add SELECT policy for admins to view allowed_emails in admin panel
CREATE POLICY "Admins can view allowed emails"
ON public.allowed_emails
FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));