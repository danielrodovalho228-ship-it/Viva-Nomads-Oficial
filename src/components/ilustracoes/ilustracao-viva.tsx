import type { ReactNode } from "react";
import type { NomeIlustracao } from "@/lib/ilustracoes/nomes";

/*
  E1370 (decisão do Daniel, 09/12; mockup amostras-ilustracoes-viva.html, aprovado tal como está): os desenhos próprios
  da Viva. SVG chapado, traço arredondado, o "chão" claro por baixo de cada desenho, com a paleta das amostras — o teal
  dominante e os pequenos acentos azul, laranja e coral (decisão do Gerente, 09/12: ganha o mockup aprovado). Cada cor é
  um token ilustra-* de globals.css, que só vale aqui. Sem sombra (Prompt 45). Decorativos: o texto ao lado diz o que é
  (aria-hidden). Filtros, chips, menus e painéis seguem com os ícones de linha (lucide-react).
*/

const CHAO = "fill-ilustra-chao";
const PAPEL = "fill-ilustra-papel";
const TEAL = "fill-ilustra-teal";
const TEAL_CLARO = "fill-ilustra-teal-claro";
const TINTA = "fill-ilustra-tinta";
const AZUL = "fill-ilustra-azul";
const AZUL_CLARO = "fill-ilustra-azul-claro";
const LARANJA = "fill-ilustra-laranja";
const CORAL = "fill-ilustra-coral";
const VERDE = "fill-ilustra-verde";
const TRACO = "stroke-ilustra-teal";
const TRACO_TINTA = "stroke-ilustra-tinta";
const TRACO_LINHA = "stroke-ilustra-linha";

/** A casa da família (corpo, telhado e porta azul), deslocada em x. */
function casa(dx = 0): ReactNode {
  return (
    <>
      <path d={`M${28 + dx} 46 L${60 + dx} 20 L${92 + dx} 46 V78 a4 4 0 0 1 -4 4 H${32 + dx} a4 4 0 0 1 -4 -4 Z`} className={`${PAPEL} ${TRACO}`} strokeWidth={3} />
      <path d={`M${22 + dx} 48 L${60 + dx} 16 L${98 + dx} 48`} fill="none" className={TRACO} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      <rect x={52 + dx} y={58} width={16} height={24} rx={3} className={AZUL} />
    </>
  );
}

/** Uma folha de papel com linhas cinza-azuladas. */
function folha(x: number, y: number, w: number, h: number, linhas: number[]): ReactNode {
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx={5} className={`${PAPEL} ${TRACO_TINTA}`} strokeWidth={3} />
      {linhas.map((ly, i) => (
        <line key={ly} x1={x + 9} y1={ly} x2={x + w - (i === linhas.length - 1 ? 18 : 9)} y2={ly} className={TRACO_LINHA} strokeWidth={4} strokeLinecap="round" />
      ))}
    </>
  );
}

