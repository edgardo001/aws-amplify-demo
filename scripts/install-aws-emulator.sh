#!/usr/bin/env bash
set -euo pipefail

OS="$(uname -s)"
ARCH="$(uname -m)"

if [[ "$OS" != "Linux" ]]; then
  echo "AWS Emulator corre de forma nativa solo en Linux."
  echo "En macOS o Windows usa Docker siguiendo docs/aws-emulator-guide.md."
  exit 1
fi

case "$ARCH" in
  x86_64|amd64)
    DEB_ARCH="amd64"
    RPM_ARCH="x86_64"
    ;;
  aarch64|arm64)
    DEB_ARCH="arm64"
    RPM_ARCH="aarch64"
    ;;
  *)
    echo "Arquitectura no soportada: $ARCH"
    exit 1
    ;;
esac

if command -v apt-get >/dev/null 2>&1; then
  TMP_PKG="$(mktemp --suffix=.deb)"
  echo "Descargando aws-emulator ($DEB_ARCH) desde AWS..."
  curl -fsSLo "$TMP_PKG" "https://downloads.aws.com/aws-emulator/packages/aws-emulator/LTS/latest/aws-emulator_${DEB_ARCH}.deb"
  sudo apt-get install -y "$TMP_PKG"
  rm -f "$TMP_PKG"
elif command -v dnf >/dev/null 2>&1; then
  sudo dnf install -y "https://downloads.aws.com/aws-emulator/packages/aws-emulator/LTS/latest/aws-emulator-${RPM_ARCH}.rpm"
elif command -v yum >/dev/null 2>&1; then
  sudo yum install -y "https://downloads.aws.com/aws-emulator/packages/aws-emulator/LTS/latest/aws-emulator-${RPM_ARCH}.rpm"
else
  echo "No se detectó apt-get, dnf ni yum. Instala manualmente desde https://github.com/aws/aws-emulator."
  exit 1
fi

aws-emulator -v
