/*
  E1308 — a volta do login social (Google; a Apple usa o mesmo caminho). Peças puras, para os testes as correrem.

  O cadastro fechado (CADASTRO_FECHADO=on; nunca em produção) não deixa nascer conta fora da semente. O Auth do
  ambiente de testes já recusa cadastro novo (disable_signup, lido de volta pelo semear-teste), mas a casa não confia
  numa só tranca: na volta do provedor, a conta que nasceu NESTE login só pelo Google é recusada (sai a sessão). E só
  essa se apaga, com guarda (ORDEM-1758): criada há poucos segundos, o Google como única forma de entrada, e o perfil
  sem nada preenchido. Uma conta antiga nunca se apaga por aqui. Uma conta da semente entra pelo Google com o mesmo
  e-mail (o Auth liga a identidade à conta que já existe).

  A regra dos dados do Google é só nome e e-mail: a foto (avatar_url/picture) sai dos metadados do Auth em cada volta.
  A conta nova pelo Google passa pela MESMA tela de intenção que a conta nova pelo código: as mesmas duas funções.
*/
import { destinoDepoisDaEntrada } from "./entrada.ts";
import { contaNova } from "../seguranca/codigo-acesso.ts";
import { safeInternalPath } from "../safe-redirect.ts";

/** A conta "nasceu neste login" se foi criada há menos disto (poucos segundos). */
export const JANELA_NASCIDA_NO_LOGIN_MS = 30 * 1000;

/** O único provedor cuja conta recém-nascida pode ser apagada na volta. */
export const PROVEDOR_DO_APAGAMENTO = "google";

const NOMES_PROVEDOR: Record<string, string> = { google: "Google", apple: "Apple" };

/** O nome do provedor para os textos. Chave desconhecida ou ausente: o Google (o provedor do site). */
export function nomeDoProvedor(chave: string | null | undefined): string {
  return chave && Object.hasOwn(NOMES_PROVEDOR, chave) ? NOMES_PROVEDOR[chave] : NOMES_PROVEDOR.google;
}

/** Texto aprovado (ORDEM-1758): junto do botão. A segunda frase só com o cadastro aberto. */
export function avisoEmailDoProvedor(provedor: string, cadastroAberto: boolean): string {
  const base = `Use o ${provedor} com o mesmo e-mail da sua conta na Viva.`;
  return cadastroAberto ? `${base} Com outro e-mail, você cria uma conta nova.` : base;
}

/** Textos aprovados (ORDEM-1758): os avisos da página de entrada depois da volta (?social=…&provedor=…). */
const AVISOS_SOCIAL: Record<string, (provedor: string) => string> = {
  "sem-conta": (p) =>
    `Não encontramos uma conta da Viva com o e-mail deste ${p}. Se a sua conta usa outro e-mail, entre com o código.`,
  falhou: (p) => `Não foi possível entrar com o ${p} agora. Entre com o código por e-mail ou tente de novo.`,
};

export function avisoDaEntradaSocial(chave: string | null | undefined, provedor: string | null | undefined): string | null {
  return chave && Object.hasOwn(AVISOS_SOCIAL, chave) ? AVISOS_SOCIAL[chave](nomeDoProvedor(provedor)) : null;
}

type ContaDaSessao =
  | {
      id?: string | null;
      created_at?: string | null;
      last_sign_in_at?: string | null;
      identities?: { provider?: string | null }[] | null;
      app_metadata?: Record<string, unknown> | null;
      user_metadata?: Record<string, unknown> | null;
    }
  | null
  | undefined;

/**
 * A conta nasceu NESTE login pelo Google? Uma identidade só, a do Google; criada há menos de poucos segundos; e a
 * entrada desta sessão é a da criação. Qualquer dado em falta ou ilegível responde "não": esta resposta decide
 * apagar uma conta, nunca por suposição.
 */
export function contaNascidaNesteLogin(user: ContaDaSessao, agora: Date): boolean {
  if (!user || !Array.isArray(user.identities) || user.identities.length !== 1) return false;
  if (user.identities[0]?.provider !== PROVEDOR_DO_APAGAMENTO) return false;
  const criada = Date.parse(user.created_at ?? "");
  const entrou = Date.parse(user.last_sign_in_at ?? "");
  if (!Number.isFinite(criada) || !Number.isFinite(entrou)) return false;
  const idade = agora.getTime() - criada;
  if (idade < 0 || idade >= JANELA_NASCIDA_NO_LOGIN_MS) return false;
  return Math.abs(entrou - criada) < JANELA_NASCIDA_NO_LOGIN_MS;
}

