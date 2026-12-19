/*
  Menu, tela 5 (mockup menu-destinos-celular.html, aprovado pelo Daniel): Ferramentas do morador › Minhas verificações.
  PURO. O estado da identidade e dos contactos, com o que falta e onde se resolve.
   • A identidade vem da fonte única (estadoIdentidadeDe, em identidade/estado.ts); aqui só se traduz para a linha.
   • O telefone segue a regra única (telefoneConfirmado, em pedidos/confirmacao.ts) e a chave SMS_ATIVO: com a chave
     desligada, a confirmação por código não está aberta, e a linha não a promete.
   • A validade é a do laudo (CAF_VALIDADE_MESES), só com a identidade confirmada.
   • A tela do fluxo da verificação (/dashboard/verificacao) fica como está: é para onde a identidade vai quando há o
     que fazer.
  MU-8: "você" em todo o produto (o mockup diz "podes", "contigo").
*/
import type { EstadoIdentidade } from "../identidade/estado.ts";
import { CAF_VALIDADE_MESES } from "../caf/validade.ts";
import { ROTA_CONFIRMAR_CONTATO } from "../pedidos/confirmacao.ts";
import { TITULO_DOCUMENTOS_E_VERIFICACAO } from "../conta/documentos-e-verificacao.ts";
import { NOME_SELOS_DO_PERFIL } from "../../config/menu-por-papel.ts";

export const HREF_MINHAS_VERIFICACOES = "/dashboard/verificacoes";
// §34 (PR de textos, 17/12): "Minhas verificações" passa a "Selos do perfil", lido da fonte única (menu-por-papel.ts).
export const TITULO_MINHAS_VERIFICACOES = NOME_SELOS_DO_PERFIL;
/** §34: a frase de topo da tela. */
export const SUBTITULO_MINHAS_VERIFICACOES = "Os selos que aparecem no seu perfil para quem vai alugar com você, e como conseguir cada um.";
export const HREF_VER_CONTA = "/dashboard/conta";
export const ROTULO_VER_CONTA = "Ver a minha conta";
/**
 * E1492 (decisão do Daniel, 14/12): esta tela é o ESTADO das verificações da pessoa; os DOCUMENTOS da conta e das casas
 * são da tela 12 (Conta › Documentos e verificação). Esta tela não lista documento nenhum e diz onde eles moram.
 */
export const HREF_DOCUMENTOS_DA_CONTA = "/dashboard/conta/documentos-e-verificacao";
// O nome do destino vem da fonte dele (TITULO_DOCUMENTOS_E_VERIFICACAO), nunca escrito à mão (nota do Gerente, 15/12).
export const NOTA_DOCUMENTOS = `Os documentos da conta e das suas casas ficam em Conta › ${TITULO_DOCUMENTOS_E_VERIFICACAO}.`;
/** Prova ao vivo do Gerente (15/12, item 2): quem não tem casa lê só a parte dela, sem "das suas casas". */
export const NOTA_DOCUMENTOS_MORADOR = `Os documentos da sua conta ficam em Conta › ${TITULO_DOCUMENTOS_E_VERIFICACAO}.`;
export const notaDocumentos = (dono: boolean): string => (dono ? NOTA_DOCUMENTOS : NOTA_DOCUMENTOS_MORADOR);
/** Onde o e-mail se vê e se troca (Conta › Dados). */
export const HREF_DADOS_DA_CONTA = "/dashboard/conta/dados";

export type TomVerif = "ok" | "atencao" | "neutro";

export interface LinhaVerif {
  titulo: string;
  detalhe: string;
  estado: string;
  tom: TomVerif;
  /** Onde se resolve; null quando não há nada a fazer. */
  href: string | null;
}

