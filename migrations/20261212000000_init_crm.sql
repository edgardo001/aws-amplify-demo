-- =============================================================================
-- Migración inicial para NexusCRM en AWS Amplify Gen 3 (PostgreSQL 17)
-- Convención obligatoria: prefijo UTC de 14 dígitos (YYYYMMDDHHMMSS_descripcion.sql)
-- Incluye esquema privado para helper SECURITY DEFINER, tablas CRM, índices,
-- Row-Level Security (RLS) y GRANTS explícitos para el rol authenticated.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Esquema privado fuera de la Data API pública (PostgREST expone solo public)
CREATE SCHEMA IF NOT EXISTS private;

-- 1. Perfiles de usuario y roles (vinculado a auth."user"(id) de Better Auth)
CREATE TABLE IF NOT EXISTS public.crm_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT UNIQUE NOT NULL REFERENCES auth."user"(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'agent')) DEFAULT 'agent',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS crm_profiles_user_id_idx ON public.crm_profiles (user_id);

-- Helper SECURITY DEFINER para consultar si el usuario autenticado es admin
-- sin provocar recursión infinita en las políticas RLS de public.crm_profiles.
CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.crm_profiles
    WHERE user_id = (SELECT auth.uid())
      AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;

-- 2. Clientes (Cuentas / Contactos)
CREATE TABLE IF NOT EXISTS public.crm_customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  company TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('lead', 'active', 'inactive')) DEFAULT 'lead',
  deal_value NUMERIC(12, 2) NOT NULL DEFAULT 0,
  owner_id TEXT NOT NULL DEFAULT (SELECT auth.uid()) REFERENCES auth."user"(id) ON DELETE CASCADE,
  owner_name TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS crm_customers_owner_id_idx ON public.crm_customers (owner_id);
CREATE INDEX IF NOT EXISTS crm_customers_status_idx ON public.crm_customers (status);

-- 3. Oportunidades / Deals
CREATE TABLE IF NOT EXISTS public.crm_deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.crm_customers(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  value NUMERIC(12, 2) NOT NULL DEFAULT 0,
  stage TEXT NOT NULL CHECK (stage IN ('prospecting', 'qualified', 'proposal', 'won', 'lost')) DEFAULT 'prospecting',
  owner_id TEXT NOT NULL DEFAULT (SELECT auth.uid()) REFERENCES auth."user"(id) ON DELETE CASCADE,
  owner_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS crm_deals_owner_id_idx ON public.crm_deals (owner_id);
CREATE INDEX IF NOT EXISTS crm_deals_customer_id_idx ON public.crm_deals (customer_id);

-- Habilitar Row-Level Security (RLS) en todas las tablas públicas
ALTER TABLE public.crm_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_deals ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para public.crm_profiles
CREATE POLICY "profiles_select_own_or_admin" ON public.crm_profiles
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id OR private.is_admin());

CREATE POLICY "profiles_insert_own_agent_or_admin" ON public.crm_profiles
  FOR INSERT TO authenticated
  WITH CHECK (
    ((SELECT auth.uid()) = user_id AND role = 'agent')
    OR private.is_admin()
  );

CREATE POLICY "profiles_update_own_safe_or_admin" ON public.crm_profiles
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id OR private.is_admin())
  WITH CHECK (
    ((SELECT auth.uid()) = user_id AND role = 'agent')
    OR private.is_admin()
  );

-- Políticas RLS para public.crm_customers
CREATE POLICY "customers_select_own_or_admin" ON public.crm_customers
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = owner_id OR private.is_admin());

CREATE POLICY "customers_insert_own_or_admin" ON public.crm_customers
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = owner_id OR private.is_admin());

CREATE POLICY "customers_update_own_or_admin" ON public.crm_customers
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = owner_id OR private.is_admin())
  WITH CHECK ((SELECT auth.uid()) = owner_id OR private.is_admin());

CREATE POLICY "customers_delete_own_or_admin" ON public.crm_customers
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = owner_id OR private.is_admin());

-- Políticas RLS para public.crm_deals
CREATE POLICY "deals_select_own_or_admin" ON public.crm_deals
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = owner_id OR private.is_admin());

CREATE POLICY "deals_insert_own_or_admin" ON public.crm_deals
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = owner_id OR private.is_admin());

CREATE POLICY "deals_update_own_or_admin" ON public.crm_deals
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = owner_id OR private.is_admin())
  WITH CHECK ((SELECT auth.uid()) = owner_id OR private.is_admin());

CREATE POLICY "deals_delete_own_or_admin" ON public.crm_deals
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = owner_id OR private.is_admin());

-- GRANTS explícitos para el rol authenticated (PostgREST Data API)
GRANT SELECT, INSERT, UPDATE ON public.crm_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_customers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_deals TO authenticated;
