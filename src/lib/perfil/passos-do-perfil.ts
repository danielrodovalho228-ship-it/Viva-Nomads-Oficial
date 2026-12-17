/*
  E1497 — a peça dos passos do perfil, por papel. Não é um cartão novo: é o componente de passos do perfil
  (DegrausPerfil, Prompt 43) a contar, por papel, os passos REAIS das portas que já existem. Mede passos — nunca
  pontuação de confiança, probabilidade de aprovação nem percentagem — e nunca inventa estadias nem histórico. O
  avaliador (parceria aprovada, o mesmo critério do menu) tem só os passos comuns: nenhum passo próprio é inventado.
  Um passo que a pessoa ainda não pode dar hoje (o telefone verificado sem o fornecedor de SMS; a identidade sem
  caminho aberto) não entra no total: a peça não promete o que a casa não oferece.
*/
import { HREF_DADOS_FISCAIS } from "../conta/tela-dados-fiscais.ts";
import { ROTA_CONFIRMAR_CONTATO } from "../pedidos/confirmacao.ts";
import { HREF_DADOS_DA_CONTA } from "../verificacoes/minhas-verificacoes.ts";

export type PapelPassos = "morador" | "proprietario" | "avaliador";

export type IdPasso = "email_telefone" | "foto_apresentacao" | "telefone_verificado" | "documentos" | "chave_pix" | "dados_fiscais";

/*
  Textos fechados pelo coordenador (15/12), constantes ÚNICAS: o título por papel, os estados e o rótulo de cada ação.
  Formas proibidas no site (verificador de português): "Confirmámos", "à espera" e "O seu perfil".
*/
export const INICIO_TITULO_PASSOS: Record<PapelPassos, string> = {
  morador: "Seu perfil para morar",
  proprietario: "Seu perfil de proprietário",
  avaliador: "Seu perfil de avaliador",
};
export function tituloDosPassos(papel: PapelPassos, feitos: number, total: number): string {
  return `${INICIO_TITULO_PASSOS[papel]}: ${feitos} de ${total} passos`;
}

export const ESTADO_FEITO = "Feito";
export const ESTADO_FALTA_ENVIAR = "Falta enviar";
export const ESTADO_FALTA_FAZER = "Falta fazer";
export const ESTADO_FALTA_COMPLETAR = "Falta completar";
export type EstadoPasso = typeof ESTADO_FEITO | typeof ESTADO_FALTA_ENVIAR | typeof ESTADO_FALTA_FAZER | typeof ESTADO_FALTA_COMPLETAR;

export const TITULO_PASSO: Record<IdPasso, string> = {
  email_telefone: "E-mail e telefone",
  foto_apresentacao: "Foto e apresentação",
  telefone_verificado: "Telefone verificado",
  documentos: "Documentos",
  chave_pix: "Chave Pix",
  dados_fiscais: "Dados fiscais",
};

/** O que falta em cada passo: enviar (documentos), fazer (a verificação) ou completar (dados). */
export const FALTA_DO_PASSO: Record<IdPasso, EstadoPasso> = {
  email_telefone: ESTADO_FALTA_COMPLETAR,
  foto_apresentacao: ESTADO_FALTA_COMPLETAR,
  telefone_verificado: ESTADO_FALTA_FAZER,
  documentos: ESTADO_FALTA_ENVIAR,
  chave_pix: ESTADO_FALTA_COMPLETAR,
  dados_fiscais: ESTADO_FALTA_COMPLETAR,
};

export const ROTULO_ACAO = {
  confirmarEmail: "Confirmar e-mail",
  informarTelefone: "Informar telefone",
  completarFoto: "Completar foto e apresentação",
  verificarTelefone: "Verificar telefone",
  enviarDocumentos: "Enviar documentos",
  cadastrarChavePix: "Cadastrar chave Pix",
  completarDadosFiscais: "Completar dados fiscais",
} as const;

export const HREF_PERFIL_DA_CONTA = "/dashboard/conta/perfil";
export const HREF_PAGAMENTOS_DA_CONTA = "/dashboard/conta/pagamentos";

