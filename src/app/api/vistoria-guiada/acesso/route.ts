import { contaDoPilotoDaVistoria } from "@/lib/vistoria-guiada/ponte-app";
import type { RespostaDoAcesso } from "@/lib/vistoria-guiada/contrato-f2";
import { responder, sessao } from "@/lib/vistoria-guiada/servidor";

/**
 * E1387 F2, §5.1: a chave do piloto para a conta da sessão. Só a própria conta, quando está na lista; a lista inteira
 * nunca sai do servidor.
 */
export async function GET() {
  const s = await sessao();
  if (!("conta" in s)) return s;
  const conta = contaDoPilotoDaVistoria(process.env.VISTORIA_CONTAS_PILOTO, s.conta);
  const corpo: RespostaDoAcesso = conta ? { ligada: true, contas: [conta] } : { ligada: false, contas: [] };
  return responder(corpo);
}
