/*
  E1499 — O SELO EXPLICADO (melhoria do Perfil da consulta do Airbnb, item 2; frases fechadas do coordenador, 15/12).
  PURO. Cada selo, ao toque, abre uma frase curta e datada com o alcance exato do que foi conferido. A regra: o nome do
  selo, o que foi mesmo conferido e quando, nunca mais que isso. Uma constante por frase, usada em todo o lado.
   • Trava: selo sem a fonte que o prova (a data) não aparece.
   • "Identidade verificada" não entra (só depois do CNPJ).
   • "Documentos aprovados" (morador): os documentos do morador (documentos_inquilino, 0093) só registram o envio
     (enviado_em); a Viva não os revê. Sem a fonte, o selo não existe: a frase fica aqui, fechada, e nada a produz.
   • O {mês/ano} é o mesmo de "Na Viva desde" (mesAnoPorExtenso).
*/
import { mesAnoPorExtenso } from "./perfil-publico.ts";
import { SELO_LINKEDIN } from "../linkedin/textos.ts";

export const ROTULO_TELEFONE = "Telefone verificado";
export const ROTULO_DOCUMENTO_IMOVEL = "Documento do imóvel conferido";
export const ROTULO_DOCUMENTOS_APROVADOS = "Documentos aprovados";
const ROTULO_IDENTIDADE = "Identidade verificada";

export const fraseTelefone = (mesAno: string): string => `${ROTULO_TELEFONE}. Confirmamos por código SMS que este número é seu, em ${mesAno}.`;

/** `tipo` já com o artigo ("a matrícula", "o IPTU"): o documento realmente conferido. */
export const fraseDocumentoImovel = (tipo: string, mesAno: string): string => `${ROTULO_DOCUMENTO_IMOVEL}. A Viva conferiu ${tipo} deste imóvel em ${mesAno}.`;

export const fraseLinkedin = (mesAno: string): string =>
  `${SELO_LINKEDIN}. Esta pessoa ligou a conta do LinkedIn ao perfil em ${mesAno}. A Viva não confere o que está escrito no LinkedIn.`;

export const fraseDocumentosAprovados = (mesAno: string): string => `${ROTULO_DOCUMENTOS_APROVADOS}. A Viva conferiu os documentos enviados em ${mesAno}.`;

/** O tipo do documento como a conferência o leu (qualification_checklists.conferencia.tipo), com o artigo. */
const TIPO_NA_FRASE: Record<string, string> = {
  matricula: "a matrícula",
  iptu: "o IPTU",
  contrato_compra: "o contrato de compra",
  escritura: "a escritura",
  conta_consumo: "a conta de consumo",
  contrato_administracao: "o contrato de administração",
};

/** Sem o tipo lido (ou um tipo desconhecido), "o documento": nunca "matrícula" quando foi outro. */
export function tipoDoDocumentoNaFrase(tipo: string | null | undefined): string {
  return (tipo && TIPO_NA_FRASE[tipo]) || "o documento";
}

/** O tipo lido do documento na trilha (qualification_checklists.conferencia): `tipo` na matrícula, `lido.tipo` no resto. */
export function tipoDaConferencia(c: unknown): string | null {
  if (!c || typeof c !== "object") return null;
  const o = c as { tipo?: unknown; lido?: unknown };
  if (typeof o.tipo === "string" && o.tipo) return o.tipo;
  const lido = o.lido as { tipo?: unknown } | null | undefined;
  return lido && typeof lido === "object" && typeof lido.tipo === "string" && lido.tipo ? lido.tipo : null;
}

export interface FatosDosSelos {
  /** telefone_verificacao.verificado_em */
  telefoneVerificadoEm?: string | null;
  /** confianca_linkedin.conectado_em */
  linkedinConectadoEm?: string | null;
  /** Só no cartão do anúncio: o documento VIGENTE aprovado deste imóvel (tipo lido e data da conferência). */
  documentoImovel?: { tipo: string | null; conferidoEm: string | null } | null;
}

export interface SeloComFrase {
  rotulo: string;
  /** null: selo sem frase fechada (ex.: "E-mail confirmado") — aparece sem o toque. */
  frase: string | null;
}

/**
 * Os selos verdadeiros (selosReais) com a frase de cada um. Selo com frase e sem a data que o prova sai da lista;
 * o documento do imóvel entra no fim, só com o documento aprovado e a data.
 */
export function selosExplicados(selos: readonly string[], fatos: FatosDosSelos): SeloComFrase[] {
  const out: SeloComFrase[] = [];
  for (const rotulo of selos) {
    if (rotulo === ROTULO_IDENTIDADE || rotulo === ROTULO_DOCUMENTOS_APROVADOS) continue;
    if (rotulo === ROTULO_TELEFONE) {
      const m = mesAnoPorExtenso(fatos.telefoneVerificadoEm);
      if (m) out.push({ rotulo, frase: fraseTelefone(m) });
      continue;
    }
    if (rotulo === SELO_LINKEDIN) {
      const m = mesAnoPorExtenso(fatos.linkedinConectadoEm);
      if (m) out.push({ rotulo, frase: fraseLinkedin(m) });
      continue;
    }
    out.push({ rotulo, frase: null });
  }
  const doc = fatos.documentoImovel;
  const m = mesAnoPorExtenso(doc?.conferidoEm);
  if (doc && m) out.push({ rotulo: ROTULO_DOCUMENTO_IMOVEL, frase: fraseDocumentoImovel(tipoDoDocumentoNaFrase(doc.tipo), m) });
  return out;
}
