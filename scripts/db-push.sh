#!/usr/bin/env bash
# Aplica las migraciones por el pooler de Supabase (IPv4). Uso: db-push.sh [--dry-run]
# Requiere SUPABASE_DB_PASSWORD, SUPABASE_PROJECT_REF y SUPABASE_REGION. No imprime la contraseña.
set -uo pipefail
: "${SUPABASE_DB_PASSWORD:?falta SUPABASE_DB_PASSWORD}"
pass=$(node -e 'process.stdout.write(encodeURIComponent(process.env.SUPABASE_DB_PASSWORD))')
for prefix in aws-1 aws-0; do
  url="postgresql://postgres.${SUPABASE_PROJECT_REF}:${pass}@${prefix}-${SUPABASE_REGION}.pooler.supabase.com:5432/postgres"
  echo "Probando pooler ${prefix}-${SUPABASE_REGION}"
  if npx supabase db push --db-url "$url" "$@"; then exit 0; fi
done
echo "No se pudo conectar por ningún pooler" >&2
exit 1
