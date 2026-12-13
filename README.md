# NexusCRM — AstroJS 7 + Tailwind CSS v4 + AWS Amplify Gen 3

Aplicación full-stack de gestión de clientes (CRM) construida con **AstroJS 7 (SSR)**, **Tailwind CSS v4** y **AWS Amplify Gen 3** (PostgreSQL 17 administrado, Better Auth, PostgREST Data API y `@aws-amplifygen3/adapter-astro`), diseñada y revisada bajo la metodología **Elephant Goldfish Model (EGM)**.

## Características Principales

- **Página de Bienvenida (`/`)**: Landing pública con resumen de capacidades, arquitectura y matriz de roles.
- **Autenticación Segura (`/login`, `/logout`)**:
  - Cookies `HttpOnly` firmadas con **HMAC-SHA256** (`AUTH_SECRET`) para prevenir manipulación de roles.
  - Integración nativa con **Better Auth** de AWS Amplify Gen 3 (`auth.signIn.email`) y modo demo local automático cuando no hay backend remoto configurado.
- **Control de Acceso por Roles (RBAC + PostgreSQL RLS)**:
  - **Admin (`admin`)**: Visibilidad global de clientes y oportunidades, reasignación de responsables, rendimiento del equipo y directorio de usuarios/roles.
  - **Agente (`agent`)**: Gestión aislada de su propia cartera de clientes y oportunidades (`owner_id = auth.uid()`).
- **Dashboard Ejecutivo (`/dashboard`)**: Ruta privada con KPIs comerciales, desglose visual del pipeline por etapa (`Prospección`, `Calificado`, `Propuesta`, `Ganado`, `Perdido`) y resumen de equipo para administradores.
- **Administración CRM (`/crm`)**: Ruta privada con buscador, filtro por estado, creación de clientes, edición en línea, eliminación, gestión de oportunidades (deals), directorio de roles y exportación de respaldos JSON a Amazon S3 emulado para `admin`.
- **Emulación Local AWS (`aws/aws-emulator`)**: Integración lista para desarrollo local sobre `https://127.0.0.1:9297` emulando las APIs de **AWS Amplify Gen 3** (`@aws-sdk/client-amplifygen3`), **Amazon S3** (`@aws-sdk/client-s3`) y **AWS STS** (`@aws-sdk/client-sts`) sin necesidad de cuenta AWS.

## Matriz de Roles (RBAC)

| Capacidad | Admin (`admin`) | Agente (`agent`) |
| :--- | :---: | :---: |
| Ver métricas globales y rendimiento del equipo | ✅ | ❌ (solo cartera propia) |
| Ver, editar y eliminar clientes propios | ✅ | ✅ |
| Ver, editar y eliminar clientes de otros agentes | ✅ | ❌ |
| Reasignar responsable (`owner_id`) de un cliente | ✅ | ❌ |
| Crear y avanzar etapas de oportunidades (deals) | ✅ (todos) | ✅ (solo propios) |
| Ver directorio de usuarios y roles en `/crm` | ✅ | ❌ |
| Ver panel AWS Emulator y exportar snapshots a S3 | ✅ | ❌ |

## Estructura del Proyecto

