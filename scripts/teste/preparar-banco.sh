#!/usr/bin/env bash
# E1271 PR 1 — preparar o banco do ambiente de testes UMA vez (o projeto "Viva Nomads – Testes", vazio).
#
# O aplicar-migracoes.sh só aplica os aplicar-NNNN.sql a partir da 0076 (as anteriores foram aplicadas à mão em
# produção), e as migrações 0078 e 0228 não têm aplicar. Por isso o banco de testes nasce das MIGRAÇÕES (como o
# laboratório: supabase/migrations em ordem, mais o alinhamento com produção) e o registo é escrito na forma de produção
# (NNNN_nome, a partir da 0076), para que a esteira, daí em diante, aplique em testes exatamente o que aplica em produção.
#
#   TESTE_SUPABASE_DB_URL=… SUPABASE_DB_URL=… bash scripts/teste/preparar-banco.sh
#
# Recusa: sem TESTE_SUPABASE_DB_URL; o host igual ao de produção; um banco que já tem registo (já preparado).
# Nunca imprime a URL nem dados.
set -euo pipefail
: "${TESTE_SUPABASE_DB_URL:?Falta TESTE_SUPABASE_DB_URL.}"
node scripts/teste/trava-esteira.mjs --so-host
export PGCONNECT_TIMEOUT=20
p() { psql "$TESTE_SUPABASE_DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }

p -c "create schema if not exists supabase_migrations; create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);" > /dev/null
ja="$(p -At -c "select count(*) from supabase_migrations.schema_migrations where name ~ '^[0-9]{4}_'")"
if [ "$ja" != "0" ]; then
  echo "::error::o banco de testes já tem $ja migrações registadas — já está preparado; nada foi feito."
  exit 1
fi

n=0
for f in supabase/migrations/[0-9][0-9][0-9][0-9]_*.sql; do
  if ! p -1 -f "$f" > /dev/null 2> /tmp/preparar-erro.txt; then
    echo "::error::$(basename "$f") falhou: $(grep -m1 'ERROR' /tmp/preparar-erro.txt || echo 'erro sem mensagem')"
    exit 1
  fi
  n=$((n + 1))
done
echo "migrações aplicadas: $n"
p -f supabase/lab/alinhar-producao.sql > /dev/null
echo "alinhamento com produção aplicado"

# O registo na forma de produção: a versão do aplicar-NNNN.sql quando existe; senão uma versão de reserva.
registos=0
for f in supabase/migrations/[0-9][0-9][0-9][0-9]_*.sql; do
  base="$(basename "$f" .sql)"; num="${base:0:4}"
  [ "$((10#$num))" -lt 76 ] && continue
  versao="$(grep -oE "'[0-9]{14}', *'${num}_" "supabase/producao/aplicar-${num}.sql" 2>/dev/null | grep -oE '[0-9]{14}' | head -1 || true)"
  [ -z "$versao" ] && versao="0000000000${num}"
  p -c "insert into supabase_migrations.schema_migrations (version, name) values ('${versao}', '${base}') on conflict (version) do nothing" > /dev/null
  registos=$((registos + 1))
done
echo "registos escritos: $registos (a partir da 0076)"
