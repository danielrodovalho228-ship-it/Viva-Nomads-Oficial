#!/usr/bin/env bash
# Dublê do rclone para o teste da retenção (e2412-retencao.test.ts). Não entra no app nem na Action.
# Lê as listas de $FALSO/<pasta>.txt, regista cada chamada em $FALSO/chamadas.txt e falha (código 1) no comando
# $FALHAR (ex.: "purge" ou "copyto"), escrevendo no --log-file uma linha como a que o Drive devolve.
set -u
log=/dev/null
args=()
while [ $# -gt 0 ]; do
  case "$1" in
    --config | --log-level | --stats) shift 2 ;;
    --log-file) log="$2"; shift 2 ;;
    *) args+=("$1"); shift ;;
  esac
done
cmd="${args[0]}"
printf '%s\n' "${args[*]}" >>"$FALSO/chamadas.txt"
if [ "$cmd" = "${FALHAR:-}" ]; then
  if [ -n "${LINHA_ERRO:-}" ]; then printf '%s\n' "$LINHA_ERRO" >>"$log"; fi
  exit 1
fi
if [ "$cmd" = lsf ]; then
  alvo="${args[*]: -1}"
  case "$alvo" in
    */banco/diario/) cat "$FALSO/diario.txt" ;;
    */banco/semanal/) cat "$FALSO/semanal.txt" ;;
    */banco/mensal/) cat "$FALSO/mensal.txt" ;;
    */manifestos/) cat "$FALSO/manifestos.txt" ;;
    */storage/removidos/) cat "$FALSO/removidos.txt" ;;
  esac
fi
exit 0
