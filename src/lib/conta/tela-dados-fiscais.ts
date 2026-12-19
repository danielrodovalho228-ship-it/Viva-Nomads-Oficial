import { LINK_DOCUMENTO, documentoNaTela, type PerfilDocumento } from "../documento-pessoa.ts";
import { itemDaSecao } from "./secoes.ts";

/*
  Menu, tela 13 (mockup menu-destinos-celular.html, aprovado pelo Daniel): Conta › Dados fiscais. PURO (node --test).
  O que sai no recibo de locação de cada pagamento, lido do que a Conta › Meus dados já guarda (profiles: person_type,
  cpf, cnpj, company_name). A tela só LÊ: a edição continua no formulário do documento (LINK_DOCUMENTO), a fonte única
  do contrato, da cobrança e do fiscal. Não há endereço fiscal da pessoa guardado: o recibo leva o endereço do imóvel
  alugado (enderecoDoDocumento, lib/fiscal/documento.ts), e é isso que a linha diz.
*/

// Cura da casca da Conta (SEQ): o nome e o endereço vêm de secoes.ts, a fonte única (o título da tela e o item do menu).
export const HREF_DADOS_FISCAIS = itemDaSecao("dados-fiscais").href;
export const TITULO_DADOS_FISCAIS = itemDaSecao("dados-fiscais").rotulo;
export const HREF_EDITAR_DADOS_FISCAIS = LINK_DOCUMENTO;
/** CC-4b: a referência ao destino diz o nome dele em secoes.ts ("Dados"), o mesmo do título da tela. */
export const ROTULO_EDITAR_DADOS_FISCAIS = `Editar em ${itemDaSecao("dados").rotulo}`;
export const LEGENDA_DADOS_FISCAIS = "Os dados que saem no recibo de locação de cada pagamento.";
export const MSG_DADOS_FISCAIS_FALHA = "Não foi possível ler os seus dados agora. Recarregue a página para tentar de novo.";

/** O cartão "O recibo de aluguel": o que emitir.ts e nota-locacao.ts fazem hoje, sem prometer mais. */
export const TEXTO_DO_RECIBO =
  "A cada pagamento confirmado, a Viva gera o recibo de locação com estes dados e envia por e-mail aos dois lados. A Viva não emite a nota fiscal da locação: emite só o documento da própria taxa.";

export type TomDadoFiscal = "ok" | "atencao" | "neutro";

export interface LinhaDadoFiscal {
  id: "tipo" | "documento" | "razao" | "endereco";
  rotulo: string;
  apoio: string;
  /** null = a linha não tem valor à direita (o endereço, que é o do imóvel de cada recibo). */
  valor: string | null;
  tom: TomDadoFiscal;
  /** Só quando falta o dado: o caminho para preencher. */
  href: string | null;
}

const POR_INFORMAR = "Por informar";

/**
 * CD-7 (classe C, ordem do Gerente): a apoio do Tipo depende do papel. O dono recebe os aluguéis; o morador aparece no
 * recibo como quem paga (texto do coordenador). O resto das linhas é igual para os dois.
 */
export type PapelFiscal = "dono" | "morador";
export const APOIO_TIPO_DONO = "como você recebe os aluguéis";
export const APOIO_TIPO_MORADOR = "como você aparece no recibo como quem paga";

/** O papel da tela a partir do modo da sessão no servidor (resolveInitialMode). Sem modo: morador, o papel de toda conta. */
export function papelFiscalDoModo(modo: "owner" | "tenant" | null | undefined): PapelFiscal {
  return modo === "owner" ? "dono" : "morador";
}

function linha(id: LinhaDadoFiscal["id"], rotulo: string, apoio: string, valor: string | null): LinhaDadoFiscal {
  const falta = valor === null;
  return { id, rotulo, apoio, valor: falta ? POR_INFORMAR : valor, tom: falta ? "atencao" : "ok", href: falta ? LINK_DOCUMENTO : null };
}

/** As linhas do cartão, na ordem do mockup: tipo, documento (e a razão social, na PJ) e o endereço do recibo. */
export function linhasDosDadosFiscais(p: PerfilDocumento | null | undefined, papel: PapelFiscal): LinhaDadoFiscal[] {
  const tipo = p?.person_type === "pj" ? "pj" : p?.person_type === "pf" ? "pf" : null;
  const doc = documentoNaTela(p);
  const linhas = [
    linha("tipo", "Tipo", papel === "dono" ? APOIO_TIPO_DONO : APOIO_TIPO_MORADOR, tipo === "pj" ? "Pessoa jurídica" : tipo === "pf" ? "Pessoa física" : null),
    linha("documento", doc.rotulo, "guardado, nunca mostrado por inteiro", doc.mascarado),
  ];
  if (tipo === "pj") linhas.push(linha("razao", "Razão social", "o nome da empresa no recibo", String(p?.company_name ?? "").replace(/\s+/g, " ").trim() || null));
  linhas.push({ id: "endereco", rotulo: "Endereço no recibo", apoio: "o do imóvel alugado, em cada recibo", valor: null, tom: "neutro", href: null });
  return linhas;
}
