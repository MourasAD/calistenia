#!/usr/bin/env bash
# Genera la clave de firma del APK (se hace UNA sola vez).
# Requiere Java (keytool). Funciona en Linux, macOS, Git Bash o GitHub Codespaces.
#
# Uso: bash scripts/generate-keystore.sh
#
# Resultado:
#   - calistenia-release.jks       → GUARDALO en un lugar seguro (no lo subas al repo)
#   - calistenia-release.jks.b64   → contenido para el secreto ANDROID_KEYSTORE_BASE64
set -euo pipefail

if ! command -v keytool >/dev/null 2>&1; then
  echo "No se encontró 'keytool'. Instalá Java (JDK 17 o superior) o usá GitHub Codespaces." >&2
  exit 1
fi

OUT="calistenia-release.jks"
ALIAS="calistenia"
if [ -f "$OUT" ]; then
  echo "Ya existe $OUT. No se sobrescribe (perderías la posibilidad de actualizar la app)." >&2
  exit 1
fi

read -r -s -p "Elegí una contraseña (mínimo 6 caracteres): " PASS; echo
read -r -s -p "Repetí la contraseña: " PASS2; echo
if [ "$PASS" != "$PASS2" ] || [ ${#PASS} -lt 6 ]; then
  echo "Las contraseñas no coinciden o son muy cortas." >&2
  exit 1
fi

keytool -genkeypair -v \
  -keystore "$OUT" -storetype PKCS12 \
  -alias "$ALIAS" -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass "$PASS" -keypass "$PASS" \
  -dname "CN=Calistenia, OU=Personal, O=Personal, C=AR"

base64 < "$OUT" | tr -d '\n' > "$OUT.b64"

cat <<MSG

Listo. Ahora en GitHub: Settings → Secrets and variables → Actions → New repository secret
  ANDROID_KEYSTORE_BASE64   = (todo el contenido de $OUT.b64)
  ANDROID_KEYSTORE_PASSWORD = la contraseña que elegiste
  ANDROID_KEY_ALIAS         = $ALIAS
  ANDROID_KEY_PASSWORD      = la contraseña que elegiste

IMPORTANTE: guardá $OUT y la contraseña en un lugar seguro y BORRÁ $OUT.b64.
Si perdés la clave, no vas a poder instalar actualizaciones encima de la app
(tendrías que exportar tus datos, desinstalar e instalar de nuevo).
MSG
