/*
  A6 — Conta › Notificações (mockup perfil-06): os textos dos dois cartões e as regras puras das preferências.
  Vocabulário da casa: "check-in, check-out e detalhes da reserva" do desenho vira conferência de entrada e saída e a
  estadia; "viagens e acomodações" vira imóveis mobiliados.
*/
import type { CategoriaComInterruptor } from "../../config/matriz-notificacoes.ts";
import { DICA_EMAIL } from "../../config/dica-email-notificacoes.ts";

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

export const TIPOS_AVISO: readonly { categoria: CategoriaComInterruptor; titulo: string; texto: string }[] = [
  { categoria: "mensagens", titulo: "Novas mensagens", texto: "Receba quando alguém te enviar uma mensagem" },
  { categoria: "lembretes", titulo: "Lembretes da estadia", texto: "Alertas sobre a conferência de entrada e de saída e os detalhes da estadia" },
  { categoria: "outros", titulo: "Novidades e dicas da Viva", texto: "Receba novidades, dicas e conteúdo sobre imóveis mobiliados" },
  // E264-B: os e-mails proativos (no máximo 1 por dia), com o descadastro de um clique em cada e-mail.
  { categoria: "sugestoes", titulo: "Sugestões e novidades", texto: "Imóveis novos para o seu pedido ou busca e pedidos que combinam com o seu imóvel" },
];

export const CANAIS_AVISO: readonly { canal: keyof CanaisAviso; titulo: string; texto: string }[] = [
  // E1310: o rótulo e a dica do E1161 (PR #4323), à letra — o interruptor grava notif_email, o mesmo que o notify() lê.
  { canal: "email", titulo: "Avisos por e-mail", texto: "Mensagens, perguntas de interessados, lembretes e atualizações dos seus pedidos. Decisões, contrato, pagamentos e avisos de segurança chegam sempre por e-mail. Ligado por padrão. Os avisos no app sempre aparecem." },
  { canal: "push", titulo: "Notificação no celular (push)", texto: "Receba notificações push no seu celular" },
  { canal: "whatsapp", titulo: "WhatsApp", texto: "Receba avisos e lembretes no WhatsApp" },
];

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
