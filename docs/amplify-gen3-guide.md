# Guía de AWS Amplify Gen 3 para NexusCRM

Esta guía detalla cómo operar el backend administrado de **AWS Amplify Gen 3** (PostgreSQL 17, Better Auth y PostgREST Data API) tanto en desarrollo local como en la nube de AWS.

## 1. Variables de Entorno

| Variable | Uso | En `.examen.env` | En `.env` |
| :--- | :--- | :---: | :---: |
| `AMPLIFY_BACKEND_URL` | Endpoint unificado de Auth y Data API | Plantilla | Valor real / local |
| `AMPLIFY_BACKEND_PUBLISHABLE_KEY` | Publishable key de la rama (`hpk_v1.local` en local) | Plantilla | Valor real / local |
| `AUTH_SECRET` | Clave HMAC-SHA256 para firmar cookies SSR | Plantilla | Secreto real |
| `PUBLIC_APP_NAME` | Título de la marca en UI | `NexusCRM` | `NexusCRM` |
| `PUBLIC_APP_URL` | URL base para enlaces y orígenes confiables | `http://localhost:4321` | URL del entorno |

> **Importante**: En despliegues reales sobre AWS Amplify Gen 3 o al ejecutar `aws amplifygen3 local run`, Amplify inyecta automáticamente `AMPLIFY_BACKEND_URL` y `AMPLIFY_BACKEND_PUBLISHABLE_KEY` en el entorno de ejecución.

## 2. Desarrollo Local con PostgreSQL 17 y Better Auth

Requisitos previos: AWS CLI v2 (`aws amplifygen3`) y Docker o Finch en ejecución.

```bash
# 1. Iniciar PostgreSQL 17 local, Better Auth, Data API y servidor Astro
aws amplifygen3 local run

# 2. Verificar estado de migraciones locales
aws amplifygen3 local migration list

# 3. Crear una nueva migración (respeta el prefijo UTC de 14 dígitos)
aws amplifygen3 local migration create --description "add_customer_tags"
```

### Crear usuarios iniciales en el entorno local o preview

```bash
# Crear usuario en Better Auth
aws amplifygen3 backend user create --email admin@nexuscrm.cl --email-verified

# Obtener su ID y registrar su perfil con rol 'admin' en PostgreSQL
USER_ID=$(aws amplifygen3 backend user get --env preview --email admin@nexuscrm.cl --query Id --output text)
aws amplifygen3 db query --env preview \
  "INSERT INTO public.crm_profiles (user_id, email, full_name, role) VALUES ('$USER_ID', 'admin@nexuscrm.cl', 'Carolina Méndez', 'admin');"
```

## 3. Reglas de Migraciones SQL en Amplify Gen 3

1. **Nunca modifiques** una migración ya aplicada (`checksum_mismatch`). Crea una nueva migración para alterar tablas o políticas.
2. **Orden estricto**: Cada archivo debe iniciar con un timestamp UTC de 14 dígitos (`YYYYMMDDHHMMSS_descripcion.sql`) mayor al último aplicado.
3. **Permisos explícitos**: Toda tabla en `public` expuesta por PostgREST requiere `ENABLE ROW LEVEL SECURITY` y sentencias `GRANT` explícitas para `authenticated`.

## 4. Despliegue a AWS Amplify Gen 3

```bash
# Construir localmente para verificar el output .amplify/
npm run build

# Primer despliegue: crea la app, el backend PostgreSQL 17 y aplica migraciones en preview
aws amplifygen3 deploy --env preview

# Despliegue a producción
aws amplifygen3 deploy --env production
```
