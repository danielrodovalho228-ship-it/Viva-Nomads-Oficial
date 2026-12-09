import type { ReactNode } from "react";
import type { ChavePasso } from "@/lib/vistoria/telas-exibicao";
import { EST } from "@/lib/vistoria/credenciamento-estilo";

/*
  E1372 — os desenhos da tela do credenciamento, copiados do mockup aprovado pelo Daniel
  (credenciamento-avaliador-mockup.html; ordem: a tela IDÊNTICA ao mockup). Traço, formas e cores tal como no mockup,
  só passados a JSX. Decorativos: o texto ao lado diz o que é (aria-hidden). Sem sombra, filtro nem gradiente.
*/

/** O topo: a casa com o selo verificado, a fita e a prancheta. */
export function DesenhoTopoCredenciamento({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true" focusable="false" data-desenho="credenciamento-topo">
      <ellipse cx="48" cy="86" rx="34" ry="5" fill="#e8e2d2" />
      <path d="M14 44 L34 28 L54 44 V74 a3 3 0 0 1 -3 3 H17 a3 3 0 0 1 -3 -3 Z" fill="#ffffff" stroke="#17323f" strokeWidth="2.5" />
      <path d="M10 46 L34 26 L58 46" fill="none" stroke="#0f766e" strokeWidth="5" strokeLinecap="round" />
      <rect x="28" y="58" width="12" height="19" rx="2" fill="#1d6fb8" />
      <circle cx="62" cy="34" r="13" fill="#f2a93b" stroke="#17323f" strokeWidth="2.5" />
      <path d="M56 34 l4.5 4.5 L69 29" fill="none" stroke="#17323f" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M58 45 l-2 8 6-3.5 L68 53 l-2-8" fill="#ef6f6c" stroke="#17323f" strokeWidth="2" strokeLinejoin="round" />
      <rect x="66" y="52" width="22" height="28" rx="3" fill="#ffffff" stroke="#17323f" strokeWidth="2.5" />
      <rect x="70" y="48" width="14" height="7" rx="3" fill="#9db4c0" stroke="#17323f" strokeWidth="2" />
      <path d="M71 63 h12 M71 69 h12 M71 75 h8" stroke="#5b7183" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/** O fundo suave de cada passo (o quadrado de 52 px do mockup). */
export const FUNDO_PASSO: Record<ChavePasso, string> = {
  identidade: "bg-[#e3f0ee]",
  experiencia: "bg-[#fdf3e0]",
  conduta: "bg-[#e8eff7]",
  relacoes: "bg-[#e5f4e9]",
  teste: "bg-[#fdeceb]",
};

const PASSOS: Record<ChavePasso, ReactNode> = {
  identidade: (
    <>
      <rect x="5" y="9" width="30" height="22" rx="4" fill="#fff" stroke="#17323f" strokeWidth="2.2" />
      <circle cx="14" cy="18" r="4" fill="#bcd9f5" stroke="#17323f" strokeWidth="2" />
      <path d="M8 28c1.2-3.4 3.4-5 6-5s4.8 1.6 6 5" fill="#bcd9f5" stroke="#17323f" strokeWidth="2" />
      <path d="M24 16h8M24 21h8M24 26h5" stroke="#0f766e" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  experiencia: (
    <>
      <circle cx="20" cy="15" r="8" fill="#f2a93b" stroke="#17323f" strokeWidth="2.2" />
      <path d="M20 11v4l3 2" stroke="#17323f" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M15 21 l-3 12 8-4 8 4-3-12" fill="#ef6f6c" stroke="#17323f" strokeWidth="2.2" strokeLinejoin="round" />
    </>
  ),
  conduta: (
    <>
      <path d="M11 5h16a3 3 0 0 1 3 3v24a3 3 0 0 1-3 3H11z" fill="#fff" stroke="#17323f" strokeWidth="2.2" />
      <path d="M11 5c4 3 8 3 10 0" fill="none" stroke="#17323f" strokeWidth="2.2" />
      <path d="M16 15h9M16 20h9M16 25h6" stroke="#1d6fb8" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M24 29l2.5 2.5L32 26" stroke="#2fa84f" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  relacoes: (
    <>
      <circle cx="14" cy="14" r="5.5" fill="#bcd9f5" stroke="#17323f" strokeWidth="2.2" />
      <circle cx="27" cy="14" r="5.5" fill="#f6cf8a" stroke="#17323f" strokeWidth="2.2" />
      <path d="M4 32c1-6 5-9 10-9 2.5 0 4.6.8 6.2 2.3M22 25.6C23.5 24 25.4 23 27 23c5 0 9 3 10 9" fill="none" stroke="#17323f" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  teste: (
    <>
      <rect x="9" y="7" width="22" height="28" rx="3" fill="#fff" stroke="#17323f" strokeWidth="2.2" />
      <rect x="15" y="4" width="10" height="6" rx="3" fill="#9db4c0" stroke="#17323f" strokeWidth="2" />
      <path d="M14 18l3 3 5-6" stroke="#2fa84f" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M23 27l1.6 3.2 3.5.5-2.5 2.4.6 3.5-3.2-1.7-3.2 1.7.6-3.5-2.5-2.4 3.5-.5z" fill="#f2a93b" stroke="#17323f" strokeWidth="1.6" transform="translate(-3 -6) scale(0.92)" />
    </>
  ),
};

/** O desenho de cada um dos 5 passos (34 px). */
export function DesenhoPasso({ chave }: { chave: ChavePasso }) {
  return (
    <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true" focusable="false" data-desenho={`passo-${chave}`}>
      {PASSOS[chave]}
    </svg>
  );
}

/** O triângulo da pendência (40 px). */
export function DesenhoAviso() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <path d="M20 5 L37 34 a3 3 0 0 1 -2.6 4.5 H5.6 A3 3 0 0 1 3 34 Z" fill="#f2a93b" stroke="#17323f" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M20 15v9" stroke="#17323f" strokeWidth="3" strokeLinecap="round" />
      <circle cx="20" cy="30" r="2" fill="#17323f" />
    </svg>
  );
}

/** A marca verde de cada requisito (15 px, no círculo de 26 px). */
export function DesenhoMarca() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M2.5 8.5l3.5 3.5 7-8" fill="none" stroke="#2fa84f" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** O "i" da nota do CNPJ (20 px). */
export function DesenhoInfo() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false" className={EST.linhaInfoIcone}>
      <circle cx="10" cy="10" r="8.5" fill="#e8eff7" stroke="#1d6fb8" strokeWidth="1.8" />
      <path d="M10 9v5" stroke="#1d6fb8" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="10" cy="5.8" r="1.4" fill="#1d6fb8" />
    </svg>
  );
}
