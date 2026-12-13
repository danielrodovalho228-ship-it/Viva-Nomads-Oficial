/*
  Minha conta F4 (E1464; mockup minha-conta, telas 16 e 17) — o peso do pet, a validade da carteira de vacinação e o
  estado da vacina. PURO: o servidor valida com estas funções e as duas telas (a do morador e a ficha que o dono vê na
  candidatura) leem o mesmo estado.
  Regras:
    • "Vacinação em dia" só com a foto da carteira E a validade informada ainda a valer (o último dia vale).
    • A menos de 30 dias do fim, a tela avisa para atualizar a foto (aviso na própria conta; nenhum e-mail nem push novo).
    • Validade passada = "Carteira vencida", mesmo que a ficha diga "vacinas em dia".
    • Sem carteira, a declaração da ficha aparece como declaração ("segundo a ficha"), nunca como "em dia".
    • A validade é informada pelo morador: o dono lê isso dito, e confere na foto (só aparece aos outros o que existe).
  Roda: node --test --experimental-strip-types src/lib/anuncio/ficha-pet-vacina.test.ts
*/
import { ROTULO_ESPECIE, type EspeciePet, type PortePet } from "./pets-regras.ts";
import { PORTE_CURTO } from "./ficha-pet-dono.ts";

export const DIAS_AVISO_VALIDADE = 30;
export const PESO_MAX_PET_KG = 150;
/** Mockup tela 16: com o "Você tem pet?" ligado e nenhum pet ainda. */
export const TEXTO_PETS_VAZIO = "Sem pets? Esta área fica vazia e nada muda para você. Os anúncios dizem nas regras se aceitam pets, o porte e o máximo.";
export const TEXTO_VALIDADE_PARA_O_DONO = "A validade é informada pelo morador. Confira na foto da carteira.";

export type ChaveVacinacao = "valida" | "a_vencer" | "vencida" | "sem_validade" | "declarada" | "pendente";

export interface EstadoVacinacao {
  chave: ChaveVacinacao;
  rotulo: string;
  detalhe: string;
  aviso: string | null;
  /** Só "em dia" de verdade (carteira com validade a valer). */
  ok: boolean;
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DATA_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "2027-03-31" → Date UTC à meia-noite, só se a data existir de verdade. */
function dataReal(iso: unknown): Date | null {
  if (typeof iso !== "string") return null;
  const m = DATA_RE.exec(iso);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  // Dia fora do mês (30/02, 00/03) rola para outro mês: conferir ano e mês basta.
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 ? d : null;
}

const DIA_MS = 86_400_000;

/** "março de 2027". Data inválida → "". */
export function mesAnoPet(iso: string | null | undefined): string {
  const d = dataReal(iso);
  return d ? `${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}` : "";
}

export function estadoVacinacao(p: { vacinasEmDia: boolean; temCarteira: boolean; validaAte: string | null; hoje: string }): EstadoVacinacao {
  const semFoto = "Sem foto da carteira";
  if (!p.temCarteira) {
    return p.vacinasEmDia
      ? { chave: "declarada", rotulo: "Vacinas em dia, segundo a ficha", detalhe: semFoto, aviso: "Envie a foto da carteira de vacinação.", ok: false }
      : { chave: "pendente", rotulo: "Vacinas pendentes", detalhe: semFoto, aviso: null, ok: false };
  }
  const fim = dataReal(p.validaAte);
  const hoje = dataReal(p.hoje);
  if (!fim || !hoje) return { chave: "sem_validade", rotulo: "Carteira enviada", detalhe: "Validade não informada", aviso: "Informe até quando a carteira vale.", ok: false };
  const quando = mesAnoPet(p.validaAte);
  const dias = Math.round((fim.getTime() - hoje.getTime()) / DIA_MS);
  if (dias < 0) return { chave: "vencida", rotulo: "Carteira vencida", detalhe: `A validade terminou em ${quando}`, aviso: "Envie a foto da carteira atualizada.", ok: false };
  const detalhe = `Carteira válida até ${quando}`;
  if (dias <= DIAS_AVISO_VALIDADE) {
    return { chave: "a_vencer", rotulo: "Vacinação em dia", detalhe, aviso: "A validade da carteira está chegando ao fim. Atualize a foto da carteira.", ok: true };
  }
  return { chave: "valida", rotulo: "Vacinação em dia", detalhe, aviso: null, ok: true };
}

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const pesoBR = (kg: number) => `${String(kg).replace(".", ",")} kg`;

/** "Cão · porte pequeno · 6 kg" (sem peso, sem o último pedaço). */
export function linhaDoPet(p: { especie: EspeciePet; porte: PortePet; pesoKg: number | null }): string {
  const partes = [maiuscula(ROTULO_ESPECIE[p.especie]), `porte ${PORTE_CURTO[p.porte]}`];
  if (p.pesoKg != null) partes.push(pesoBR(p.pesoKg));
  return partes.join(" · ");
}

/** Peso opcional: vazio = null; de 0,1 a 150 kg, arredondado a uma casa. Aceita "4,5". */
export function validarPesoPet(v: unknown): { ok: true; pesoKg: number | null } | { ok: false; error: string } {
  if (v == null || v === "") return { ok: true, pesoKg: null };
  const erro = { ok: false as const, error: `Peso em kg, de 0,1 a ${PESO_MAX_PET_KG}.` };
  let n: number;
  if (typeof v === "number") n = v;
  else if (typeof v === "string" && /^\d{1,3}([.,]\d{1,2})?$/.test(v.trim())) n = Number(v.trim().replace(",", "."));
  else return erro;
  const kg = Math.round(n * 10) / 10;
  if (!Number.isFinite(kg) || kg < 0.1 || kg > PESO_MAX_PET_KG) return erro;
  return { ok: true, pesoKg: kg };
}

/** Validade da carteira: vazio limpa; data real, até 2 anos para trás e 3 para a frente de hoje. */
export function validarValidadeCarteira(v: unknown, hoje: string): { ok: true; validaAte: string | null } | { ok: false; error: string } {
  if (v == null || v === "") return { ok: true, validaAte: null };
  const d = dataReal(v);
  const h = dataReal(hoje);
  const erro = { ok: false as const, error: "Informe uma data válida para a validade da carteira." };
  if (!d || !h) return erro;
  const min = Date.UTC(h.getUTCFullYear() - 2, h.getUTCMonth(), h.getUTCDate());
  const max = Date.UTC(h.getUTCFullYear() + 3, h.getUTCMonth(), h.getUTCDate());
  if (d.getTime() < min || d.getTime() > max) return erro;
  return { ok: true, validaAte: v as string };
}
