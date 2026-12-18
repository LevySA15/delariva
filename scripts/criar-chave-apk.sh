#!/usr/bin/env bash
# Cria UMA vez a chave que assina o APK do DELARIVA SAJ e grava a senha em um arquivo só do dono.
# Nunca sobrescreve: se a chave se perde, o app já instalado nos celulares não consegue mais ser atualizado.
# A pasta fica FORA do repositório (o repositório é público). Faça uma cópia dela em lugar seguro.
set -euo pipefail

PASTA="${DELARIVA_CHAVES:-$HOME/delariva-chaves}"
CHAVE="$PASTA/delariva-release.jks"
PROPRIEDADES="$PASTA/assinatura.properties"

if [ -e "$CHAVE" ] || [ -e "$PROPRIEDADES" ]; then
  echo "Já existe uma chave em $PASTA. Não vou sobrescrever." >&2
  exit 1
fi

umask 077
mkdir -p "$PASTA"
chmod 700 "$PASTA"

DELARIVA_SENHA="$(openssl rand -base64 36 | tr -d '/+=\n' | cut -c1-28)"
export DELARIVA_SENHA

keytool -genkeypair \
  -keystore "$CHAVE" -storetype PKCS12 \
  -storepass:env DELARIVA_SENHA -keypass:env DELARIVA_SENHA \
  -alias delariva -keyalg RSA -keysize 2048 -validity 10000 \
  -dname "CN=DELARIVA SAJ, OU=Jiu-Jitsu, O=DELARIVA SAJ, L=Santo Antonio de Jesus, ST=BA, C=BR"

cat > "$PROPRIEDADES" <<PROP
storeFile=$CHAVE
storePassword=$DELARIVA_SENHA
keyAlias=delariva
keyPassword=$DELARIVA_SENHA
PROP
chmod 600 "$CHAVE" "$PROPRIEDADES"

echo
echo "Chave criada em: $PASTA"
echo "FAÇA UMA CÓPIA dessa pasta em lugar seguro (pendrive, Drive pessoal). Sem ela não há como atualizar o app."
