# Especificación de Diseño EGM — NexusCRM

Documento elaborado siguiendo el modelo **Elephant Goldfish Model (EGM)** (`google/elephant-goldfish-model`): diseñar con contexto completo (*Elephant*) y verificar contratos e invariantes con ojos frescos (*Goldfish*).

## 1. Objetivos y Alcance (Goals)

- Proveer un CRM funcional en **AstroJS 7 (SSR)** y **Tailwind CSS v4** compatible con **AWS Amplify Gen 3** (`@aws-amplifygen3/adapter-astro` y `@aws-amplifygen3/backend-client-js`).
- Soportar página pública de bienvenida (`/`), autenticación (`/login`, `/logout`) y rutas privadas (`/dashboard`, `/crm`).
- Garantizar aislamiento estricto de datos entre roles (`admin` y `agent`) tanto en la capa SSR como en la capa PostgreSQL 17 (RLS).
- Permitir operación inmediata en modo demo local (sin depender de Docker/AWS) y transición transparente a PostgreSQL 17 + Better Auth al configurar `.env`.

## 2. Fuera de Alcance (Non-Goals)

- Facturación, pasarelas de pago o envío transaccional de correos SMTP desde el cliente.
- Registro público abierto de administradores (todo autoregistro queda restringido al rol `agent` mediante políticas RLS).

## 3. Contratos de Componentes e Invariantes

### 3.1 `src/lib/auth.ts`
- **Interface**: `authenticateUser(email, password)`, `setSessionCookie(cookies, user)`, `getSessionUser(cookies)`, `clearSessionCookie(cookies)`, `listDemoProfiles()`.
- **Invariantes**:
  - Las cookies de sesión usan formato `<base64url-payload>.<base64url-hmac>`.
  - La verificación de firma usa `crypto.timingSafeEqual` sobre SHA-256 HMAC con `AUTH_SECRET`. Cualquier alteración invalida la sesión.
  - Los flags de cookie siempre incluyen `httpOnly: true` y `sameSite: 'lax'`.
- **Efectos secundarios**: Lee `AUTH_SECRET` y emite peticiones HTTP a Better Auth cuando `isAmplifyConfigured()` es verdadero.

### 3.2 `src/lib/crm-store.ts`
- **Interface**: `listCustomersForUser`, `addCustomer`, `updateCustomer`, `deleteCustomer`, `listDealsForUser`, `addDeal`, `updateDealStage`, `getDashboardMetrics`, `listTeamSummaries`.
- **Invariantes**:
  - Si `user.role !== 'admin'`, toda consulta filtra por `ownerId === user.id` y toda mutación verifica propiedad antes de ejecutar cambios.
  - Solo `admin` puede asignar o reasignar `ownerId` al crear o editar un cliente.
  - `addDeal` valida que `customerId` pertenezca a los clientes visibles del usuario solicitante.
- **Efectos secundarios**: Muta el almacén local en memoria o ejecuta operaciones PostgREST sobre `crm_customers` / `crm_deals`.

### 3.3 `migrations/20261212000000_init_crm.sql`
- **Invariantes**:
  - La función `private.is_admin()` vive en el esquema `private` (no expuesto por PostgREST), usa `SECURITY DEFINER` y `SET search_path = ''` para prevenir recursión infinita en RLS y secuestro de `search_path`.
  - Solo el rol `authenticated` recibe `GRANT` explícitos; `anon` no tiene acceso a ninguna tabla CRM.

### 3.4 `src/lib/aws-emulator.ts`
- **Interface**: `isEmulatorAvailable()`, `getEmulatorDashboardInfo(user)`, `provisionEmulatedInfra(user)`, `listEmulatorS3Snapshots(user)`, `exportCrmSnapshotToEmulatorS3(user, snapshot)`.
- **Invariantes**:
  - Solo `user.role === 'admin'` puede aprovisionar infraestructura emulada, consultar metadatos STS/AmplifyGen3 o exportar snapshots JSON hacia S3.
  - Los clientes AWS SDK v3 (`STSClient`, `AmplifyGen3Client`, `S3Client`) usan exclusivamente `127.0.0.1` (`forcePathStyle: true`, `disableHostPrefix: true`) y verifican TLS con `ca.pem` (sin deshabilitar la validación de certificados).
- **Efectos secundarios**: Lee `~/.aws/emulator/<port>/ca.pem` y `emulator_credentials`, crea la app `nexus-crm-amplify-gen3` y el bucket `nexus-crm-backups`, y escribe objetos JSON bajo `snapshots/`.

## 4. Registro de Revisión Goldfish (Hallazgos Corregidos)

Durante la revisión independiente contra los paquetes reales `@aws-amplifygen3/*` y la documentación oficial de AWS Amplify Gen 3 se detectaron y corrigieron los siguientes puntos:

1. **Adaptador de Astro 7**: Se reemplazó `@astrojs/node` por el adaptador oficial `amplify()` de `@aws-amplifygen3/adapter-astro` en `astro.config.mjs`, generando directamente `.amplify/deployment-manifest.json`.
2. **Esquema `amplify.jsonc`**: Se eliminó el bloque no soportado `backend.database` y se configuró `backend.auth` válido para Better Auth (`appName`, `emailAndPassword`, `trustedOrigins`).
3. **Convención de Migraciones Amplify Gen 3**: Se renombró la migración al formato obligatorio con timestamp UTC de 14 dígitos (`20261212000000_init_crm.sql`), agregando `GRANT ... TO authenticated` y `private.is_admin()`.
4. **Integridad de Sesiones SSR**: Se añadió firma HMAC-SHA256 a la cookie `nexus_crm_session` para impedir escalada de privilegios manipulando el payload Base64url en el navegador.
5. **Tipado `Database` e integración SDK**: Se creó `src/db.types.ts` y `src/lib/amplify.ts` conectados a `@aws-amplifygen3/backend-client-js`.
6. **Contrato `CreateApp` en `aws/aws-emulator`**: Al inspeccionar `services/service-com-amazonaws-amplifygen3-omega/src/ops/create_app.rs` y `@aws-sdk/client-amplifygen3`, se validó que `DefaultEnvironmentsConfiguration` exige exactamente dos entradas (`PRODUCTION` y `PREVIEW`) con `EnvironmentPermissionsConfig.ExecutionRoleArn` y que S3 requiere IP `127.0.0.1` + `forcePathStyle: true`.
