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
copiados=0 apagados=0 purgados=0 falhas=0 copia_falhou=0

# E2412: o motivo curto de uma recusa do Drive, lido do log PRIVADO só na parte que a ação escreveu: o código HTTP e a
# palavra do motivo ("403 insufficientFilePermissions"). Nunca o resto da linha (tem o caminho cifrado e a mensagem).
motivo_api() {
  local m
  m="$(tail -c +"$(($1 + 1))" "$RLOG" 2>/dev/null | sed -nE 's/.*Error ([0-9]{3}): .*, ([A-Za-z]+)[[:space:]]*$/\1 \2/p' | tail -n 1)"
  if [ -n "$m" ]; then printf '; Drive: %s' "$m"; else printf '; sem motivo da API no log'; fi
}

# E2412: corre uma ação do plano. Se falhar, diz no log QUAL (texto fixo + data, nada de nome de usuário), o código
# do rclone e o motivo da API, e devolve 1 — sem derrubar a etapa: as outras ações correm e a falha conta no fim.
# Antes, o `set -e` saía na primeira ação com erro e o log da Action só tinha "exit code 1".
executar() {
  local rotulo="$1" antes codigo=0
  shift
  antes="$(stat -c %s "$RLOG" 2>/dev/null || echo 0)"
  rc "$@" || codigo=$?
  [ "$codigo" = 0 ] && return 0
  echo "::error::Retenção: $rotulo falhou (rclone saiu com o código $codigo$(motivo_api "$antes"))."
  falhas=$((falhas + 1))
  return 1
}

# 1.º as cópias para semanal/mensal; 2.º as remoções. Decisão do Gerente (#4579): se UMA cópia falhou, NADA se apaga
# nesta noite — nem cópias do banco, nem manifestos, nem pastas de removidos (a que devia ter sido copiada pode ser a
# única, e o manifesto é a impressão digital dela).
while read -r acao a b c; do
  [ "$acao" = copiar ] || continue
  if executar "copiar ${b:0:10} para $c" copyto "$DESTINO/banco/$a/$b" "$DESTINO/banco/$c/$b"; then
    copiados=$((copiados + 1))
  else
    copia_falhou=1
  fi
done <"$TRAB/plano.txt"
if [ "$copia_falhou" = 0 ]; then
  while read -r acao a b c; do
    case "$acao" in
      apagar)
        if executar "apagar ${b:0:10} de $a" deletefile "$DESTINO/banco/$a/$b"; then apagados=$((apagados + 1)); fi
        ;;
      purgar-removidos)
        if executar "purgar-removidos $a" purge "$DESTINO/storage/removidos/$a/"; then purgados=$((purgados + 1)); fi
        ;;
      apagar-manifesto)
        if executar "apagar-manifesto ${a:0:10}" deletefile "$DESTINO/manifestos/$a"; then apagados=$((apagados + 1)); fi
        ;;
    esac
  done <"$TRAB/plano.txt"
else
  echo "  nada se apagou nesta noite: uma cópia para semanal/mensal falhou."
fi
if [ "$falhas" = 0 ]; then
  echo "  retenção: $copiados cópia(s) para semanal/mensal, $apagados arquivo(s) podado(s), $purgados pasta(s) de removidos podada(s)"
else
  echo "  retenção: $copiados cópia(s) para semanal/mensal, $apagados arquivo(s) podado(s), $purgados pasta(s) de removidos podada(s), $falhas ação(ões) com falha"
  # A cópia de hoje já está no Drive; a etapa continua a falhar para o alarme não se calar, agora com o motivo acima.
  echo "::error::Retenção incompleta: $falhas ação(ões) falharam (acima)."
  exit 1
fi
