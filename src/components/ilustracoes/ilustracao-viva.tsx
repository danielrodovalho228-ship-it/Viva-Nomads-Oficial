import type { ReactNode } from "react";
import type { NomeIlustracao } from "@/lib/ilustracoes/nomes";

/*
  E1370 (decisão do Daniel, 09/12; mockup amostras-ilustracoes-viva.html): os desenhos próprios da Viva. SVG chapado,
  traço arredondado, o "chão" claro por baixo de cada desenho, só com os verdes da casa (tokens de globals.css: nenhuma
  cor escrita à mão) e sem sombra (Prompt 45). Decorativos: o texto ao lado diz o que é (aria-hidden).
  Usados na Central de Ajuda, nos estados vazios (Favoritos) e nos passos "Como funciona". Filtros, chips, menus e
  painéis seguem com os ícones de linha (lucide-react).
*/

const CHAO = "fill-sage-200";
const CLARO = "fill-white";
const LUZ = "fill-blue-200";
const REALCE = "fill-blue-300";
const MEDIO = "fill-sage";
const FORTE = "fill-forest";
const ESCURO = "fill-forest-700";
const TRACO = "stroke-forest";
const TRACO_ESCURO = "stroke-forest-700";

/** A casa da família (corpo, telhado e porta), deslocada em x. */
function casa(dx = 0): ReactNode {
  return (
    <>
      <path d={`M${28 + dx} 46 L${60 + dx} 20 L${92 + dx} 46 V78 a4 4 0 0 1 -4 4 H${32 + dx} a4 4 0 0 1 -4 -4 Z`} className={`${CLARO} ${TRACO}`} strokeWidth={3} />
      <path d={`M${22 + dx} 48 L${60 + dx} 16 L${98 + dx} 48`} fill="none" className={TRACO} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      <rect x={52 + dx} y={58} width={16} height={24} rx={3} className={MEDIO} />
    </>
  );
}

/** Uma folha de papel com linhas. */
function folha(x: number, y: number, w: number, h: number, linhas: number[]): ReactNode {
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx={5} className={`${CLARO} ${TRACO_ESCURO}`} strokeWidth={3} />
      {linhas.map((ly, i) => (
        <line key={ly} x1={x + 9} y1={ly} x2={x + w - (i === linhas.length - 1 ? 18 : 9)} y2={ly} className="stroke-blue-300" strokeWidth={4} strokeLinecap="round" />
      ))}
    </>
  );
}

