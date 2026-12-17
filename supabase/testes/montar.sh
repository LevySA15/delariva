#!/usr/bin/env bash
# Sobe um Postgres 16 DESCARTÁVEL, carrega os stubs do Supabase (stubs.sql) e as migrations em ordem, roda os
# arquivos de teste dados como argumento e desliga tudo. Nada toca um banco de verdade.
#
# Uso (sempre com teto de memória; o PC tem 8 GB):
#   systemd-run --user --scope -p MemoryMax=1G -p MemorySwapMax=0 \
#     bash supabase/testes/montar.sh supabase/testes/excluir-conta.test.sql
#
# Variáveis opcionais:
#   MIGRACOES_ATE=0027   só carrega as migrations até esse número (inclusive); padrão: todas
#   PGPORTA=55432        porta do servidor descartável
#
# Sem arquivos de teste, só confere que as migrations carregam e imprime "banco pronto".
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
PORTA="${PGPORTA:-55432}"
ATE="${MIGRACOES_ATE:-9999}"
DIR="$(mktemp -d "${TMPDIR:-/tmp}/delariva-pg.XXXXXX")"

parar() {
  "$BIN/pg_ctl" -D "$DIR/dados" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$DIR"
}
trap parar EXIT

"$BIN/initdb" -D "$DIR/dados" -U postgres --auth=trust -E UTF8 --no-locale >/dev/null
"$BIN/pg_ctl" -D "$DIR/dados" -w -l "$DIR/log" \
  -o "-p $PORTA -k $DIR -c listen_addresses= -c shared_buffers=32MB -c max_connections=20 -c wal_level=logical -c fsync=off -c synchronous_commit=off -c full_page_writes=off" \
  start >/dev/null

psql() { "$BIN/psql" -h "$DIR" -p "$PORTA" -U postgres -d postgres -X -q -v ON_ERROR_STOP=1 "$@"; }

psql -f "$RAIZ/supabase/testes/stubs.sql" >/dev/null

for arquivo in "$RAIZ"/supabase/migrations/*.sql; do
  numero="$(basename "$arquivo" | cut -c1-4)"
  if [ "$((10#$numero))" -gt "$((10#$ATE))" ]; then continue; fi
  # pg_net e pg_cron não existem num Postgres comum; os stubs já entregam net.* e cron.*.
  if ! sed -E '/^create extension if not exists (pg_net|pg_cron)/d' "$arquivo" | psql -f - >/dev/null 2>"$DIR/erro"; then
    echo "FALHOU ao carregar $(basename "$arquivo"):" >&2
    cat "$DIR/erro" >&2
    exit 1
  fi
done

for teste in "$@"; do
  echo "== $(basename "$teste")"
  psql -f "$RAIZ/${teste#"$RAIZ/"}"
done

echo "banco pronto"
