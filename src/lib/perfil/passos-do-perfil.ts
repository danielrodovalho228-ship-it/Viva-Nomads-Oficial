/*
  E1497 — a peça dos passos do perfil, por papel. Não é um cartão novo: é o componente de passos do perfil
  (DegrausPerfil, Prompt 43) a contar, por papel, os passos REAIS das portas que já existem. Mede passos — nunca
  pontuação de confiança, probabilidade de aprovação nem percentagem — e nunca inventa estadias nem histórico.
  Um passo que a pessoa ainda não pode dar hoje (o telefone verificado sem o fornecedor de SMS; a identidade sem
  caminho aberto) não entra no total: a peça não promete o que a casa não oferece.
*/
import { HREF_DADOS_FISCAIS } from "../conta/tela-dados-fiscais.ts";

export type PapelPassos = "morador" | "proprietario";

export type IdPasso = "email_telefone" | "foto_apresentacao" | "telefone_verificado" | "documentos" | "chave_pix" | "dados_fiscais";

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
  estado: "Feito" | "Falta";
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

export const HREF_DADOS_DA_CONTA = "/dashboard/conta/dados";
export const HREF_TELEFONE_DA_CONTA = "/dashboard/conta/dados#celular";
export const HREF_PERFIL_DA_CONTA = "/dashboard/conta/perfil";
export const HREF_PAGAMENTOS_DA_CONTA = "/dashboard/conta/pagamentos";

function passo(id: IdPasso, titulo: string, feito: boolean, acao: AcaoPasso): Passo {
  return { id, titulo, feito, estado: feito ? "Feito" : "Falta", acao: feito ? null : acao };
}

export function passosDoPerfil(papel: PapelPassos, f: FatosPassos): PassosDoPerfil {
  const passos: Passo[] = [
    passo(
      "email_telefone",
      "E-mail e telefone",
      f.emailConfirmado && f.temTelefone,
      !f.emailConfirmado ? { rotulo: "Confirmar o e-mail", href: HREF_DADOS_DA_CONTA } : { rotulo: "Informar o telefone", href: HREF_TELEFONE_DA_CONTA },
    ),
    passo("foto_apresentacao", "Foto e apresentação", f.temFoto && f.temApresentacao, { rotulo: "Completar a foto e a apresentação", href: HREF_PERFIL_DA_CONTA }),
  ];
  if (f.telefoneVerificado || f.smsLigada)
    passos.push(passo("telefone_verificado", "Telefone verificado", f.telefoneVerificado, { rotulo: "Verificar o telefone", href: HREF_TELEFONE_DA_CONTA }));
  if (f.identidade !== "fora")
    passos.push(passo("documentos", "Documentos", f.identidade.feita, { rotulo: "Enviar os documentos", href: f.identidade.feita ? HREF_DADOS_DA_CONTA : f.identidade.href }));
  if (papel === "proprietario") {
    passos.push(passo("chave_pix", "Chave Pix", f.chavePix === true, { rotulo: "Cadastrar a chave Pix", href: HREF_PAGAMENTOS_DA_CONTA }));
    passos.push(passo("dados_fiscais", "Dados fiscais", f.dadosFiscaisOk === true, { rotulo: "Completar os dados fiscais", href: HREF_DADOS_FISCAIS }));
  }
  const feitos = passos.filter((p) => p.feito).length;
  const total = passos.length;
  const inicio = papel === "proprietario" ? "O seu perfil de proprietário" : "O seu perfil para morar";
  return {
    papel,
    titulo: `${inicio} — ${feitos} de ${total} passos`,
    feitos,
    total,
    passos,
    proximo: passos.find((p) => !p.feito)?.acao ?? null,
  };
}
