# AGENTS.md — Guía para Agentes de Desarrollo (EGM)

Este proyecto sigue las prácticas de diseño y revisión de software de **Elephant Goldfish Model (EGM)** (`google/elephant-goldfish-model`).

## Principios de Trabajo

1. **Separación clara de responsabilidades**:
   - `src/pages/`: Rutas SSR de Astro 7 y manejo de formularios/sesión.
   - `src/lib/`: Lógica de autenticación (`auth.ts`) y acceso a datos (`crm-store.ts`).
   - `migrations/`: Única fuente de verdad para el esquema PostgreSQL 17 y políticas RLS en Amplify Gen 3.
2. **Seguridad y Variables de Entorno**:
   - Nunca subir `.env` ni `.secrets/` al repositorio.
   - Mantener `.examen.env` actualizado cada vez que se agregue una nueva variable de entorno.
3. **Control de Acceso por Roles (RBAC)**:
   - Toda ruta privada (`/dashboard`, `/crm`) debe validar la sesión en el servidor (`getSessionUser(Astro.cookies)`) antes de renderizar o mutar datos.
   - Los roles soportados son `admin` y `agent`.
4. **Verificación**:
   - Ejecutar `npm run build` después de cualquier cambio estructural para confirmar que Astro 7 y TypeScript compilan sin errores.
5. **Commits Atómicos (Conventional Commits v1.0.0)**:
   - Cada commit debe ser **atómico**: encapsular un único cambio lógico cohesivo (sin mezclar capas no relacionadas como migraciones SQL, páginas UI y documentación en un mismo commit salvo que sean inseparables).
   - Todo mensaje de commit debe seguir estrictamente la especificación [Conventional Commits v1.0.0](https://www.conventionalcommits.org/en/v1.0.0/).

## Estándar de Commits (Conventional Commits v1.0.0)

Formato obligatorio:

```text
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

- **Tipos permitidos**: `feat`, `fix`, `docs`, `chore`, `build`, `refactor`, `test`, `perf`, `ci`, `style`.
- **Scopes recomendados en este proyecto**: `config`, `db`, `auth`, `crm`, `emulator`, `ui`.
- **Breaking changes**: Indicar con `!` después del tipo/scope (ej. `feat(auth)!: ...`) y/o pie `BREAKING CHANGE: <detalle>`.

## Flujo EGM (Elephant & Goldfish)

- **Elephant (Diseño con Contexto)**: Toda nueva funcionalidad o cambio estructural debe documentar sus objetivos, límites de componentes, invariantes y no-objetivos en `docs/egm-design-spec.md` y actualizar los diagramas Mermaid en `docs/architecture.md` si cambia la arquitectura.
- **Goldfish (Revisión Independiente)**: Antes de dar por terminado un cambio, revisar las interfaces y los contratos reales del código frente a la documentación y los tipos instalados (`@aws-amplifygen3/backend-client-js`, `@aws-amplifygen3/adapter-astro`) sin asumir comportamiento no verificado.

## Contratos e Invariantes por Módulo

| Módulo | Responsabilidad | Invariantes |
| :--- | :--- | :--- |
| `src/lib/amplify.ts` | Cliente `@aws-amplifygen3/backend-client-js` (`createClient<Database>`) | Nunca activar modo Amplify con valores placeholder en `AMPLIFY_BACKEND_URL` o `AMPLIFY_BACKEND_PUBLISHABLE_KEY`. |
| `src/lib/aws-emulator.ts` | Clientes AWS SDK v3 (`STS`, `AmplifyGen3`, `S3`) para `aws-emulator` | Usar siempre `127.0.0.1` (nunca `localhost`), verificar TLS con `ca.pem` (nunca deshabilitar verificación TLS) y restringir la inspección/exportación S3 al rol `admin`. |
| `src/lib/auth.ts` | Autenticación Better Auth / Demo local + cookies firmadas | La cookie `nexus_crm_session` debe firmarse y verificarse con HMAC-SHA256 (`timingSafeEqual`) usando `AUTH_SECRET`. |
| `src/lib/crm-store.ts` | Operaciones CRUD de clientes, deals y métricas | Un `agent` solo puede leer, editar o eliminar registros donde `ownerId === user.id` y nunca puede reasignar `ownerId`. |
| `src/middleware.ts` | Hidratación de `Astro.locals.user` y protección de rutas | Toda petición sin sesión válida hacia `/dashboard` o `/crm` redirige a `/login`. |
| `scripts/dev-with-emulator.sh` | Lanzador local de `aws-emulator` + `bootstrap` + `astro dev` | Limpiar variables reales de AWS (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_PROFILE`) antes de apuntar al emulador y ejecutar con `--telemetry off`. |
| `migrations/*.sql` | Esquema PostgreSQL 17 y políticas RLS | Archivos con prefijo UTC de 14 dígitos (`YYYYMMDDHHMMSS_desc.sql`); nunca editar una migración ya aplicada. |

## Lista de Verificación Pre-Entrega

- [ ] `npm run build` finaliza con código `0` y genera `.amplify/deployment-manifest.json`.
- [ ] `git status --short` confirma que `.env`, `.secrets/`, `amplify.local.json`, `.amplify/` y `node_modules/` permanecen ignorados.
- [ ] `.examen.env` está al día con todas las variables requeridas.
- [ ] Rutas `/`, `/login`, `/dashboard`, `/crm` y `/logout` responden y validan RBAC correctamente.
- [ ] Con `aws-emulator` activo, `STS`, `AmplifyGen3` y exportación de snapshots a `S3` funcionan solo para `admin`.