export function linhaDaIdentidadeVerif(e: EstadoIdentidade | null): LinhaVerif {
  const titulo = "Identidade";
  if (!e || e.estado === "indisponivel") return { titulo, detalhe: "tente de novo em instantes", estado: "Não foi possível ler agora", tom: "neutro", href: null };
  switch (e.estado) {
    case "confirmada":
      return { titulo, detalhe: "confirmada com documento e selfie", estado: "Confirmada", tom: "ok", href: null };
    case "vencida":
      return { titulo, detalhe: "a validade terminou; confirme de novo com documento e selfie", estado: "Vencida", tom: "atencao", href: e.acao?.href ?? null };
    case "conferida_equipe":
      return { titulo, detalhe: "pela equipe da Viva", estado: "Conferida", tom: "ok", href: null };
    case "simulavel":
      return { titulo, detalhe: "conta de teste: a verificação é simulada", estado: "Por confirmar", tom: "neutro", href: e.acao?.href ?? null };
    default:
      // em_breve: a confirmação com documento e selfie ainda não está aberta para contas reais (comoEmBreve).
      return { titulo, detalhe: "ainda sem a confirmação com documento e selfie; nada fica travado por isso", estado: "Por confirmar", tom: "neutro", href: null };
  }
}

export function linhaDoTelefone(confirmado: boolean, smsLigada: boolean): LinhaVerif {
  const titulo = "Telefone";
  if (confirmado) return { titulo, detalhe: "confirmado por código", estado: "Confirmado", tom: "ok", href: null };
  if (smsLigada) return { titulo, detalhe: "confirme com o código por SMS", estado: "Falta confirmar", tom: "atencao", href: ROTA_CONFIRMAR_CONTATO };
  return { titulo, detalhe: "a confirmação por SMS ainda não está aberta; nada fica travado por isso", estado: "Por confirmar", tom: "neutro", href: null };
}

export function linhaDoEmail(confirmado: boolean): LinhaVerif {
  const titulo = "E-mail";
  if (confirmado) return { titulo, detalhe: "confirmado pelo link", estado: "Confirmado", tom: "ok", href: null };
  return { titulo, detalhe: "abra o link que enviamos ao seu e-mail", estado: "Falta confirmar", tom: "atencao", href: HREF_DADOS_DA_CONTA };
}

/**
 * "11/2027". Uma data sem hora é a própria data (sem fuso: lida como instante, seria a meia-noite UTC e podia cair no
 * mês anterior em São Paulo); um instante segue o fuso de Brasília.
 */
export function mesAnoDaValidade(iso: string | null | undefined): string {
  const s = String(iso ?? "").trim();
  const soData = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (soData) {
    const [, a, m, dia] = soData;
    const d = new Date(Date.UTC(Number(a), Number(m) - 1, Number(dia)));
    return d.getUTCMonth() === Number(m) - 1 ? `${m}/${a}` : "";
  }
  const d = new Date(s);
  if (!s || !Number.isFinite(d.getTime())) return "";
  return d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", month: "2-digit", year: "numeric" });
}

export interface ValidadeVerif {
  titulo: string;
  detalhe: string;
  valor: string;
}

export function validadeDaIdentidade(e: EstadoIdentidade | null): ValidadeVerif | null {
  if (e?.estado !== "confirmada") return null;
  const ate = mesAnoDaValidade(e.validoAte);
  return ate ? { titulo: "Validade da identidade", detalhe: `vale por ${CAF_VALIDADE_MESES} meses`, valor: `até ${ate}` } : null;
}

/**
 * "Para que serve": só o que é verdade hoje — o selo e o que o pedido de moradia pede (faltaConfirmar, com a chave).
 * Item 54 (c): sem "a identidade confirmada aparece no seu perfil": o selo da identidade não sai em lado nenhum (só
 * depois do CNPJ, selos-explicados.ts).
 */
export function paraQueServe(smsLigada: boolean): string {
  const contato = smsLigada ? "com o e-mail e o telefone confirmados" : "com o e-mail confirmado";
  return `O selo que viaja com você mostra só o que está confirmado. O seu pedido de moradia só chega aos proprietários ${contato}.`;
}

/**
 * Item 54 (c), ronda de prova das 03h do Gerente (19/12): a tela Selos do perfil dizia "Identidade — Confirmada" sem selo
 * de identidade no espelho nem na página pública. A linha fica atrás da mesma chave §34 da tela Documentos
 * (IDENTIDADE_FORNECEDOR_CONTRATADO, lib/flags.ts). Nada se apaga: a linha continua calculada e volta com a chave.
 */
export function identidadeNosSelos(linha: LinhaVerif, fornecedorContratado: boolean): LinhaVerif | null {
  return fornecedorContratado ? linha : null;
}
