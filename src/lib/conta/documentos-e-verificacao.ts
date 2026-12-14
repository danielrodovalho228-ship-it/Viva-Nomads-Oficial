/*
  Menu, tela 12 (mockup menu-destinos-celular.html, ramo mockups, aprovado pelo Daniel): Conta › Documentos e
  verificação. PURO. A identidade e os documentos da conta, com o estado de cada um.
   • A identidade vem da fonte única (estadoIdentidadeDe, em estado.ts); aqui só se traduz para a linha da tela.
   • O documento de cada casa é o "Documento do imóvel aprovado" da prontidão (obrigatório para publicar), pelo estado da
     regra única statusPorImovel (documento/vigente.ts): none, pending, approved, rejected.
   • A matrícula atualizada NÃO entra: é opcional enquanto a chave MATRICULA_OBRIGATORIA estiver desligada (E633), e o
     mockup diz "o cadastro pede este documento", o que só é verdade para o documento do imóvel.
   • O que se envia leva ao passo onde o documento mora (Passo 10, Revise e publique), o mesmo link da prontidão.
*/
import type { StatusDocumento } from "../documento/vigente.ts";
import { dataIdentidade, type EstadoIdentidade } from "../identidade/estado.ts";
import { ETAPA } from "../anuncio/etapas-ids.ts";

export const HREF_DOCUMENTOS_E_VERIFICACAO = "/dashboard/conta/documentos-e-verificacao";
export const TITULO_DOCUMENTOS_E_VERIFICACAO = "Documentos e verificação";
export const SUBTITULO_DOCUMENTOS_E_VERIFICACAO = "A identidade e os documentos da conta, com o estado de cada um.";
export const ROTULO_ENVIAR_QUE_FALTA = "Enviar o documento que falta";
export const MSG_CASAS_FALHA = "Não foi possível ler os documentos das suas casas agora. Recarregue a página para tentar de novo.";

export type TomLinha = "ok" | "atencao" | "neutro";

export interface LinhaDocumentoConta {
  titulo: string;
  detalhe: string;
  estado: string;
  tom: TomLinha;
  /** Onde se resolve (enviar, enviar de novo, confirmar); null quando não há nada a fazer. */
  href: string | null;
}

const nomeDaCasa = (t: string | null | undefined) => (t ?? "").trim() || "seu imóvel";

/** O passo do cadastro onde o documento do imóvel mora (o mesmo link da lista da prontidão). */
export const hrefDoDocumentoDaCasa = (id: string) => `/dashboard/imoveis/novo?draft=${encodeURIComponent(id)}&etapa=${ETAPA.revisao}`;

export function linhaDoDocumentoDaCasa(casa: { id: string; titulo: string | null }, status: StatusDocumento | undefined): LinhaDocumentoConta {
  const titulo = `Documento: ${nomeDaCasa(casa.titulo)}`;
  switch (status) {
    case "approved":
      return { titulo, detalhe: "recebido e conferido", estado: "Em dia", tom: "ok", href: null };
    case "pending":
      return { titulo, detalhe: "a equipe está conferindo; avisamos por e-mail quando terminar", estado: "Em análise", tom: "neutro", href: null };
    case "rejected":
      return { titulo, detalhe: "reprovado: o cadastro pede um documento novo", estado: "Envie de novo", tom: "atencao", href: hrefDoDocumentoDaCasa(casa.id) };
    default:
      // Sem linha nenhuma é o "ainda não enviado" da regra única (none), nunca "Em dia".
      return { titulo, detalhe: "o cadastro pede este documento para publicar", estado: "Falta enviar", tom: "atencao", href: hrefDoDocumentoDaCasa(casa.id) };
  }
}

export function linhaDaIdentidade(e: EstadoIdentidade | null): LinhaDocumentoConta {
  const titulo = "Identidade";
  if (!e || e.estado === "indisponivel") return { titulo, detalhe: "tente de novo em instantes", estado: "Não foi possível ler agora", tom: "neutro", href: null };
  switch (e.estado) {
    case "confirmada": {
      const ate = dataIdentidade(e.validoAte);
      return { titulo, detalhe: `documento e selfie conferidos${ate ? ` · válida até ${ate}` : ""}`, estado: "Confirmada", tom: "ok", href: null };
    }
    case "vencida":
      return { titulo, detalhe: e.texto, estado: "Vencida", tom: "atencao", href: e.acao?.href ?? null };
    case "conferida_equipe":
      return { titulo, detalhe: "pela equipe da Viva", estado: "Conferida", tom: "ok", href: null };
    case "simulavel":
      return { titulo, detalhe: "conta de teste: a verificação é simulada", estado: "Por confirmar", tom: "neutro", href: e.acao?.href ?? null };
    default:
      // em_breve: a confirmação com documento e selfie ainda não está aberta para contas reais (comoEmBreve: não trava nada).
      return { titulo, detalhe: "ainda sem a confirmação com documento e selfie; nada fica travado por isso", estado: "Por confirmar", tom: "neutro", href: e.acao?.href ?? null };
  }
}

/** O primeiro documento de casa por enviar (falta ou reprovado), na ordem da lista; nada a enviar → null. */
export function documentoQueFalta(linhas: readonly LinhaDocumentoConta[]): string | null {
  return linhas.find((l) => l.titulo.startsWith("Documento:") && l.href)?.href ?? null;
}

/** "Por que pedimos": a casa só para quem tem casa. */
export function porQuePedimos(temCasa: boolean): string {
  const identidade = "A identidade confirmada aparece como selo no seu perfil.";
  return temCasa ? `${identidade} O documento de cada casa prova que você pode anunciá-la: sem ele aprovado, a casa não é publicada.` : identidade;
}
