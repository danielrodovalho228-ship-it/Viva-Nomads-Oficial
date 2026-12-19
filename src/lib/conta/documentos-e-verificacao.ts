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
import { GRUPOS_DO_MENU, NOME_SELOS_DO_PERFIL } from "../../config/menu-por-papel.ts";
import { itemDaSecao } from "./secoes.ts";

// Cura da casca da Conta (SEQ): o nome e o endereço vêm de secoes.ts, a fonte única (o título da tela e o item do menu).
export const HREF_DOCUMENTOS_E_VERIFICACAO = itemDaSecao("documentos-e-verificacao").href;
export const TITULO_DOCUMENTOS_E_VERIFICACAO = itemDaSecao("documentos-e-verificacao").rotulo;
// §34 (PR de textos, 17/12): a frase de topo da tela Documentos.
export const SUBTITULO_DOCUMENTOS_E_VERIFICACAO = "Envie e acompanhe os seus documentos e os do imóvel. O que a Viva confere vira selo no seu perfil.";
export const ROTULO_ENVIAR_QUE_FALTA = "Enviar o documento que falta";
/**
 * E1492 (decisão do Gerente, 14/12): a frase de volta para a tela 5, espelho da NOTA_DOCUMENTOS de lá. Aqui ficam os
 * documentos da conta e das casas; o estado das verificações da pessoa (o telefone e o e-mail incluídos) é da tela 5.
 */
// E1492, revisto com o E1487 (a v3.1 do menu): a folha "Minhas verificações" mora na Minha moradia; o nome do grupo
// vem da lista única.
export const NOTA_VERIFICACOES = `O telefone, o e-mail e o estado de todas as suas verificações ficam em ${GRUPOS_DO_MENU.moradia} › ${NOME_SELOS_DO_PERFIL}.`;
export const MSG_CASAS_FALHA = "Não foi possível ler os documentos das suas casas agora. Recarregue a página para tentar de novo.";

export type TomLinha = "ok" | "atencao" | "neutro";

export interface LinhaDocumentoConta {
  titulo: string;
  detalhe: string;
  estado: string;
  tom: TomLinha;
  /** Onde se resolve (enviar, enviar de novo, confirmar); null quando não há nada a fazer. */
  href: string | null;
  /** Linha do documento de uma casa (o botão "Enviar o documento que falta" é o caminho dela; TD-5). */
  casa: boolean;
}

/*
  TD-4 (Pista 4, #4768): o nome da linha é o do mockup, "Documento da casa do Tibery". Quando o título começa pelo tipo do
  imóvel, o tipo vai em minúscula com o artigo dele; outro nome vai com "de" ("Documento de Refúgio Verde").
*/
const TIPOS_FEMININOS = new Set(["casa", "kitnet", "kitinete", "chácara", "cobertura", "suíte", "república", "edícula"]);
const TIPOS_MASCULINOS = new Set(["apartamento", "apto", "studio", "estúdio", "quarto", "loft", "sobrado", "flat", "imóvel"]);
export function tituloDoDocumentoDaCasa(t: string | null | undefined): string {
  const nome = (t ?? "").trim().replace(/\s+/g, " ");
  if (!nome) return "Documento do seu imóvel";
  const primeira = nome.split(" ")[0];
  const tipo = primeira.toLocaleLowerCase("pt-BR");
  const resto = nome.slice(primeira.length);
  if (TIPOS_FEMININOS.has(tipo)) return `Documento da ${tipo}${resto}`;
  if (TIPOS_MASCULINOS.has(tipo)) return `Documento do ${tipo}${resto}`;
  return `Documento de ${nome}`;
}

/** O passo do cadastro onde o documento do imóvel mora (o mesmo link da lista da prontidão). */
export const hrefDoDocumentoDaCasa = (id: string) => `/dashboard/imoveis/novo?draft=${encodeURIComponent(id)}&etapa=${ETAPA.revisao}`;

