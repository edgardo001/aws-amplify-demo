#!/usr/bin/env bash
set -euo pipefail

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

PORT="${AWS_EMULATOR_PORT:-9297}"
EMU_DIR="$HOME/.aws/emulator/$PORT"
STARTED_EMU=0
EMU_PID=""

cleanup() {
  if [ "$STARTED_EMU" -eq 1 ] && [ -n "$EMU_PID" ] && kill -0 "$EMU_PID" 2>/dev/null; then
    echo "Deteniendo aws-emulator (PID $EMU_PID)..."
    kill -TERM "$EMU_PID" 2>/dev/null || true
    wait "$EMU_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

if ! command -v aws-emulator >/dev/null 2>&1; then
  echo "aws-emulator no está instalado. Ejecuta primero: npm run emulator:install"
  exit 1
fi

if [ -f "$EMU_DIR/ca.pem" ] && curl -sf --cacert "$EMU_DIR/ca.pem" "https://127.0.0.1:$PORT/__admin/health" >/dev/null 2>&1; then
  echo "aws-emulator ya está activo en https://127.0.0.1:$PORT"
else
  echo "Iniciando aws-emulator en https://127.0.0.1:$PORT (--telemetry off)..."
  export EMULATOR_TELEMETRY=off
  aws-emulator --telemetry off -p "$PORT" >/tmp/aws-emulator-"$PORT".log 2>&1 &
  EMU_PID=$!
  STARTED_EMU=1

  READY=0
  for _ in $(seq 1 30); do
    if [ -f "$EMU_DIR/ca.pem" ] && curl -sf --cacert "$EMU_DIR/ca.pem" "https://127.0.0.1:$PORT/__admin/health" >/dev/null 2>&1; then
      READY=1
      break
    fi
    sleep 1
  done

  if [ "$READY" -ne 1 ]; then
    echo "aws-emulator no respondió a tiempo. Logs:"
    cat /tmp/aws-emulator-"$PORT".log || true
    exit 1
  fi
fi

# Limpiar credenciales reales de AWS y apuntar SDKs al emulador local
unset AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN AWS_PROFILE
export AWS_ENDPOINT_URL="https://127.0.0.1:$PORT"
export AWS_SHARED_CREDENTIALS_FILE="$EMU_DIR/emulator_credentials"
export AWS_CONFIG_FILE="$EMU_DIR/config"
export AWS_CA_BUNDLE="$EMU_DIR/ca.pem"
export NODE_EXTRA_CA_CERTS="$EMU_DIR/ca.pem"
export AWS_EC2_METADATA_DISABLED=true
export AWS_DISABLE_HOST_PREFIX_INJECTION=true
export AWS_REGION="${AWS_REGION:-us-east-1}"
export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-us-east-1}"
export AWS_EMULATOR_ENABLED=true
export EMULATOR_TELEMETRY=off

node scripts/bootstrap-emulator.mjs
npx astro dev "$@"