const DESENHOS: Record<NomeIlustracao, ReactNode> = {
  busca: (
    <>
      <ellipse cx={60} cy={82} rx={34} ry={5} className={CHAO} />
      {casa(-4)}
      <circle cx={84} cy={58} r={13} className={`${LUZ} ${TRACO_ESCURO}`} strokeWidth={3} />
      <line x1={93} y1={67} x2={104} y2={78} className={TRACO_ESCURO} strokeWidth={5} strokeLinecap="round" />
    </>
  ),
  anunciar: (
    <>
      <ellipse cx={58} cy={82} rx={34} ry={5} className={CHAO} />
      {casa(-4)}
      <circle cx={92} cy={64} r={13} className={REALCE} />
      <path d="M92 57 v14 M85 64 h14" fill="none" className="stroke-white" strokeWidth={4} strokeLinecap="round" />
    </>
  ),
  contrato: (
    <>
      <ellipse cx={60} cy={82} rx={30} ry={5} className={CHAO} />
      {folha(38, 10, 44, 66, [28, 40, 52])}
      <circle cx={50} cy={65} r={7} className={FORTE} />
      <path d="M70 68 l16 -16 l6 6 l-16 16 l-8 2 z" className={`${REALCE} ${TRACO_ESCURO}`} strokeWidth={2.5} strokeLinejoin="round" />
    </>
  ),
  seguranca: (
    <>
      <ellipse cx={60} cy={82} rx={28} ry={5} className={CHAO} />
      <path d="M60 10 L88 20 V46 c0 18 -12 28 -28 34 C44 74 32 64 32 46 V20 Z" className={FORTE} />
      <path d="M60 17 L81 24 V46 c0 14 -9 22 -21 27 C48 68 39 60 39 46 V24 Z" className={MEDIO} />
      <path d="M49 45 l8 8 l15 -16" fill="none" className="stroke-white" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  conversa: (
    <>
      <ellipse cx={60} cy={82} rx={30} ry={5} className={CHAO} />
      <rect x={18} y={14} width={70} height={42} rx={12} className={FORTE} />
      <path d="M34 54 L32 70 L50 54 Z" className={FORTE} />
      <circle cx={38} cy={35} r={5} className={CLARO} />
      <circle cx={53} cy={35} r={5} className={CLARO} />
      <circle cx={68} cy={35} r={5} className={CLARO} />
      <rect x={66} y={46} width={38} height={24} rx={8} className={`${LUZ} ${TRACO_ESCURO}`} strokeWidth={3} />
      <path d="M92 68 L96 78 L84 70" className={`${LUZ} ${TRACO_ESCURO}`} strokeWidth={3} strokeLinejoin="round" />
      <line x1={75} y1={58} x2={95} y2={58} className={TRACO_ESCURO} strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  chaves: (
    <>
      <ellipse cx={60} cy={82} rx={32} ry={5} className={CHAO} />
      {folha(24, 12, 40, 58, [28, 40, 52])}
      <circle cx={82} cy={40} r={14} className={`${REALCE} ${TRACO_ESCURO}`} strokeWidth={3} />
      <circle cx={82} cy={36} r={4} className={CLARO} />
      <rect x={78} y={52} width={8} height={28} rx={3} className={`${REALCE} ${TRACO_ESCURO}`} strokeWidth={2.5} />
      <rect x={86} y={66} width={8} height={5} rx={1} className={ESCURO} />
      <rect x={86} y={74} width={6} height={4} rx={1} className={ESCURO} />
    </>
  ),
  checklist: (
    <>
      <ellipse cx={60} cy={82} rx={30} ry={5} className={CHAO} />
      <rect x={40} y={12} width={40} height={64} rx={6} className={FORTE} />
      <rect x={46} y={20} width={28} height={48} rx={3} className={CLARO} />
      <rect x={52} y={8} width={16} height={10} rx={4} className={ESCURO} />
      <path d="M52 40 l6 6 l11 -12" fill="none" className="stroke-blue-300" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <line x1={52} y1={58} x2={68} y2={58} className="stroke-blue-300" strokeWidth={4} strokeLinecap="round" />
    </>
  ),
  escolha: (
    <>
      <ellipse cx={60} cy={82} rx={40} ry={5} className={CHAO} />
      <rect x={12} y={30} width={28} height={42} rx={5} className={`${CLARO} ${TRACO}`} strokeWidth={3} />
      <circle cx={26} cy={44} r={6} className={LUZ} />
      <path d="M18 64 a8 8 0 0 1 16 0" className={LUZ} />
      <rect x={80} y={30} width={28} height={42} rx={5} className={`${CLARO} ${TRACO}`} strokeWidth={3} />
      <circle cx={94} cy={44} r={6} className={LUZ} />
      <path d="M86 64 a8 8 0 0 1 16 0" className={LUZ} />
      <rect x={44} y={20} width={32} height={54} rx={6} className={FORTE} />
      <circle cx={60} cy={38} r={8} className={CLARO} />
      <path d="M50 62 a10 10 0 0 1 20 0" className={CLARO} />
      <circle cx={74} cy={20} r={10} className={REALCE} />
      <path d="M69 20 l4 4 l7 -8" fill="none" className="stroke-white" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  criterios: (
    <>
      <ellipse cx={60} cy={82} rx={30} ry={5} className={CHAO} />
      <line x1={60} y1={20} x2={60} y2={74} className={TRACO_ESCURO} strokeWidth={4} strokeLinecap="round" />
      <rect x={44} y={72} width={32} height={7} rx={3} className={FORTE} />
      <line x1={28} y1={28} x2={92} y2={28} className={TRACO_ESCURO} strokeWidth={4} strokeLinecap="round" />
      <circle cx={60} cy={20} r={6} className={REALCE} />
      <path d="M28 28 L18 52 M28 28 L38 52 M92 28 L82 52 M92 28 L102 52" fill="none" className={TRACO} strokeWidth={2.5} strokeLinecap="round" />
      <path d="M14 52 h28 a14 9 0 0 1 -28 0 z" className={MEDIO} />
      <path d="M78 52 h28 a14 9 0 0 1 -28 0 z" className={MEDIO} />
    </>
  ),
  favoritos: (
    <>
      <circle cx={160} cy={26} r={13} className={LUZ} />
      <ellipse cx={95} cy={128} rx={58} ry={7} className={CHAO} />
      <path d="M45 72 L95 30 L145 72 V122 a5 5 0 0 1 -5 5 H50 a5 5 0 0 1 -5 -5 Z" className={`${CLARO} ${TRACO}`} strokeWidth={4} />
      <path d="M36 74 L95 22 L154 74" fill="none" className={TRACO} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
      <rect x={84} y={92} width={22} height={35} rx={4} className={MEDIO} />
      <rect x={56} y={78} width={16} height={16} rx={3} className={LUZ} />
      <rect x={118} y={78} width={16} height={16} rx={3} className={LUZ} />
      <path d="M95 76 C81 66 77 58 83 52 C88 47 94 50 95 54 C96 50 102 47 107 52 C113 58 109 66 95 76 Z" className={REALCE} />
      <path d="M28 127 v-16 M28 117 c-6 -1 -9 -5 -9 -10 c6 1 9 5 9 10 z M28 117 c6 -1 9 -5 9 -10 c-6 1 -9 5 -9 10 z" fill="none" className="stroke-blue-300" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
};

/** Um desenho da Viva. O tamanho vem de fora (className); o desenho é decorativo. */
export function IlustracaoViva({ nome, className }: { nome: NomeIlustracao; className?: string }) {
  return (
    <svg viewBox={nome === "favoritos" ? "0 0 190 140" : "0 0 120 90"} className={className} aria-hidden="true" focusable="false" data-ilustracao={nome}>
      {DESENHOS[nome]}
    </svg>
  );
}