export function linhaDoDocumentoDaCasa(casa: { id: string; titulo: string | null }, status: StatusDocumento | undefined): LinhaDocumentoConta {
  const titulo = tituloDoDocumentoDaCasa(casa.titulo);
  switch (status) {
    case "approved":
      return { titulo, detalhe: "recebido e conferido", estado: "Em dia", tom: "ok", href: null, casa: true };
    case "pending":
      return { titulo, detalhe: "a equipe está conferindo; avisamos por e-mail quando terminar", estado: "Em análise", tom: "neutro", href: null, casa: true };
    case "rejected":
      return { titulo, detalhe: "reprovado: o cadastro pede um documento novo", estado: "Envie de novo", tom: "atencao", href: hrefDoDocumentoDaCasa(casa.id), casa: true };
    default:
      // Sem linha nenhuma é o "ainda não enviado" da regra única (none), nunca "Em dia".
      return { titulo, detalhe: "o cadastro pede este documento para publicar", estado: "Falta enviar", tom: "atencao", href: hrefDoDocumentoDaCasa(casa.id), casa: true };
  }
}

export function linhaDaIdentidade(e: EstadoIdentidade | null): LinhaDocumentoConta {
  const titulo = "Identidade";
  if (!e || e.estado === "indisponivel") return { titulo, detalhe: "tente de novo em instantes", estado: "Não foi possível ler agora", tom: "neutro", href: null, casa: false };
  switch (e.estado) {
    case "confirmada": {
      const ate = dataIdentidade(e.validoAte);
      return { titulo, detalhe: `documento e selfie conferidos${ate ? ` · válida até ${ate}` : ""}`, estado: "Confirmada", tom: "ok", href: null, casa: false };
    }
    case "vencida":
      return { titulo, detalhe: e.texto, estado: "Vencida", tom: "atencao", href: e.acao?.href ?? null, casa: false };
    case "conferida_equipe":
      return { titulo, detalhe: "pela equipe da Viva", estado: "Conferida", tom: "ok", href: null, casa: false };
    case "simulavel":
      return { titulo, detalhe: "conta de teste: a verificação é simulada", estado: "Por confirmar", tom: "neutro", href: e.acao?.href ?? null, casa: false };
    default:
      // em_breve: a confirmação com documento e selfie ainda não está aberta para contas reais (comoEmBreve: não trava nada).
      return { titulo, detalhe: "ainda sem a confirmação com documento e selfie; nada fica travado por isso", estado: "Por confirmar", tom: "neutro", href: e.acao?.href ?? null, casa: false };
  }
}

/**
 * §34 (PR de textos, 17/12): a linha da identidade fica escondida atrás da chave IDENTIDADE_FORNECEDOR_CONTRATADO
 * (lib/flags.ts) até haver fornecedor contratado. Nada se apaga: a linha continua calculada e volta com a chave ligada.
 */
export function identidadeNaLista(linha: LinhaDocumentoConta, fornecedorContratado: boolean): LinhaDocumentoConta | null {
  return fornecedorContratado ? linha : null;
}

/** O primeiro documento de casa por enviar (falta ou reprovado), na ordem da lista; nada a enviar → null. */
export function documentoQueFalta(linhas: readonly LinhaDocumentoConta[]): string | null {
  return linhas.find((l) => l.casa && l.href)?.href ?? null;
}

/**
 * "Por que pedimos": a casa só para quem tem casa. Item 54 (c): sem "a identidade confirmada aparece como selo": o selo
 * da identidade não sai em lado nenhum (só depois do CNPJ, selos-explicados.ts), e a linha está atrás da chave §34.
 */
export function porQuePedimos(temCasa: boolean): string {
  const base = "Os documentos nunca aparecem no seu perfil: só aparece o selo do que a Viva conferiu.";
  return temCasa ? `${base} O documento de cada casa prova que você pode anunciá-la: sem ele aprovado, a casa não é publicada.` : base;
}