export interface FatosPassos {
  emailConfirmado: boolean;
  temTelefone: boolean;
  temFoto: boolean;
  temApresentacao: boolean;
  telefoneVerificado: boolean;
  /** A chave SMS_ATIVO (fonte única lerChaveSms): só com ela o passo do telefone verificado está aberto. */
  smsLigada: boolean;
  /** A identidade pela fonte única: feita, em falta com caminho aberto (href), ou "fora" (em breve / não lida). */
  identidade: { feita: true } | { feita: false; href: string } | "fora";
  /** Proprietário: a chave Pix de recebimento (Conta › Pagamentos). */
  chavePix?: boolean;
  /** Proprietário: nenhuma linha "Por informar" nos dados fiscais (Conta › Dados fiscais). */
  dadosFiscaisOk?: boolean;
}

export interface AcaoPasso {
  rotulo: string;
  href: string;
}

export interface Passo {
  id: IdPasso;
  titulo: string;
  feito: boolean;
  estado: EstadoPasso;
  acao: AcaoPasso | null;
}

export interface PassosDoPerfil {
  papel: PapelPassos;
  titulo: string;
  feitos: number;
  total: number;
  passos: Passo[];
  /** O botão: a ação do primeiro passo em falta (null quando está tudo feito). */
  proximo: AcaoPasso | null;
}

function passo(id: IdPasso, feito: boolean, acao: AcaoPasso): Passo {
  return { id, titulo: TITULO_PASSO[id], feito, estado: feito ? ESTADO_FEITO : FALTA_DO_PASSO[id], acao: feito ? null : acao };
}

/**
 * E1501: o passo do perfil que trava a porta do pedido de moradia (faltaConfirmar, a fonte da porta) — com o MESMO rótulo
 * e o MESMO link que a peça dos passos mostra no Perfil. O e-mail vem antes do telefone. Nada em falta: null.
 */
export function passoQueTravaOPedido(falta: readonly ("e-mail" | "telefone")[]): AcaoPasso | null {
  if (falta.includes("e-mail")) return { rotulo: ROTULO_ACAO.confirmarEmail, href: HREF_DADOS_DA_CONTA };
  if (falta.includes("telefone")) return { rotulo: ROTULO_ACAO.verificarTelefone, href: ROTA_CONFIRMAR_CONTATO };
  return null;
}

export function passosDoPerfil(papel: PapelPassos, f: FatosPassos): PassosDoPerfil {
  const passos: Passo[] = [
    passo(
      "email_telefone",
      f.emailConfirmado && f.temTelefone,
      !f.emailConfirmado ? { rotulo: ROTULO_ACAO.confirmarEmail, href: HREF_DADOS_DA_CONTA } : { rotulo: ROTULO_ACAO.informarTelefone, href: ROTA_CONFIRMAR_CONTATO },
    ),
    passo("foto_apresentacao", f.temFoto && f.temApresentacao, { rotulo: ROTULO_ACAO.completarFoto, href: HREF_PERFIL_DA_CONTA }),
  ];
  if (f.telefoneVerificado || f.smsLigada)
    passos.push(passo("telefone_verificado", f.telefoneVerificado, { rotulo: ROTULO_ACAO.verificarTelefone, href: ROTA_CONFIRMAR_CONTATO }));
  if (f.identidade !== "fora")
    passos.push(passo("documentos", f.identidade.feita, { rotulo: ROTULO_ACAO.enviarDocumentos, href: f.identidade.feita ? HREF_DADOS_DA_CONTA : f.identidade.href }));
  if (papel === "proprietario") {
    passos.push(passo("chave_pix", f.chavePix === true, { rotulo: ROTULO_ACAO.cadastrarChavePix, href: HREF_PAGAMENTOS_DA_CONTA }));
    passos.push(passo("dados_fiscais", f.dadosFiscaisOk === true, { rotulo: ROTULO_ACAO.completarDadosFiscais, href: HREF_DADOS_FISCAIS }));
  }
  const feitos = passos.filter((p) => p.feito).length;
  const total = passos.length;
  return {
    papel,
    titulo: tituloDosPassos(papel, feitos, total),
    feitos,
    total,
    passos,
    proximo: passos.find((p) => !p.feito)?.acao ?? null,
  };
}
