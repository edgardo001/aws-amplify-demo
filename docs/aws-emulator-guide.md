# Guía de Emulación Local con `aws/aws-emulator`

NexusCRM integra **[AWS Emulator](https://github.com/aws/aws-emulator)** para emular localmente las APIs reales de AWS (`amplifygen3`, `s3` y `sts`) sin requerir una cuenta de AWS, credenciales reales ni Docker obligatorio en Linux.

## 1. Cómo funciona AWS Emulator

- Escucha por defecto en **`https://127.0.0.1:9297`** con un certificado autofirmado por ejecución (`ca.pem`) y credenciales temporales (`emulator_credentials`) guardadas en `~/.aws/emulator/<puerto>/`.
- Emula una cuenta AWS aislada (`000000000000`) en memoria. Al detenerse con `Ctrl+C` o `SIGTERM`, limpia los archivos de sesión y reinicia el estado.
- Verifica firmas **SigV4** por defecto para proteger el entorno local.
- Expone la ruta de salud `GET /__admin/health` (`200 ok`).

## 2. Instalación

### En Linux (x86_64 / aarch64)

```bash
npm run emulator:install
```

Esto ejecuta [scripts/install-aws-emulator.sh](file:///home/antigravity/scripts/install-aws-emulator.sh), que descarga el paquete oficial `.deb` o `.rpm` de AWS y verifica `aws-emulator -v`.

### En macOS o Windows (Docker)

```bash
mkdir -p ~/.aws/emulator
docker run --rm --memory=2g --memory-swap=2g -p 127.0.0.1:9297:9297 \
  -e HOME="$HOME" -v "$HOME/.aws/emulator:$HOME/.aws/emulator" \
  aws-emulator --telemetry off -p 9297
```

## 3. Arranque Integrado con AstroJS 7

```bash
npm run dev:emulator
```

El script [scripts/dev-with-emulator.sh](file:///home/antigravity/scripts/dev-with-emulator.sh) realiza automáticamente los siguientes pasos:

1. Inicia `aws-emulator --telemetry off -p 9297` si aún no está activo y espera a que `/__admin/health` devuelva `200 ok`.
2. Limpia variables reales (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN`, `AWS_PROFILE`) para evitar enviar tráfico accidental a AWS.
3. Configura `AWS_ENDPOINT_URL=https://127.0.0.1:9297`, `AWS_CA_BUNDLE`, `NODE_EXTRA_CA_CERTS`, `AWS_SHARED_CREDENTIALS_FILE`, `AWS_EC2_METADATA_DISABLED=true` y `AWS_DISABLE_HOST_PREFIX_INJECTION=true`.
4. Ejecuta [scripts/bootstrap-emulator.mjs](file:///home/antigravity/scripts/bootstrap-emulator.mjs) para aprovisionar de forma idempotente:
   - La app **Amplify Gen 3** `nexus-crm-amplify-gen3` (entornos `PRODUCTION` y `PREVIEW`).
   - El bucket **Amazon S3** `nexus-crm-backups` (modo path-style).
5. Arranca `npx astro dev`.

## 4. Capacidades en la UI (Rol `admin`)

- **En `/dashboard`**: El panel **"Emulación Local AWS (aws/aws-emulator)"** muestra en tiempo real la cuenta STS (`000000000000`), el ARN de la app Amplify Gen 3 emulada (`arn:aws:amplifygen3:...`) y el conteo de snapshots en S3.
- **En `/crm`**: El panel **"Respaldos en Amazon S3 (AWS Emulator)"** permite al `admin` exportar un snapshot JSON completo de clientes y oportunidades hacia `s3://nexus-crm-backups/snapshots/...` y listar los respaldos existentes. Los usuarios con rol `agent` no tienen acceso a estas acciones.

## 5. Buenas Prácticas de Seguridad e Invariantes

- **Siempre usa `127.0.0.1`**: Nunca reemplaces por `localhost` en `AWS_ENDPOINT_URL`; el SDK de S3 necesita dirección IP para usar path-style (`forcePathStyle: true`).
- **Nunca desactives TLS**: Usa siempre `~/.aws/emulator/<puerto>/ca.pem` vía `NODE_EXTRA_CA_CERTS` y `https.Agent({ ca })` en [src/lib/aws-emulator.ts](file:///home/antigravity/src/lib/aws-emulator.ts).
- **Telemetría desactivada en scripts**: El launcher inicia con `--telemetry off` y `EMULATOR_TELEMETRY=off`.
