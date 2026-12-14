/*
  E1425, fatia 3 — as pendências do dono no Painel do proprietário (o Início do dono). PURO.
  Três grupos, cada linha a abrir o sítio certo:
   • Documentos à espera de aprovação ← qualification_checklists dos imóveis do dono, pela regra única do documento
     vigente (lib/documento/vigente): sem aprovado, o envio mais recente pendente; com aprovado, um envio NOVO pendente
     (o aprovado continua valendo). Abre o editor do imóvel (a prontidão mostra o documento).
   • Mensagens por responder ← as conversas ATIVAS do Início (listConversations, sem as adiadas): papel "proprietario"
     e a última mensagem é da outra parte. Abre a conversa. Conversas não lidas (null) → só este grupo fica sem leitura.
   • Anúncios pausados ← properties.status = 'paused', com o motivo da pausa (64-B, textoDaPausa). Abre Meus imóveis,
     onde moram o motivo, o caminho e (pausa do dono) o "Reativar".
  Nenhum valor em dinheiro e nada de "recebido": isto é só o que espera pelo dono.
  Roda: node --test src/lib/painel/e1425-pendencias-dono.test.ts
*/
import { estadoDocumentos, TEXTO_NOVO_EM_ANALISE } from "../documento/vigente.ts";
import { textoDaPausa } from "../anuncio/pausa.ts";

export const GRUPOS_PENDENCIAS = [
  { id: "documentos", titulo: "Documentos do imóvel por aprovar", vazio: "Nenhum documento do imóvel por aprovar." },
  { id: "mensagens", titulo: "Mensagens por responder", vazio: "Nenhuma mensagem por responder." },
  { id: "pausados", titulo: "Anúncios pausados", vazio: "Nenhum anúncio pausado." },
] as const;
export type GrupoPendencias = (typeof GRUPOS_PENDENCIAS)[number]["id"];

export const DOCUMENTO_EM_ANALISE = "A Viva está conferindo o documento. Até ser aprovado, o anúncio não vai ao ar e o imóvel não recebe avisos de pedidos.";

export interface ImovelPendencias {
  id: string;
  titulo: string;
  status: string | null;
  pausaMotivo: string | null;
}

/** Uma linha de qualification_checklists do dono, já da mais recente para a mais antiga. */
export interface DocumentoPendencias {
  propertyId: string | null;
  status: string | null;
}

export interface EntradaPendencias {
  imoveis: ImovelPendencias[];
  documentos: DocumentoPendencias[];
}

/** O pedaço da Conversation (lib/data/messages) que a regra usa. */
export interface ConversaPendencias {
  id: string;
  name: string;
  property: string;
  papel?: string;
  messages: readonly { from: "me" | "them" }[];
}

export interface LinhaPendencia {
  id: string;
  rotulo: string;
  imovel: string;
  detalhe: string;
  href: string;
}

export type PendenciasDoDono =
  | { estado: "sem_leitura" }
  | {
      estado: "pronto";
      grupos: {
        documentos: LinhaPendencia[];
        /** null = as conversas não foram lidas (nunca "nenhuma"). */
        mensagens: LinhaPendencia[] | null;
        pausados: LinhaPendencia[];
      };
    };

const nome = (t: string | null | undefined, padrao: string) => (t && t.trim() ? t : padrao);

function documentosAEspera(e: EntradaPendencias): LinhaPendencia[] {
  const out: LinhaPendencia[] = [];
  for (const i of e.imoveis) {
    const d = estadoDocumentos(e.documentos.filter((x) => x.propertyId === i.id).map((x) => ({ document_status: x.status })));
    const detalhe = d.status === "pending" ? DOCUMENTO_EM_ANALISE : d.emAnalise ? TEXTO_NOVO_EM_ANALISE : null;
    if (detalhe) out.push({ id: `documento-${i.id}`, rotulo: "Documento do imóvel em análise", imovel: nome(i.titulo, "Imóvel"), detalhe, href: `/dashboard/imoveis/${i.id}/editar` });
  }
  return out;
}

function mensagensPorResponder(conversas: readonly ConversaPendencias[]): LinhaPendencia[] {
  return conversas
    .filter((c) => c.papel === "proprietario" && c.messages.at(-1)?.from === "them")
    .map((c) => ({
      id: `mensagem-${c.id}`,
      rotulo: "Mensagem por responder",
      imovel: nome(c.property, "Imóvel"),
      detalhe: nome(c.name, "Conversa"),
      href: `/dashboard/mensagens?conversa=${encodeURIComponent(c.id)}`,
    }));
}

function anunciosPausados(e: EntradaPendencias): LinhaPendencia[] {
  return e.imoveis
    .filter((i) => i.status === "paused")
    .map((i) => ({ id: `pausado-${i.id}`, rotulo: "Anúncio pausado", imovel: nome(i.titulo, "Imóvel"), detalhe: textoDaPausa(i.pausaMotivo).motivo, href: "/dashboard/imoveis" }));
}

export function pendenciasDoDono(e: EntradaPendencias, conversas: readonly ConversaPendencias[] | null): PendenciasDoDono {
  return {
    estado: "pronto",
    grupos: {
      documentos: documentosAEspera(e),
      mensagens: conversas ? mensagensPorResponder(conversas) : null,
      pausados: anunciosPausados(e),
    },
  };
}
