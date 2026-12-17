/*
  DOCUMENTO DA PESSOA (CPF ou CNPJ) — regras PURAS e testáveis (sem imports @/).

  Pacote "Cadastro confiável" (Daniel, 07/10/2026): o contrato, a cobrança e o
  documento fiscal precisam do documento de quem assina. Pessoa física: CPF.
  Pessoa jurídica: CNPJ + razão social + CPF de quem representa a empresa.
  Os dígitos verificadores são conferidos aqui E no banco (0090). O número
  aparece sempre MASCARADO na tela; inteiro, só no servidor (contrato/cobrança).
*/

export type TipoPessoa = "pf" | "pj";

export const soDigitos = (v: string | null | undefined) => String(v ?? "").replace(/\D/g, "");

/** CPF: 11 dígitos, não todos iguais, com os 2 dígitos verificadores certos. */
export function cpfValido(v: string | null | undefined): boolean {
  const d = soDigitos(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (base: string, pesoInicial: number) => {
    let soma = 0;
    for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (pesoInicial - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(d.slice(0, 9), 10) === Number(d[9]) && dv(d.slice(0, 10), 11) === Number(d[10]);
}

/** CNPJ: 14 dígitos, não todos iguais, com os 2 dígitos verificadores certos. */
export function cnpjValido(v: string | null | undefined): boolean {
  const d = soDigitos(v);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const dv = (base: string) => {
    const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = base.split("").reduce((s, c, i) => s + Number(c) * pesos[i], 0);
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return dv(d.slice(0, 12)) === Number(d[12]) && dv(d.slice(0, 13)) === Number(d[13]);
}

/**
 * CPF/CNPJ por extenso para documentos (recibo, comprovante, termo): "000.000.000-00" / "00.000.000/0000-00", a
 * partir dos dígitos, venha como vier (complemento da jornada de assinatura, 19/10). Outro formato → como veio.
 */
export function formatarDocumento(v: string | null | undefined): string | null {
  const bruto = String(v ?? "").trim();
  if (!bruto) return null;
  const d = soDigitos(bruto);
  if (d.length === 11) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  if (d.length === 14) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  return bruto;
}

/** "***.456.789-**" — mostra só o miolo (padrão de mascaramento de CPF). */
export function mascararCpf(v: string | null | undefined): string | null {
  const d = soDigitos(v);
  return d.length === 11 ? `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**` : null;
}

/** "12.345.678/****-**" — a raiz do CNPJ é pública (identifica a empresa); filial e dígitos, não. */
export function mascararCnpj(v: string | null | undefined): string | null {
  const d = soDigitos(v);
  return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/****-**` : null;
}

/**
 * E685: o documento do parceiro ATIVO para o admin auditar a regra "parceiro só com CNPJ" — tipo + número mascarado
 * (raiz do CNPJ; miolo do CPF). O tipo vem do pedido; sem ele, pelos dígitos.
 */
export function documentoDoParceiroAtivo(tipoPessoa: string | null | undefined, documento: string | null | undefined): { tipo: "CNPJ" | "CPF" | "Documento"; texto: string } {
  const d = soDigitos(documento);
  const tipo = tipoPessoa === "pj" || d.length === 14 ? "CNPJ" : tipoPessoa === "pf" || d.length === 11 ? "CPF" : "Documento";
  const texto = (tipo === "CNPJ" ? mascararCnpj(documento) : tipo === "CPF" ? mascararCpf(documento) : null) ?? "não informado";
  return { tipo, texto };
}

export interface DocumentoInput {
  tipo: TipoPessoa;
  cpf?: string;
  cnpj?: string;
  razaoSocial?: string;
  cpfRepresentante?: string;
}

export interface DocumentoValidado {
  tipo: TipoPessoa;
  cpf: string | null;
  cnpj: string | null;
  razaoSocial: string | null;
  cpfRepresentante: string | null;
}

/** Valida e normaliza (só dígitos). Devolve a mensagem de erro em pt-BR ou o documento pronto. */
export function validarDocumento(i: DocumentoInput): { ok: true; doc: DocumentoValidado } | { ok: false; erro: string } {
  if (i.tipo === "pf") {
    if (!cpfValido(i.cpf)) return { ok: false, erro: "CPF inválido. Confira os 11 números." };
    return { ok: true, doc: { tipo: "pf", cpf: soDigitos(i.cpf), cnpj: null, razaoSocial: null, cpfRepresentante: null } };
  }
  if (!cnpjValido(i.cnpj)) return { ok: false, erro: "CNPJ inválido. Confira os 14 números." };
  const razao = (i.razaoSocial ?? "").replace(/\s+/g, " ").trim();
  if (razao.length < 3 || razao.length > 150) return { ok: false, erro: "Informe a razão social da empresa (como está no CNPJ)." };
  if (/[<>]/.test(razao) || /@|https?:\/\//i.test(razao)) return { ok: false, erro: "Razão social inválida." };
  if (!cpfValido(i.cpfRepresentante)) return { ok: false, erro: "CPF do representante inválido. Confira os 11 números." };
  return { ok: true, doc: { tipo: "pj", cpf: null, cnpj: soDigitos(i.cnpj), razaoSocial: razao, cpfRepresentante: soDigitos(i.cpfRepresentante) } };
}

export interface PerfilDocumento {
  person_type?: string | null;
  cpf?: string | null;
  cnpj?: string | null;
  company_name?: string | null;
  cpf_representante?: string | null;
}

/**
 * Estado inicial da seção "Documento" quando o perfil não tem nada gravado (ex.:
 * cadastro de inquilino sem person_type) ou a leitura falhou: PF, incompleto —
 * a seção aparece para todo papel e pede o CPF, nunca some em silêncio (F26).
 */
export const DOCUMENTO_VAZIO_PF = {
  tipo: "pf" as TipoPessoa,
  completo: false,
  cpf: null,
  cnpj: null,
  razaoSocial: null,
  cpfRepresentante: null,
  /** E574: a pergunta da nota fiscal da locação (só PJ). */
  emiteNotaLocacao: null as boolean | null,
  faltaNotaLocacao: false,
  /** E1460 fatia 2: recibos parados à espera do nome e do documento. */
  recibosAEsperaDosDados: 0,
};

/** O perfil já tem o documento completo para assinar contrato e ser cobrado? */
export function documentoCompleto(p: PerfilDocumento | null | undefined): boolean {
  if (!p) return false;
  if (p.person_type === "pj") return cnpjValido(p.cnpj) && !!(p.company_name ?? "").trim() && cpfValido(p.cpf_representante);
  return cpfValido(p.cpf);
}

/** Documento usado no contrato, na cobrança e no fiscal (só dígitos), ou null. */
export function documentoParaContrato(p: PerfilDocumento | null | undefined): string | null {
  if (!documentoCompleto(p)) return null;
  return p!.person_type === "pj" ? soDigitos(p!.cnpj) : soDigitos(p!.cpf);
}

/** Admin aprova documento de imóvel só se o dono tem CPF (PF) ou CNPJ+representante (PJ) válidos. Devolve o motivo do bloqueio, ou null. */
export function motivoBloqueioAprovacao(p: PerfilDocumento | null | undefined): string | null {
  if (documentoCompleto(p)) return null;
  return p?.person_type === "pj"
    ? "O dono (empresa) ainda não tem CNPJ, razão social e CPF do representante válidos. Peça para preencher em Conta → Documento antes de aprovar."
    : "O dono ainda não tem CPF válido. Peça para preencher em Conta → Documento antes de aprovar.";
}

/**
 * E463 — o documento como Conta → Dados mostra (rótulo + máscara), a partir do PERFIL: a fonte única. Toda tela que
 * mostra "o meu CPF" usa esta leitura; null = ainda não informado.
 */
export function documentoNaTela(p: PerfilDocumento | null | undefined): { rotulo: "CPF" | "CNPJ"; mascarado: string | null } {
  if (p?.person_type === "pj") return { rotulo: "CNPJ", mascarado: mascararCnpj(p.cnpj) };
  return { rotulo: "CPF", mascarado: mascararCpf(p?.cpf) };
}

export const LINK_DOCUMENTO = "/dashboard/conta/dados#documento";

/** Mensagens das travas (aceitar candidatura, assinar plano, fechar contrato). */
export const MSG_DOCUMENTO = {
  aceitar: "Antes de aceitar uma candidatura, informe seu CPF (ou o CNPJ da empresa) em Conta → Documento. Ele vai no contrato.",
  // E582: a trava do envio da proposta, dita no próprio formulário.
  proposta: "Antes de enviar a proposta, informe seu CPF (ou o CNPJ da empresa) em Conta → Documento. Ele vai no contrato.",
  assinar: "Antes de assinar o plano, informe seu CPF (ou o CNPJ da empresa) em Conta → Documento. Ele vai na cobrança e na nota.",
  fecharDono: "Para fechar o contrato, informe seu CPF (ou o CNPJ da empresa) em Conta → Documento.",
  fecharInquilino: "O inquilino ainda não informou o CPF (ou o CNPJ da empresa). Peça para ele preencher em Conta → Documento; o contrato precisa do documento das duas partes.",
} as const;

/** Mensagem quando o documento já pertence a outra conta (violação de unicidade, 23505). */
export function msgDocumentoDuplicado(tipo: TipoPessoa): string {
  return tipo === "pj"
    ? "Este CNPJ já está cadastrado em outra conta. Se for da sua empresa, fale com o suporte."
    : "Este CPF já está cadastrado em outra conta. Se for seu, fale com o suporte.";
}
