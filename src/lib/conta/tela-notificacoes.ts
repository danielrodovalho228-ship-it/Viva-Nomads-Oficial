/*
  A6 — Conta › Notificações (mockup perfil-06): os textos dos dois cartões e as regras puras das preferências.
  Vocabulário da casa: "check-in, check-out e detalhes da reserva" do desenho vira conferência de entrada e saída e a
  estadia; "viagens e acomodações" vira imóveis mobiliados.
*/
import type { CategoriaComInterruptor } from "../../config/matriz-notificacoes.ts";
import { DICA_EMAIL } from "../../config/dica-email-notificacoes.ts";
import { SILENCIO } from "../notifications/silencio.ts";

export interface CanaisAviso {
  email: boolean;
  push: boolean;
  whatsapp: boolean;
}

/** Sem preferência salva = ligado (o mesmo critério de notif_email desde o início). */
export const canaisPadrao = (): CanaisAviso => ({ email: true, push: true, whatsapp: true });
export function normalizarCanais(b: { email?: unknown; push?: unknown; whatsapp?: unknown }): CanaisAviso {
  return { email: b.email !== false, push: b.push !== false, whatsapp: b.whatsapp !== false };
}

/**
 * E703: canal sem o dado necessário nasce desligado. O WhatsApp precisa do celular cadastrado; sem ele a preferência
 * "ligada" prometia um aviso que não poderia chegar. Os outros canais não dependem de dado novo.
 */
export function canaisComDado(c: CanaisAviso, d: { temCelular: boolean }): CanaisAviso {
  return { ...c, whatsapp: c.whatsapp && d.temCelular };
}

export const CONVITE_CELULAR_WHATSAPP = { texto: "Cadastre o seu celular para receber avisos no WhatsApp.", rotulo: "Cadastrar celular", href: "/dashboard/conta/perfil" } as const;

/** O texto das sugestões para quem tem casa: os pedidos que combinam com o imóvel dele também chegam. */
const SUGESTOES_DO_DONO = "Imóveis novos para o seu pedido ou busca e pedidos que combinam com o seu imóvel";

export const TIPOS_AVISO: readonly { categoria: CategoriaComInterruptor; titulo: string; texto: string }[] = [
  { categoria: "mensagens", titulo: "Novas mensagens", texto: "Receba quando alguém enviar uma mensagem para você" },
  { categoria: "lembretes", titulo: "Lembretes da estadia", texto: "Alertas sobre a vistoria de entrada e de saída e os detalhes da estadia" },
  // E264-B: os e-mails proativos (no máximo 1 por dia), com o descadastro de um clique em cada e-mail.
  // Menu, tela 11: a ordem do mockup menu-destinos-celular (as casas que combinam, depois as novidades).
  { categoria: "sugestoes", titulo: "Sugestões e novidades", texto: SUGESTOES_DO_DONO },
  { categoria: "outros", titulo: "Novidades e dicas da Viva", texto: "Receba novidades, dicas e conteúdo sobre imóveis mobiliados" },
];

/** Menu, tela 11: a ordem do mockup menu-destinos-celular — no aplicativo, WhatsApp, e-mail. */
export const CANAIS_AVISO: readonly { canal: keyof CanaisAviso; titulo: string; texto: string }[] = [
  { canal: "push", titulo: "Notificação no celular (push)", texto: "Receba notificações push no seu celular" },
  { canal: "whatsapp", titulo: "WhatsApp", texto: "Receba avisos e lembretes no WhatsApp" },
  // E1310: o rótulo e a dica do E1161 (PR #4323), à letra — o interruptor grava notif_email, o mesmo que o notify() lê.
  { canal: "email", titulo: "Avisos por e-mail", texto: DICA_EMAIL },
];

/**
 * Prova ao vivo do Gerente (15/12, conta inquilino1, item 3): quem não tem casa não lê os textos do dono. Os de cima são a
 * fonte (a dica do e-mail é a aprovada do E1161, à letra); o de quem não tem casa sai deles, sem a parte que só o dono
 * recebe — os pedidos que combinam com o imóvel dele e as perguntas de interessados (o new_lead só vai ao dono).
 * Ter casa é o fato único da conta (temImovelAnunciado, a leitura do menu), lido pela página.
 */
export const DICA_EMAIL_MORADOR = DICA_EMAIL.replace("Mensagens, perguntas de interessados, ", "Mensagens, ");
const TEXTO_DE_QUEM_NAO_TEM_CASA: Readonly<Record<string, string>> = {
  [DICA_EMAIL]: DICA_EMAIL_MORADOR,
  [SUGESTOES_DO_DONO]: "Imóveis novos para o seu pedido ou busca",
};
export function textoParaAConta(texto: string, dono: boolean): string {
  return dono ? texto : (TEXTO_DE_QUEM_NAO_TEM_CASA[texto] ?? texto);
}

/**
 * Minha conta F3 (mockup minha-conta, tela 5) — o horário de silêncio, lido da regra ÚNICA (src/lib/notifications/silencio.ts).
 * Diz só o que a regra faz hoje: o push espera as 7h (regra-push.ts) e os e-mails proativos de sugestões não saem
 * (proativos.ts); segurança e prazo que vence no dia furam (furaOSilencio). O sino (a central) grava na hora.
 * O "só urgências de estadia" do desenho virou a regra de verdade. Sem interruptor: vale para todas as contas.
 */
export const HORARIO_SILENCIO = {
  titulo: "Horário de silêncio",
  texto: `Das ${SILENCIO.inicio}h às ${SILENCIO.fim}h (horário de Brasília), as notificações no celular e os e-mails de sugestões esperam até as ${SILENCIO.fim}h. Só avisos de segurança da conta e prazos que vencem no próprio dia chegam nesse horário.`,
  nota: "O sino do site recebe os avisos na hora, a qualquer hora.",
} as const;

/** E549: a lista de desligadas (gravada) vira o estado dos interruptores — ligado = fora da lista. */
export function tiposDeDesligadas(desligadas: readonly string[]): Record<CategoriaComInterruptor, boolean> {
  return Object.fromEntries(TIPOS_AVISO.map((t) => [t.categoria, !desligadas.includes(t.categoria)])) as Record<CategoriaComInterruptor, boolean>;
}

/** E549: as preferências lidas pela página (no servidor) — a tela já nasce com o estado desenhado. */
export interface PreferenciasIniciais {
  desligadas: CategoriaComInterruptor[];
  canais: CanaisAviso & { temCelular?: boolean };
  equipe: boolean | null;
}

/** Interruptor ligado = categoria fora da lista de desligadas. */
export function categoriasDesligadasDe(ligadas: Record<CategoriaComInterruptor, boolean>): CategoriaComInterruptor[] {
  return TIPOS_AVISO.map((t) => t.categoria).filter((c) => !ligadas[c]);
}
