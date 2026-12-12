/*
  E1470 F3 — resolução e equipa dos chamados da estadia (PURO).
   - o proprietário marca "Resolvido" e a moradora confirma ou reabre em até 7 dias (CONFIRMACAO_MORADOR_H, a regra
     única da manutenção, passou de 48 h para 7 dias); sem resposta, vale a solução marcada;
   - quem abriu (a moradora: só quem mora abre chamado) pode encerrar o próprio chamado aberto, com motivo;
   - a equipa da Viva entra no chamado, a falar com os dois lados, quando pedida ou quando o prazo passa;
   - a Central vê o mesmo chamado (detalhe E1098): a conversa da ordem e a caixa da equipa.
*/
import { guardContactInfo } from "../messages/contact-guard.ts";
import { MSG_CONTATO_NO_CHAMADO } from "./regras.ts";
import type { Lado } from "./prazos.ts";

export const DIAS_PARA_CONFIRMAR = 7;
export const MOTIVO_MIN = 5;
export const MOTIVO_MAX = 500;
const FECHADO = new Set(["resolvido", "encerrado"]);

export const TEXTO_EQUIPE_NO_CHAMADO =
  "A equipe da Viva está neste chamado e fala com os dois lados.";
/** O aviso às duas partes quando a equipa escreve no chamado (começa depois de "Olá, <nome>, "). */
export const TEXTO_EQUIPE_ESCREVEU =
  "a equipe da Viva escreveu no seu chamado da estadia. Abra o chamado para ler e responder.";

/** Só quem abriu (a moradora) encerra, e só o chamado ainda aberto. */
export function podeEncerrar(o: { status: string }, papel: Lado): boolean {
  return papel === "inquilino" && !FECHADO.has(o.status);
}

export function validarMotivoEncerrar(
  m: unknown,
): { ok: true; motivo: string } | { ok: false; erro: string } {
  const motivo = typeof m === "string" ? m.trim() : "";
  if (motivo.length < MOTIVO_MIN)
    return { ok: false, erro: "Diga por que encerra o chamado." };
  if (motivo.length > MOTIVO_MAX)
    return { ok: false, erro: `O motivo passa de ${MOTIVO_MAX} caracteres.` };
  const g = guardContactInfo(motivo);
  if (g.masked || g.documento)
    return { ok: false, erro: MSG_CONTATO_NO_CHAMADO };
  return { ok: true, motivo };
}

export const textoDoEncerramento = (motivo: string) =>
  `Chamado encerrado por quem abriu. Motivo: ${motivo}`;

/** A equipa entra quando pedida (por qualquer lado) ou quando o prazo da primeira resposta passa. */
export function equipeNoChamado(i: {
  ajudaPedidaPor: readonly Lado[];
  prazoPassado: boolean;
  equipeEscreveu: boolean;
}): boolean {
  return i.ajudaPedidaPor.length > 0 || i.prazoPassado || i.equipeEscreveu;
}

export type AutorDaMensagem = "voce" | Lado | "equipe";

/** O lado de quem escreveu; quem não é parte do chamado só pode ser a equipe (o servidor só deixa ela). */
export function autorDaMensagem(
  senderId: string,
  p: { uid: string | null; ownerId: string; tenantId: string },
): AutorDaMensagem {
  if (p.uid && senderId === p.uid) return "voce";
  if (senderId === p.ownerId) return "proprietario";
  if (senderId === p.tenantId) return "inquilino";
  return "equipe";
}