const DESENHOS: Record<NomeIlustracao, ReactNode> = {
  busca: (
    <>
      <ellipse cx={60} cy={82} rx={34} ry={5} className={CHAO} />
      {casa()}
      <circle cx={82} cy={58} r={13} className={`${AZUL_CLARO} ${TRACO_TINTA}`} strokeWidth={3} />
      <line x1={91} y1={67} x2={102} y2={78} className={TRACO_TINTA} strokeWidth={5} strokeLinecap="round" />
    </>
  ),
  anunciar: (
    <>
      <ellipse cx={56} cy={82} rx={32} ry={5} className={CHAO} />
      {casa(-2)}
      <circle cx={92} cy={66} r={13} className={VERDE} />
      <path d="M92 59 v14 M85 66 h14" fill="none" className="stroke-white" strokeWidth={4} strokeLinecap="round" />
    </>
  ),
  contrato: (
    <>
      <ellipse cx={60} cy={82} rx={30} ry={5} className={CHAO} />
      {folha(38, 10, 44, 66, [28, 40, 52])}
      <path d="M70 66 l14 -14 l6 6 l-14 14 l-8 2 z" className={`${LARANJA} ${TRACO_TINTA}`} strokeWidth={2.5} strokeLinejoin="round" />
      <circle cx={50} cy={66} r={7} className={CORAL} />
    </>
  ),
  seguranca: (
    <>
      <ellipse cx={60} cy={82} rx={28} ry={5} className={CHAO} />
      <path d="M60 10 L88 20 V46 c0 18 -12 28 -28 34 C44 74 32 64 32 46 V20 Z" className={TEAL} />
      <path d="M60 17 L81 24 V46 c0 14 -9 22 -21 27 C48 68 39 60 39 46 V24 Z" className={TEAL_CLARO} />
      <path d="M49 45 l8 8 l15 -16" fill="none" className="stroke-white" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  conversa: (
    <>
      <ellipse cx={60} cy={82} rx={30} ry={5} className={CHAO} />
      <path d="M28 18 h64 a8 8 0 0 1 8 8 v26 a8 8 0 0 1 -8 8 H58 L40 76 v-16 h-12 a8 8 0 0 1 -8 -8 V26 a8 8 0 0 1 8 -8 z" className={AZUL} />
      <circle cx={42} cy={39} r={5} className="fill-white" />
      <circle cx={60} cy={39} r={5} className="fill-white" />
      <circle cx={78} cy={39} r={5} className="fill-white" />
    </>
  ),
  chaves: (
    <>
      <ellipse cx={58} cy={82} rx={32} ry={5} className={CHAO} />
      <path d="M30 84 V44 a28 28 0 0 1 56 0 V84" fill="none" className="stroke-ilustra-azul" strokeWidth={6} />
      <circle cx={58} cy={46} r={13} className={`${LARANJA} ${TRACO_TINTA}`} strokeWidth={3} />
      <rect x={54} y={52} width={8} height={20} rx={4} className={`${LARANJA} ${TRACO_TINTA}`} strokeWidth={3} />
      <circle cx={95} cy={26} r={10} className={CORAL} />
      <path d="M90 26 l4 4 l7 -8" fill="none" className="stroke-white" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  checklist: (
    <>
      <ellipse cx={60} cy={82} rx={30} ry={5} className={CHAO} />
      <rect x={40} y={12} width={40} height={64} rx={6} className={TEAL} />
      <rect x={46} y={20} width={28} height={48} rx={3} className={PAPEL} />
      <rect x={52} y={8} width={16} height={10} rx={4} className={TINTA} />
      <path d="M52 44 l6 6 l11 -12" fill="none" className="stroke-ilustra-verde" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <line x1={52} y1={60} x2={68} y2={60} className={TRACO_LINHA} strokeWidth={4} strokeLinecap="round" />
    </>
  ),
  escolha: (
    <>
      <ellipse cx={60} cy={82} rx={40} ry={5} className={CHAO} />
      <rect x={12} y={30} width={28} height={42} rx={5} className={`${PAPEL} ${TRACO_LINHA}`} strokeWidth={3} />
      <circle cx={26} cy={44} r={6} className={AZUL_CLARO} />
      <path d="M18 64 a8 8 0 0 1 16 0" className={AZUL_CLARO} />
      <rect x={80} y={30} width={28} height={42} rx={5} className={`${PAPEL} ${TRACO_LINHA}`} strokeWidth={3} />
      <circle cx={94} cy={44} r={6} className={AZUL_CLARO} />
      <path d="M86 64 a8 8 0 0 1 16 0" className={AZUL_CLARO} />
      <rect x={44} y={20} width={32} height={54} rx={6} className={TEAL} />
      <circle cx={60} cy={38} r={8} className={LARANJA} />
      <path d="M50 62 a10 10 0 0 1 20 0" className={PAPEL} />
      <circle cx={74} cy={20} r={10} className={VERDE} />
      <path d="M69 20 l4 4 l7 -8" fill="none" className="stroke-white" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  criterios: (
    <>
      <ellipse cx={60} cy={82} rx={30} ry={5} className={CHAO} />
      <line x1={60} y1={20} x2={60} y2={74} className={TRACO_TINTA} strokeWidth={4} strokeLinecap="round" />
      <rect x={44} y={72} width={32} height={7} rx={3} className={TEAL} />
      <line x1={28} y1={28} x2={92} y2={28} className={TRACO} strokeWidth={5} strokeLinecap="round" />
      <circle cx={60} cy={20} r={6} className={LARANJA} />
      <path d="M28 28 L18 52 M28 28 L38 52 M92 28 L82 52 M92 28 L102 52" fill="none" className={TRACO_TINTA} strokeWidth={2.5} strokeLinecap="round" />
      <path d="M14 52 h28 a14 9 0 0 1 -28 0 z" className={AZUL} />
      <path d="M78 52 h28 a14 9 0 0 1 -28 0 z" className={AZUL} />
    </>
  ),
  // E1374 fornada 1: a placa de duas setas num caminho que acaba no pino — a página que não se encontrou (404).
  caminho: (
    <>
      <ellipse cx={60} cy={82} rx={40} ry={5} className={CHAO} />
      <path d="M20 80 C38 68 62 74 78 64 C88 58 92 52 98 48" fill="none" className={TRACO_LINHA} strokeWidth={4} strokeLinecap="round" strokeDasharray="1 9" />
      <line x1={48} y1={20} x2={48} y2={80} className={TRACO_TINTA} strokeWidth={4} strokeLinecap="round" />
      <path d="M32 18 H66 L74 25 L66 32 H32 a3 3 0 0 1 -3 -3 V21 a3 3 0 0 1 3 -3 Z" className={TEAL} />
      <path d="M64 38 H30 L22 45 L30 52 H64 a3 3 0 0 0 3 -3 V41 a3 3 0 0 0 -3 -3 Z" className={LARANJA} />
      <path d="M98 20 c-7 0 -12 5 -12 11 c0 8 12 18 12 18 s12 -10 12 -18 c0 -6 -5 -11 -12 -11 Z" className={CORAL} />
      <circle cx={98} cy={31} r={4} className="fill-white" />
    </>
  ),
  // E1374 fornada 1: a casa da família com o martelo encostado e o cone de obra — algo falhou e está a ser arrumado (erro).
  reparo: (
    <>
      <ellipse cx={60} cy={82} rx={44} ry={5} className={CHAO} />
      {casa(-16)}
      <line x1={82} y1={80} x2={93} y2={52} className={TRACO_TINTA} strokeWidth={5} strokeLinecap="round" />
      <rect x={85} y={43} width={20} height={9} rx={2} transform="rotate(22 95 47.5)" className={LARANJA} />
      <path d="M98 80 L105 58 L112 80 Z" className={CORAL} />
      <line x1={101} y1={70} x2={109} y2={70} className="stroke-white" strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  // E1374 fornada 2: o envelope fechado com o visto verde — recebido, confirmado, enviado.
  confirmado: (
    <>
      <ellipse cx={58} cy={82} rx={36} ry={5} className={CHAO} />
      <rect x={24} y={30} width={62} height={44} rx={5} className={`${PAPEL} ${TRACO}`} strokeWidth={3} />
      <path d="M26 33 L55 55 L84 33" fill="none" className={TRACO} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M26 72 L46 54 M84 72 L64 54" fill="none" className={TRACO_LINHA} strokeWidth={3} strokeLinecap="round" />
      <circle cx={88} cy={30} r={14} className={VERDE} />
      <path d="M81 30 l5 5 l9 -10" fill="none" className="stroke-white" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={16} cy={40} r={3} className={LARANJA} />
      <circle cx={104} cy={58} r={3} className={CORAL} />
    </>
  ),
  // E1374 fornada 3: os prédios da cidade, a casa da família e o alfinete coral — ainda não há imóvel neste lugar.
  cidade: (
    <>
      <ellipse cx={60} cy={82} rx={46} ry={5} className={CHAO} />
      <rect x={14} y={36} width={24} height={46} rx={3} className={`${PAPEL} ${TRACO}`} strokeWidth={3} />
      <rect x={20} y={44} width={5} height={6} rx={1} className={AZUL_CLARO} />
      <rect x={28} y={44} width={5} height={6} rx={1} className={AZUL_CLARO} />
      <rect x={20} y={56} width={5} height={6} rx={1} className={AZUL_CLARO} />
      <rect x={28} y={56} width={5} height={6} rx={1} className={AZUL_CLARO} />
      <rect x={42} y={20} width={26} height={62} rx={3} className={TEAL} />
      <rect x={48} y={28} width={5} height={6} rx={1} className={TEAL_CLARO} />
      <rect x={57} y={28} width={5} height={6} rx={1} className={TEAL_CLARO} />
      <rect x={48} y={40} width={5} height={6} rx={1} className={TEAL_CLARO} />
      <rect x={57} y={40} width={5} height={6} rx={1} className={TEAL_CLARO} />
      <rect x={48} y={52} width={5} height={6} rx={1} className={TEAL_CLARO} />
      <rect x={57} y={52} width={5} height={6} rx={1} className={TEAL_CLARO} />
      <path d="M74 60 L88 48 L102 60 V79 a3 3 0 0 1 -3 3 H77 a3 3 0 0 1 -3 -3 Z" className={`${PAPEL} ${TRACO}`} strokeWidth={3} />
      <path d="M70 62 L88 46 L106 62" fill="none" className={TRACO} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <rect x={84} y={68} width={8} height={14} rx={2} className={AZUL} />
      <path d="M88 8 c-6 0 -10 4 -10 9 c0 7 10 15 10 15 s10 -8 10 -15 c0 -5 -4 -9 -10 -9 Z" className={CORAL} />
      <circle cx={88} cy={17} r={3.5} className="fill-white" />
      <circle cx={108} cy={40} r={3} className={LARANJA} />
    </>
  ),
  // E1374 fornada 4: a nota teal, a pilha de moedas e a seta verde de receber — o dinheiro chega direto à conta.
  dinheiro: (
    <>
      <ellipse cx={60} cy={82} rx={42} ry={5} className={CHAO} />
      <rect x={14} y={30} width={62} height={38} rx={5} className={TEAL} />
      <rect x={20} y={36} width={50} height={26} rx={3} fill="none" className="stroke-ilustra-teal-claro" strokeWidth={3} />
      <circle cx={45} cy={49} r={8} className={TEAL_CLARO} />
      <circle cx={27} cy={49} r={2.5} className="fill-white" />
      <circle cx={63} cy={49} r={2.5} className="fill-white" />
      <ellipse cx={92} cy={74} rx={14} ry={5} className={`${LARANJA} ${TRACO_TINTA}`} strokeWidth={2.5} />
      <ellipse cx={92} cy={66} rx={14} ry={5} className={`${LARANJA} ${TRACO_TINTA}`} strokeWidth={2.5} />
      <ellipse cx={92} cy={58} rx={14} ry={5} className={`${LARANJA} ${TRACO_TINTA}`} strokeWidth={2.5} />
      <circle cx={96} cy={24} r={12} className={VERDE} />
      <path d="M96 17 v13 M90 25 l6 6 l6 -6" fill="none" className="stroke-white" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={10} cy={22} r={3} className={CORAL} />
    </>
  ),
  // E1374 fornada 6: o calendário de argolas com o dia marcado e o visto verde — visitas e horários combinados.
  agenda: (
    <>
      <ellipse cx={60} cy={82} rx={36} ry={5} className={CHAO} />
      <rect x={26} y={18} width={64} height={58} rx={6} className={`${PAPEL} ${TRACO_TINTA}`} strokeWidth={3} />
      <path d="M27.5 34 V24 a4.5 4.5 0 0 1 4.5 -4.5 H84 a4.5 4.5 0 0 1 4.5 4.5 V34 Z" className={TEAL} />
      <rect x={40} y={11} width={6} height={14} rx={3} className={TINTA} />
      <rect x={70} y={11} width={6} height={14} rx={3} className={TINTA} />
      <rect x={35} y={42} width={9} height={7} rx={2} className={AZUL_CLARO} />
      <rect x={49} y={42} width={9} height={7} rx={2} className={AZUL_CLARO} />
      <rect x={63} y={42} width={9} height={7} rx={2} className={AZUL_CLARO} />
      <rect x={35} y={55} width={9} height={7} rx={2} className={AZUL_CLARO} />
      <rect x={49} y={55} width={9} height={7} rx={2} className={CORAL} />
      <rect x={35} y={66} width={9} height={5} rx={2} className={AZUL_CLARO} />
      <circle cx={92} cy={64} r={13} className={VERDE} />
      <path d="M85 64 l5 5 l9 -10" fill="none" className="stroke-white" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  // E1374 fornada 6: a caixa de ferramentas laranja com a chave teal por cima — pedidos de manutenção e de serviço.
  manutencao: (
    <>
      <ellipse cx={60} cy={82} rx={40} ry={5} className={CHAO} />
      <path d="M46 40 V32 a4 4 0 0 1 4 -4 H70 a4 4 0 0 1 4 4 V40" fill="none" className={TRACO_TINTA} strokeWidth={4} strokeLinecap="round" />
      <rect x={24} y={40} width={72} height={38} rx={6} className={LARANJA} />
      <rect x={24} y={52} width={72} height={6} className="fill-ilustra-tinta" />
      <rect x={54} y={49} width={12} height={12} rx={3} className={`${PAPEL} ${TRACO_TINTA}`} strokeWidth={2.5} />
      <line x1={30} y1={24} x2={62} y2={10} className={TRACO} strokeWidth={6} strokeLinecap="round" />
      <path d="M66 4 a8 8 0 1 0 4 12 l-5 -2 l-1 -5 Z" className={TEAL} />
      <circle cx={104} cy={30} r={4} className={CORAL} />
      <circle cx={14} cy={36} r={3} className={VERDE} />
    </>
  ),
  // E1374 fornada 6: o sino teal com o badalo laranja, as ondas do toque e o ponto coral — os avisos.
  avisos: (
    <>
      <ellipse cx={60} cy={82} rx={30} ry={5} className={CHAO} />
      <path d="M60 14 c-14 0 -22 10 -22 24 v14 l-8 10 h60 l-8 -10 v-14 c0 -14 -8 -24 -22 -24 Z" className={TEAL} />
      <path d="M60 22 c-9 0 -14 7 -14 16 v12" fill="none" className="stroke-ilustra-teal-claro" strokeWidth={4} strokeLinecap="round" />
      <rect x={56} y={7} width={8} height={9} rx={4} className={TINTA} />
      <circle cx={60} cy={70} r={7} className={LARANJA} />
      <path d="M24 30 c-4 6 -4 14 0 20 M96 30 c4 6 4 14 0 20" fill="none" className={TRACO_LINHA} strokeWidth={4} strokeLinecap="round" />
      <circle cx={80} cy={20} r={9} className={CORAL} />
      <circle cx={80} cy={20} r={3} className="fill-white" />
    </>
  ),
  favoritos: (
    <>
      <circle cx={160} cy={26} r={13} className={LARANJA} />
      <ellipse cx={95} cy={128} rx={58} ry={7} className={CHAO} />
      <path d="M45 72 L95 30 L145 72 V122 a5 5 0 0 1 -5 5 H50 a5 5 0 0 1 -5 -5 Z" className={`${PAPEL} ${TRACO}`} strokeWidth={4} />
      <path d="M36 74 L95 22 L154 74" fill="none" className={TRACO} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
      <rect x={84} y={92} width={22} height={35} rx={4} className={AZUL} />
      <rect x={56} y={76} width={16} height={16} rx={3} className={AZUL_CLARO} />
      {/* O coração e a planta no lugar e na cor das amostras; o contorno redesenhado para ler como coração e folhas. */}
      <path d="M118 62 C106 54 103 47 107 42 C111 37 117 39 118 43 C119 39 125 37 129 42 C133 47 130 54 118 62 Z" className={CORAL} />
      <path d="M30 127 v-16" fill="none" className="stroke-ilustra-verde" strokeWidth={4} strokeLinecap="round" />
      <path d="M30 117 C24 117 20 113 20 107 C26 107 30 111 30 117 Z M30 113 C36 113 40 109 40 103 C34 103 30 107 30 113 Z" className={VERDE} />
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
