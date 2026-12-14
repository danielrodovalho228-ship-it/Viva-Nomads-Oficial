/*
  E1486 peça 6 — os degraus do perfil por papel (mockup mockups-perfil-degraus-telefone.html, ecrã 1). PURO.
  Três blocos: a conta, pedir para morar e publicar um imóvel. Cada linha diz o estado; o que falta leva direto a onde se
  resolve. Regra de fundo: os degraus leem a MESMA fonte das portas — nome e telefone (perfilDonoCompleto, a porta da
  publicação), o documento fiscal (documentoCompleto, a porta da aprovação do documento e do contrato) e os documentos do
  morador (documentosInquilinoCompletos, a porta do contrato). Foto e LinkedIn são opcionais: nunca contam como falta.
  O LinkedIn só aparece com a chave ligada (null = linha some) e o selo diz "LinkedIn conectado", nunca outra coisa.
*/
import { normalizarTelefone, validarNome } from "../conta-validacao.ts";
import { perfilDonoCompleto } from "../anuncio/perfil-dono.ts";
import { documentoCompleto, type PerfilDocumento } from "../documento-pessoa.ts";
import { documentosInquilinoCompletos } from "../documentos-inquilino.ts";

export interface FatosPapeis {
  email: string | null;
  emailConfirmado: boolean;
  nome: string | null;
  telefone: string | null;
  temFoto: boolean;
  /** null = a chave do LinkedIn está desligada (a linha não aparece). */
  linkedin: boolean | null;
  documento: PerfilDocumento | null;
  /** Os tipos de documento do morador já enviados (em qualquer candidatura). */
  docsMorador: readonly string[];
  /** Há pelo menos um imóvel com o documento aprovado. */
  imovelComDocumentoAprovado: boolean;
}

export type IdBloco = "conta" | "morar" | "publicar";

export interface LinhaDegrau {
  id: string;
  titulo: string;
  texto: string;
  feito: boolean;
  opcional?: boolean;
  /** O selo da linha feita (só o LinkedIn tem). */
  selo?: string;
  acao: { rotulo: string; href: string } | null;
}

export interface BlocoDegraus {
  id: IdBloco;
  titulo: string;
  estado: string;
  faltam: number;
  linhas: LinhaDegrau[];
}

const LINK_PERFIL = "/dashboard/conta/perfil";
const LINK_CELULAR = "/dashboard/conta/dados#celular";
const LINK_DOCUMENTO = "/dashboard/conta/dados#documento";
const LINK_CANDIDATURAS = "/dashboard/candidaturas";

/** "34991234567" ou "+5534991234567" → "(34) 99123-4567"; outro formato volta como veio. */
function telefoneNaTela(t: string): string {
  const d = t.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t;
}

export function estadoDoBloco(id: IdBloco, faltam: number): string {
  if (faltam === 0) return id === "conta" ? "Feita" : "Tudo pronto";
  return faltam === 1 ? "Falta 1 coisa" : `Faltam ${faltam} coisas`;
}

function montar(id: IdBloco, titulo: string, linhas: LinhaDegrau[]): BlocoDegraus {
  const faltam = linhas.filter((l) => !l.feito && !l.opcional).length;
  return { id, titulo, estado: estadoDoBloco(id, faltam), faltam, linhas };
}

export function degrausPorPapel(f: FatosPapeis): BlocoDegraus[] {
  const nomeOk = validarNome(f.nome ?? "").ok;
  const tel = normalizarTelefone(f.telefone ?? "");
  const telOk = tel.ok && !!tel.valor;
  const nomeETelefone = perfilDonoCompleto({ full_name: f.nome, phone: f.telefone });
  const fiscal = documentoCompleto(f.documento);
  const docsMorador = documentosInquilinoCompletos(f.docsMorador);

  const conta: LinhaDegrau[] = [
    f.emailConfirmado
      ? { id: "email", titulo: "E-mail confirmado", texto: f.email ?? "", feito: true, acao: null }
      : { id: "email", titulo: "E-mail por confirmar", texto: "Confirme pelo link que enviamos para o seu e-mail.", feito: false, acao: null },
    nomeOk
      ? { id: "nome", titulo: "Nome completo", texto: (f.nome ?? "").trim(), feito: true, acao: null }
      : { id: "nome", titulo: "Nome completo", texto: "Ainda falta o seu nome.", feito: false, acao: { rotulo: "Preencher", href: LINK_PERFIL } },
    {
      id: "foto",
      titulo: "Foto",
      texto: "Opcional. Sem foto, aparecem as suas iniciais.",
      feito: f.temFoto,
      opcional: true,
      acao: f.temFoto ? null : { rotulo: "Adicionar", href: LINK_PERFIL },
    },
    telOk
      ? {
          id: "telefone",
          titulo: "Telefone guardado",
          texto: `${telefoneNaTela(f.telefone ?? "")}. A verificação por código chega em breve e não bloqueia nada até lá.`,
          feito: true,
          acao: null,
        }
      : { id: "telefone", titulo: "Telefone", texto: "Ainda falta o seu telefone. Só fica guardado: nada é bloqueado por ele.", feito: false, acao: { rotulo: "Informar", href: LINK_CELULAR } },
  ];
  if (f.linkedin !== null)
    conta.push({
      id: "linkedin",
      titulo: "LinkedIn",
      texto: "Opcional, nunca bloqueia. Ligado, aparece o selo nos contextos de confiança.",
      feito: f.linkedin,
      opcional: true,
      ...(f.linkedin ? { selo: "LinkedIn conectado" } : {}),
      acao: f.linkedin ? null : { rotulo: "Conectar", href: LINK_PERFIL },
    });

  const nomeETelefoneLinha: LinhaDegrau = nomeETelefone
    ? { id: "nome-telefone", titulo: "Nome e telefone", texto: "Os da sua conta, já feitos.", feito: true, acao: null }
    : { id: "nome-telefone", titulo: "Nome e telefone", texto: "Os da sua conta. Ainda falta completar.", feito: false, acao: { rotulo: "Completar", href: "/dashboard/conta/dados" } };

  const morar: LinhaDegrau[] = [
    nomeETelefoneLinha,
    {
      id: "documentos",
      titulo: "Documentos do morador",
      texto: docsMorador ? "Identidade e comprovativos, já enviados." : "Identidade e comprovativos. Pode enviar já ou na primeira candidatura.",
      feito: docsMorador,
      acao: docsMorador ? null : { rotulo: "Enviar", href: LINK_CANDIDATURAS },
    },
  ];

  const publicar: LinhaDegrau[] = [
    // A porta da publicação (nome e telefone) só aparece aqui quando falta: feita, o mockup não a repete.
    ...(nomeETelefone ? [] : [nomeETelefoneLinha]),
    {
      id: "fiscal",
      titulo: "Dados fiscais (CPF ou CNPJ)",
      texto: "Precisos para os recibos de aluguel.",
      feito: fiscal,
      acao: fiscal ? null : { rotulo: "Preencher", href: LINK_DOCUMENTO },
    },
    {
      id: "documento-imovel",
      titulo: "Documento do imóvel",
      texto: "Entra na etapa 9 do anúncio, um por imóvel.",
      feito: f.imovelComDocumentoAprovado,
      acao: null,
    },
  ];

  return [montar("conta", "A sua conta", conta), montar("morar", "Para pedir para morar", morar), montar("publicar", "Para publicar um imóvel", publicar)];
}
