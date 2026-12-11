#!/usr/bin/env bash
# Resiliência 2 — a etapa de RETENÇÃO da cópia noturna (antes dentro de copia.sh): lista as pastas do Drive, monta o
# plano (retencao.ts → src/lib/backup/retencao.ts) e executa-o com o rclone. Chamada por copia.sh depois do manifesto.
#   bash scripts/backup/retencao.sh <HOJE AAAA-MM-DD> <DUMP AAAA-MM-DD_HHMM.dump>
# Nada aqui imprime dado, nome de arquivo de usuário, URL ou segredo: só etapas e números.
source "$(dirname "${BASH_SOURCE[0]}")/comum.sh"
HOJE="${1:?uso: retencao.sh <HOJE> <DUMP>}"
DUMP="${2:?uso: retencao.sh <HOJE> <DUMP>}"
listar() { rc lsf "$@" 2>/dev/null || true; }
listar --files-only "$DESTINO/banco/diario/" >"$TRAB/lista_diario.txt"
listar --files-only "$DESTINO/banco/semanal/" >"$TRAB/lista_semanal.txt"
listar --files-only "$DESTINO/banco/mensal/" >"$TRAB/lista_mensal.txt"
listar --files-only "$DESTINO/manifestos/" >"$TRAB/lista_manifestos.txt"
listar --dirs-only "$DESTINO/storage/removidos/" >"$TRAB/lista_removidos.txt"
grep -qx "$DUMP" "$TRAB/lista_diario.txt" || {
  echo "::error::O dump de hoje não aparece na pasta diária depois do envio."
  exit 1
}
node "$RAIZ/scripts/backup/retencao.ts" "$HOJE" "$TRAB" >"$TRAB/plano.txt"
copiados=0 apagados=0 purgados=0
while read -r acao a b c; do
  case "$acao" in
    copiar)
      rc copyto "$DESTINO/banco/$a/$b" "$DESTINO/banco/$c/$b"
      copiados=$((copiados + 1))
      ;;
    apagar)
      rc deletefile "$DESTINO/banco/$a/$b"
      apagados=$((apagados + 1))
      ;;
    purgar-removidos)
      rc purge "$DESTINO/storage/removidos/$a/"
      purgados=$((purgados + 1))
      ;;
    apagar-manifesto)
      rc deletefile "$DESTINO/manifestos/$a"
      apagados=$((apagados + 1))
      ;;
  esac
done <"$TRAB/plano.txt"
echo "  retenção: $copiados cópia(s) para semanal/mensal, $apagados arquivo(s) podado(s), $purgados pasta(s) de removidos podada(s)"
