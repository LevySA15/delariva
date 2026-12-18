#!/usr/bin/env bash
# Gera o APK de release assinado do DELARIVA SAJ e o coloca em public/delariva-saj.apk (servido em /delariva-saj.apk).
# Uso: npm run apk        (a chave é criada uma vez com scripts/criar-chave-apk.sh)
#
# Este PC tem 7 GB de RAM: o Gradle roda dentro de um teto de memória (cgroup) e com um só trabalhador.
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$RAIZ"

TETO="${DELARIVA_TETO_MEMORIA:-2800M}"
if [ -z "${DELARIVA_DENTRO_DO_TETO:-}" ] && command -v systemd-run >/dev/null 2>&1; then
  exec systemd-run --user --scope -q -p "MemoryMax=$TETO" -p MemorySwapMax=0 \
    env DELARIVA_DENTRO_DO_TETO=1 bash "${BASH_SOURCE[0]}" "$@"
fi

ASSINATURA="${DELARIVA_ASSINATURA:-$HOME/delariva-chaves/assinatura.properties}"
if [ ! -f "$ASSINATURA" ]; then
  echo "Não achei a chave de assinatura em $ASSINATURA." >&2
  echo "Crie com: bash scripts/criar-chave-apk.sh (e guarde uma cópia da pasta)." >&2
  exit 1
fi
export DELARIVA_ASSINATURA="$ASSINATURA"

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
if [ ! -d "$ANDROID_HOME/platforms" ]; then
  echo "Não achei o Android SDK em $ANDROID_HOME (defina ANDROID_HOME)." >&2
  exit 1
fi

# O Capacitor CLI exige Node 22 ou mais novo; se o Node do PATH for mais velho, tenta o do nvm.
if [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  NODE22="$(ls -d "${NVM_DIR:-$HOME/.nvm}"/versions/node/v2[2-9]*/bin 2>/dev/null | sort -V | tail -1 || true)"
  if [ -z "$NODE22" ]; then
    echo "O Capacitor precisa de Node 22 ou mais novo e não achei um." >&2
    exit 1
  fi
  export PATH="$NODE22:$PATH"
fi

echo "==> Sincronizando o projeto Android com o Capacitor"
npx cap sync android

echo "==> Gerando o APK de release (assinado)"
(cd android && ./gradlew assembleRelease --no-daemon --max-workers=1 -Dorg.gradle.jvmargs=-Xmx1024m)

BRUTO="android/app/build/outputs/apk/release/app-release.apk"
if [ ! -f "$BRUTO" ]; then
  echo "O Gradle terminou sem gerar $BRUTO (a assinatura não foi aplicada?)." >&2
  exit 1
fi

APKSIGNER="$(ls -d "$ANDROID_HOME"/build-tools/*/apksigner 2>/dev/null | sort -V | tail -1)"
echo "==> Conferindo a assinatura"
"$APKSIGNER" verify --print-certs "$BRUTO"

cp "$BRUTO" public/delariva-saj.apk
echo
echo "Pronto: public/delariva-saj.apk ($(du -h public/delariva-saj.apk | cut -f1))"
sha256sum public/delariva-saj.apk