```text
├── amplify.jsonc                         # Configuración de AWS Amplify Gen 3 (build + Better Auth)
├── astro.config.mjs                      # Astro 7 SSR + @aws-amplifygen3/adapter-astro + Tailwind v4
├── .env                                  # Variables locales reales (IGNORADO en Git)
├── .examen.env                           # Plantilla de variables de entorno (INCLUIDO en Git)
├── migrations/
│   └── 20261212000000_init_crm.sql       # Esquema PostgreSQL 17, private.is_admin(), RLS y GRANTS
├── scripts/
│   ├── install-aws-emulator.sh           # Instalador Linux para aws/aws-emulator (.deb / .rpm)
│   ├── bootstrap-emulator.mjs            # Aprovisiona app Amplify Gen 3 y bucket S3 en el emulador
│   └── dev-with-emulator.sh              # Arranca aws-emulator (:9297) + bootstrap + astro dev
├── docs/
│   ├── architecture.md                   # Arquitectura del sistema y diagramas Mermaid
│   ├── egm-design-spec.md                # Especificación EGM, contratos e invariantes
│   ├── amplify-gen3-guide.md             # Guía de desarrollo local y despliegue en Amplify Gen 3
│   └── aws-emulator-guide.md             # Guía de emulación local con aws/aws-emulator
├── src/
│   ├── db.types.ts                       # Tipos TypeScript de tablas PostgreSQL para backend-client-js
│   ├── env.d.ts                          # Tipado de App.Locals (user)
│   ├── middleware.ts                     # Hidratación de sesión y protección de rutas privadas
│   ├── layouts/BaseLayout.astro          # Layout principal con navegación e indicador de rol/emulador
│   ├── lib/
│   │   ├── amplify.ts                    # Factory createClient<Database> de Amplify Gen 3
│   │   ├── aws-emulator.ts               # Clientes STS, AmplifyGen3 y S3 contra aws-emulator
│   │   ├── auth.ts                       # Autenticación Better Auth / Demo + firma HMAC-SHA256
│   │   └── crm-store.ts                  # Lógica CRUD, pipeline de deals y métricas RBAC
│   ├── pages/
│   │   ├── index.astro                   # Página de bienvenida
│   │   ├── login.astro                   # Login con autocompletado de cuentas demo
│   │   ├── logout.ts                     # Cierre de sesión
│   │   ├── dashboard.astro               # Dashboard ejecutivo privado
│   │   └── crm.astro                     # Administración CRM privada + respaldos S3
│   └── styles/global.css                 # Tailwind CSS v4
├── AGENTS.md                             # Guía y contratos para agentes (EGM)
└── README.md
```

## Variables de Entorno (`.env` vs `.examen.env`)

- **`.examen.env`**: Plantilla documentada que **sí se sube** al repositorio.
- **`.env`**: Copia local con secretos reales que **no se sube** al repositorio (excluido en `.gitignore`).

```bash
cp .examen.env .env
```

Variables principales:
- `AMPLIFY_BACKEND_URL`: URL del backend Amplify Gen 3 (inyectada automáticamente en despliegues y en `aws amplifygen3 local run`).
- `AMPLIFY_BACKEND_PUBLISHABLE_KEY`: Clave pública del branch (`hpk_v1.local` en local).
- `AUTH_SECRET`: Secreto HMAC-SHA256 (mínimo 32 caracteres) para firmar la cookie SSR `nexus_crm_session`.
- `AWS_EMULATOR_ENABLED` / `AWS_EMULATOR_PORT` / `AWS_EMULATOR_S3_BUCKET` / `EMULATOR_TELEMETRY`: Configuración para la emulación local con `aws/aws-emulator`.
- `PUBLIC_APP_NAME` / `PUBLIC_APP_URL`: Nombre y URL pública de la aplicación.

## Inicio Rápido

### 1. Desarrollo Local con AWS Emulator (`aws/aws-emulator`)

Emula localmente las APIs de AWS (`STS`, `Amplify Gen 3`, `Amazon S3`) en `https://127.0.0.1:9297` sin cuenta AWS:

```bash
# Instalar aws-emulator en Linux (solo la primera vez)
npm run emulator:install

# Iniciar aws-emulator + bootstrap de app Amplify Gen 3 y bucket S3 + Astro dev
npm run dev:emulator
```

### 2. Modo Demo Local (solo Astro SSR)

```bash
npm install
cp .examen.env .env
npm run dev
```

Abre `http://localhost:4321` e inicia sesión con cualquiera de las cuentas de prueba:
- **Admin**: `admin@nexuscrm.cl` / `admin123` (`Carolina Méndez`)
- **Agente 1**: `agente@nexuscrm.cl` / `agente123` (`Matías Rojas`)
- **Agente 2**: `camila@nexuscrm.cl` / `camila123` (`Camila Fuentes`)

### 3. Compilación y Despliegue en AWS Amplify Gen 3

Para compilar el artefacto `.amplify/` listo para despliegue:

```bash
npm run build
```

Para desplegar a AWS Amplify Gen 3:

```bash
aws amplifygen3 deploy --env preview
# Luego a producción:
aws amplifygen3 deploy --env production
```

## Convención de Commits

Este repositorio utiliza **commits atómicos** guiados por **[Conventional Commits v1.0.0](https://www.conventionalcommits.org/en/v1.0.0/)**:

- Cada commit agrupa un único cambio lógico cohesivo (`<type>[scope]: <description>`).
- Tipos principales: `feat`, `fix`, `docs`, `chore`, `build`, `refactor`, `test`.
- Scopes del proyecto: `config`, `db`, `auth`, `crm`, `emulator`, `ui`.
