# Arquitectura de NexusCRM (AWS Amplify Gen 3 + AstroJS 7)

## Visión General

NexusCRM implementa una arquitectura **SSR-first** con **AstroJS 7** (`output: 'server'`) empaquetada mediante `@aws-amplifygen3/adapter-astro` hacia el directorio `.amplify/`. El backend administrado en **AWS Amplify Gen 3** provee autenticación (**Better Auth**), base de datos relacional (**PostgreSQL 17**) y una API REST automática (**PostgREST Data API**) protegida mediante **Row-Level Security (RLS)**.

## 1. Diagrama de Arquitectura del Sistema

```mermaid
flowchart LR
    U[Navegador / Cliente] -->|HTTPS SSR| EDGE[Amplify Gen 3 Edge<br/>.amplify/static/]
    EDGE -->|Rutas Dinámicas| SSR[AstroJS 7 Compute SSR<br/>.amplify/compute/default/]
    SSR -->|Middleware + HMAC Cookie| AUTH_LIB[src/lib/auth.ts]
    SSR -->|Consultas y Mutaciones| STORE[src/lib/crm-store.ts]
    STORE -->|createClient| SDK[@aws-amplifygen3/backend-client-js]
    SDK -->|Sign-In / JWT| BAUTH[Amplify Gen 3 Better Auth]
    SDK -->|REST + Bearer JWT| PGREST[PostgREST Data API]
    PGREST -->|RLS + private.is_admin| PG[(PostgreSQL 17<br/>crm_profiles, crm_customers, crm_deals)]
```

## 2. Flujo de Autenticación y Control de Acceso (RBAC)

```mermaid
sequenceDiagram
    participant U as Usuario
    participant MW as Astro Middleware (src/middleware.ts)
    participant L as /login (Astro SSR)
    participant A as auth.ts + Better Auth
    participant P as /dashboard & /crm

    U->>P: GET /dashboard (sin cookie)
    MW->>U: 302 Redirect -> /login
    U->>L: POST email + password
    L->>A: authenticateUser(email, password)
    alt Amplify Gen 3 configurado
        A->>A: client.auth.signIn.email() + lookup crm_profiles.role
    else Modo Demo Local
        A->>A: Verifica DEMO_USERS (admin | agent)
    end
    A-->>L: SessionUser
    L->>U: Set-Cookie nexus_crm_session (HttpOnly + HMAC-SHA256) + 302 /dashboard
    U->>P: GET /crm (con cookie firmada)
    MW->>A: getSessionUser(cookies) verifica HMAC con timingSafeEqual
    P->>P: Valida getSessionUser(Astro.cookies)
    alt Rol == admin
        P-->>U: Renderiza cartera global + directorio de usuarios/roles
    else Rol == agent
        P-->>U: Renderiza solo registros donde ownerId == user.id
    end
```

## 3. Modelo Entidad-Relación (PostgreSQL 17)

```mermaid
erDiagram
    AUTH_USER ||--|| crm_profiles : "user_id"
    AUTH_USER ||--o{ crm_customers : "owner_id"
    crm_customers ||--o{ crm_deals : "customer_id"

    AUTH_USER {
        text id PK
        text email
        text name
    }
    crm_profiles {
        uuid id PK
        text user_id UK
        text email UK
        text full_name
        text role "admin | agent"
        timestamptz created_at
    }
    crm_customers {
        uuid id PK
        text name
        text company
        text email
        text phone
        text status "lead | active | inactive"
        numeric deal_value
        text owner_id FK
        text owner_name
        text notes
        timestamptz created_at
        timestamptz updated_at
    }
    crm_deals {
        uuid id PK
        uuid customer_id FK
        text title
        numeric value
        text stage "prospecting | qualified | proposal | won | lost"
        text owner_id FK
        text owner_name
        timestamptz created_at
    }
```

## 4. Ciclo de Vida de Oportunidades (Deals)

```mermaid
stateDiagram-v2
    [*] --> prospecting : Nuevo lead calificando
    prospecting --> qualified : Necesidad y presupuesto validados
    qualified --> proposal : Propuesta enviada al cliente
    proposal --> won : Contrato firmado
    proposal --> lost : Descartado / Competencia
    qualified --> lost : Sin presupuesto
    won --> [*]
    lost --> [*]
```

## 5. Topología de Desarrollo Local con `aws/aws-emulator`

```mermaid
flowchart LR
    DEV["scripts/dev-with-emulator.sh"] -->|Arranca --telemetry off| EMU["aws-emulator<br/>https://127.0.0.1:9297"]
    EMU -->|Genera ca.pem + emulator_credentials| SECRETS["~/.aws/emulator/9297/"]
    DEV -->|Provisiona app + bucket| BOOT["scripts/bootstrap-emulator.mjs"]
    DEV -->|Lanza| ASTRO["AstroJS 7 SSR<br/>http://localhost:4321"]
    ASTRO -->|src/lib/aws-emulator.ts<br/>SigV4 + TLS ca.pem| EMU
    EMU --> STS["STS Emulado<br/>Account 000000000000"]
    EMU --> AG3["Amplify Gen 3 API<br/>nexus-crm-amplify-gen3"]
    EMU --> S3["Amazon S3 Emulado<br/>s3://nexus-crm-backups/"]
```

