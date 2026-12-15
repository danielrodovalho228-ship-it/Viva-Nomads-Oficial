/*
  Peça (b) do item da matrícula (Gerente, 15/12): as portas do servidor no assistente de cadastro (imoveis/novo), a
  mesma classe do editor (portasDoServidor, #4793) — a superfície conta a porta antes do "Publicar anúncio".
  Diferente do editor, aqui a matrícula pode ser enviada na própria tela (Passo 1 e Revisão): o envio conta na hora
  (enviadaNaTela), sem esperar que a gravação automática a ligue ao rascunho. O resto (foto repetida, caução em atraso)
  vem do servidor (portasDoMeuRascunho), lido ao chegar à Revisão.
   - Chave MATRICULA_OBRIGATORIA desligada: nada de matrícula (nada muda em produção).
   - Chave ligada: a matrícula é porta desde o primeiro passo, mesmo antes de o rascunho existir.
   - Anúncio já publicado (edição pelo assistente): nenhuma porta nova — o servidor só as aplica a quem vai publicar.
  PURO.
*/
import type { PortasDoServidor } from "./portas-do-servidor.ts";

export interface EntradaPortasDoAssistente {
  /** O que portasDoMeuRascunho devolveu; null = ainda não lido (sem rascunho) ou a leitura falhou. */
  servidor: PortasDoServidor | null;
  /** A chave MATRICULA_OBRIGATORIA (flags.ts), lida no cliente. */
  chaveMatricula: boolean;
  /** A matrícula foi enviada e conferida nesta visita ao assistente. */
  enviadaNaTela: boolean;
  publicado: boolean;
}

export function portasDoAssistente(e: EntradaPortasDoAssistente): PortasDoServidor {
  if (e.publicado) return {};
  const p: PortasDoServidor = {};
  if (e.servidor?.fotoRepetidaAberta !== undefined) p.fotoRepetidaAberta = e.servidor.fotoRepetidaAberta;
  if (e.servidor?.caucaoDevolucaoPendente !== undefined) p.caucaoDevolucaoPendente = e.servidor.caucaoDevolucaoPendente;
  if (e.chaveMatricula) {
    p.matriculaObrigatoria = true;
    p.matriculaEnviada = e.enviadaNaTela || e.servidor?.matriculaEnviada === true;
  }
  return p;
}
