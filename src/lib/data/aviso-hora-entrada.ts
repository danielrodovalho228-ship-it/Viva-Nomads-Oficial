/*
  E1230, a cura da entrada (decisão do Gerente, 13/12/2026, 23:52 CST). O leitor do aviso: lê SÓ a hora de entrada do
  anúncio (properties.checkin_after) daquele imóvel, e só quando o aviso pode aparecer (o dono, contrato editável, sem
  hora no contrato, antes do bloqueio). Nunca grava, nunca copia a hora para o contrato, nunca a mostra como hora da
  estadia. A página da estadia não lê o anúncio: pede o aviso aqui.
*/
import { horaDeEntradaBloqueada } from "./janela-conferencia.ts";
import {
  HREF_INSTRUCOES_DO_CONTRATO,
  ROTULO_AVISO_HORA_ENTRADA,
  TEXTO_AVISO_HORA_ENTRADA,
  deveAvisarHoraDeEntrada,
} from "../estadia/aviso-hora-entrada.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- o cliente admin do Supabase, como em janela-conferencia.ts
type Admin = { from: (tabela: string) => any };

export interface AvisoHoraEntrada {
  texto: string;
  rotulo: string;
  href: string;
}

export async function avisoDaHoraDeEntrada(
  admin: Admin,
  p: {
    contratoId: string;
    propertyId: string;
    papel: "proprietario" | "inquilino";
    status: string;
    horaDoContrato: string | null;
    blocos: { inicio: string | null; fim: string | null }[];
    agora: Date;
  },
): Promise<AvisoHoraEntrada | null> {
  // A hora nova de teste ("00:00") só serve para perguntar se a hora ainda pode mudar: sem hora gravada, qualquer hora
  // é mudança, e o bloqueio depende só da âncora vigente (23:59 do dia da entrada).
  const entradaBloqueada = horaDeEntradaBloqueada({ blocos: p.blocos, horaAtual: null, horaNova: "00:00", agora: p.agora });
  const base = { papel: p.papel, status: p.status, horaDoContrato: p.horaDoContrato, entradaBloqueada };
  // Sem a hora do anúncio, a regra só pode dizer "não" pelos outros motivos: não se lê o anúncio à toa.
  if (!deveAvisarHoraDeEntrada({ ...base, horaDoAnuncio: "00:00" })) return null;
  const { data, error } = await admin.from("properties").select("checkin_after").eq("id", p.propertyId).maybeSingle();
  if (error || !data) return null;
  const horaDoAnuncio = (data as { checkin_after: string | null }).checkin_after ?? null;
  if (!deveAvisarHoraDeEntrada({ ...base, horaDoAnuncio })) return null;
  return { texto: TEXTO_AVISO_HORA_ENTRADA, rotulo: ROTULO_AVISO_HORA_ENTRADA, href: HREF_INSTRUCOES_DO_CONTRATO(p.contratoId) };
}
