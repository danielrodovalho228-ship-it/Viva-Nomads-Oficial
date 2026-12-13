import type { ReactNode, SVGProps } from "react";
import type { LucideIcon } from "lucide-react";

/*
  E1454 fatia 1 — os DESENHOS novos do mockup aprovado da página do anúncio ("melhoria: ícones novos"). O traço é o do
  mockup (linha arredondada, 24×24); a cor e o tamanho vêm da classe de quem usa, como os da lucide. Cada um leva
  data-icone="mockup-…" (a trava confere qual ícone foi desenhado). Sem dependência de outros ícones: o cartão de preço
  usa o relógio sem puxar o mapa das comodidades.
*/

type PropsIcone = SVGProps<SVGSVGElement> & { strokeWidth?: number };

function desenho(nome: string, corpo: ReactNode) {
  function Icone({ strokeWidth = 1.8, ...props }: PropsIcone) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        data-icone={`mockup-${nome}`}
        {...props}
      >
        {corpo}
      </svg>
    );
  }
  Icone.displayName = `IconeMockup(${nome})`;
  return Icone as unknown as LucideIcon;
}

export const IconeMobiliado = desenho(
  "mobiliado",
  <>
    <path d="M5 11V8.5A2.5 2.5 0 0 1 7.5 6h9A2.5 2.5 0 0 1 19 8.5V11" />
    <path d="M3 13.5A2.5 2.5 0 0 1 7.5 12h9a2.5 2.5 0 0 1 4.5 1.5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <path d="M5 19v1.5M19 19v1.5" />
  </>,
);
export const IconeMaquinaLavar = desenho(
  "maquina-lavar",
  <>
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <circle cx="12" cy="13.5" r="3.6" />
    <path d="M8 6h.01M11 6h4" />
  </>,
);
export const IconeCozinha = desenho(
  "cozinha",
  <>
    <path d="M7 3v7M4.5 3v4a2.5 2.5 0 0 0 5 0V3" />
    <path d="M7 10v11" />
    <path d="M17 3c-1.8 1.2-2.6 3.4-2.6 5.6 0 2 .9 3.4 2.6 3.4v9" />
  </>,
);
export const IconeArCondicionado = desenho(
  "ar-condicionado",
  <path d="M12 3v18M12 3l-2 2.5M12 3l2 2.5M12 21l-2-2.5M12 21l2-2.5M4.2 7.5l15.6 9M4.2 7.5L7 7.6M4.2 7.5l.6 2.7M19.8 16.5L17 16.4M19.8 16.5l-.6-2.7M19.8 7.5l-15.6 9M19.8 7.5L17 7.6M19.8 7.5l-.6 2.7M4.2 16.5l2.8-.1M4.2 16.5l.6-2.7" />,
);
export const IconeChurrasqueira = desenho(
  "churrasqueira",
  <>
    <path d="M5 5h14a7 7 0 0 1-14 0z" />
    <path d="M8.5 12.5L6 20M15.5 12.5L18 20M12 12.8V20" />
    <path d="M17 3.5a2.2 2.2 0 1 1 3-2" />
  </>,
);
export const IconeSemCameras = desenho(
  "sem-cameras",
  <>
    <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h11A2.5 2.5 0 0 1 20 8.5v7a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 15.5z" />
    <path d="M3 3l18 18" />
  </>,
);
export const IconeCamerasExternas = desenho(
  "cameras-externas",
  <>
    <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h11A2.5 2.5 0 0 1 20 8.5v7a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 15.5z" />
    <circle cx="12" cy="12" r="3.2" />
  </>,
);
export const IconeChave = desenho(
  "chave",
  <>
    <circle cx="8.5" cy="14.5" r="4.5" />
    <path d="M11.8 11.2L20 3" />
    <path d="M16.5 6.5l3 3" />
  </>,
);
/** Relógio do tempo de resposta junto ao preço. */
export const IconeRelogio = desenho(
  "relogio",
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3.5 2" />
  </>,
);
