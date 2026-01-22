-- Create audit log table for sensitive operations
CREATE TABLE public.admin_audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_user_id uuid NOT NULL,
    table_name text NOT NULL,
    operation text NOT NULL,
    record_id uuid,
    old_data jsonb,
    new_data jsonb,
    created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS on audit logs
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Only admins can view audit logs
CREATE POLICY "Admins can view audit logs"
ON public.admin_audit_logs
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- No one can modify audit logs (they're append-only via trigger)
-- Insert is done by SECURITY DEFINER trigger function

-- Create function to log admin operations
CREATE OR REPLACE FUNCTION public.log_admin_operation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        INSERT INTO public.admin_audit_logs (admin_user_id, table_name, operation, record_id, old_data)
        VALUES (auth.uid(), TG_TABLE_NAME, TG_OP, OLD.id, to_jsonb(OLD));
        RETURN OLD;
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO public.admin_audit_logs (admin_user_id, table_name, operation, record_id, old_data, new_data)
        VALUES (auth.uid(), TG_TABLE_NAME, TG_OP, NEW.id, to_jsonb(OLD), to_jsonb(NEW));
        RETURN NEW;
    ELSIF TG_OP = 'INSERT' THEN
        INSERT INTO public.admin_audit_logs (admin_user_id, table_name, operation, record_id, new_data)
        VALUES (auth.uid(), TG_TABLE_NAME, TG_OP, NEW.id, to_jsonb(NEW));
        RETURN NEW;
    END IF;
    RETURN NULL;
END;
$$;

-- Add trigger to allowed_emails table
CREATE TRIGGER audit_allowed_emails
    AFTER INSERT OR UPDATE OR DELETE ON public.allowed_emails
    FOR EACH ROW
    EXECUTE FUNCTION public.log_admin_operation();

-- Add trigger to user_roles table (also sensitive)
CREATE TRIGGER audit_user_roles
    AFTER INSERT OR UPDATE OR DELETE ON public.user_roles
    FOR EACH ROW
    EXECUTE FUNCTION public.log_admin_operation();