/** Os campos que a pessoa preenche: qualquer um com valor = perfil preenchido. (O nome vem do Google e não conta.) */
export const CAMPOS_PERFIL_PREENCHIDO = [
  "phone",
  "avatar_url",
  "bio",
  "cidade",
  "data_nascimento",
  "intencao",
  "idiomas",
  "motivo_estadia",
  "local_trabalho",
  "papel_ativo_escolhido_em",
  "is_verified",
  "verification_progress",
] as const;

const temValor = (v: unknown): boolean =>
  v === true || (typeof v === "number" && v !== 0) || (typeof v === "string" && v.trim() !== "") || (Array.isArray(v) && v.length > 0);

/** Perfil sem nada preenchido? Sem conseguir ler o perfil ("erro"), responde "não". Sem linha, responde "sim". */
export function perfilSemPreencher(perfil: Record<string, unknown> | null | "erro"): boolean {
  if (perfil === "erro") return false;
  if (perfil === null) return true;
  return !CAMPOS_PERFIL_PREENCHIDO.some((c) => temValor(perfil[c]));
}

export type VoltaSocial = "seguir" | "recusar" | "recusar-e-apagar";

/**
 * Com o cadastro aberto, segue sempre. Fechado: a conta nascida neste login é recusada; apaga-se só com o perfil sem
 * nada preenchido. `perfil` ausente (não lido) conta como preenchido: não apaga.
 */
export function decidirVoltaSocial(p: {
  fechado: boolean;
  user: ContaDaSessao;
  agora: Date;
  perfil?: Record<string, unknown> | null | "erro";
}): VoltaSocial {
  if (!p.fechado || !contaNascidaNesteLogin(p.user, p.agora)) return "seguir";
  return perfilSemPreencher(p.perfil === undefined ? "erro" : p.perfil) ? "recusar-e-apagar" : "recusar";
}

/** A linha de diagnóstico de cada apagamento (sem e-mail: só o id da conta). */
export function linhaDoApagamento(p: { id: string; criadaEm: string; agora: Date; ok: boolean }): string {
  const s = Math.round((p.agora.getTime() - Date.parse(p.criadaEm)) / 1000);
  return `[E1308] cadastro fechado: conta ${p.id} nascida neste login pelo Google (há ${s} s, perfil vazio) ${p.ok ? "apagada" : "NÃO apagada (erro do Auth)"}`;
}

/** As chaves da foto que o Google põe nos metadados do Auth. */
export const FOTO_NOS_METADADOS = ["avatar_url", "picture"] as const;

/**
 * O que mandar ao Auth para tirar a foto dos metadados (o Auth apaga a chave que recebe null), ou null quando não há
 * foto nenhuma a tirar.
 */
export function retirarFotoDosMetadados(meta: Record<string, unknown> | null | undefined): Record<string, null> | null {
  if (!meta) return null;
  const presentes = FOTO_NOS_METADADOS.filter((k) => Object.hasOwn(meta, k));
  return presentes.length ? Object.fromEntries(presentes.map((k) => [k, null])) : null;
}

/** Para onde vai quem voltou do provedor: o mesmo cálculo da entrada por código (conta nova → tela de intenção). */
export function destinoDaVoltaSocial(next: string, user: ContaDaSessao, agora: Date): string {
  return destinoDepoisDaEntrada(next, contaNova(user?.created_at, agora.getTime()));
}

/** O caminho do concluir_cadastro da volta do provedor (0383): a Apple quando o Auth diz Apple; o resto, o Google. */
export function caminhoDaVoltaSocial(user: ContaDaSessao): "google" | "apple" {
  return user?.app_metadata?.provider === "apple" ? "apple" : "google";
}

/**
 * E1311 (ORDEM-DUET-1791, correção do coordenador) — o regresso do login social leva o destino. O botão manda ao
 * provedor /auth/callback com o destino SEGURO (safeInternalPath do ?redirect da entrada) em `next`, e a rota da volta
 * já o usa: quem chega pelo "Pedir credenciamento" ou pelo "Pedir ajuda para publicar" e entra com o Google cai no
 * pedido, como a tela promete. Um destino de fora vira o destino de sempre; sem ?redirect, o regresso é o de hoje.
 */
export function enderecoDaVoltaSocial(site: string, redirect: string | null | undefined): string {
  const volta = `${site}/auth/callback`;
  if (!redirect) return volta;
  return `${volta}?next=${encodeURIComponent(safeInternalPath(redirect))}`;
}
