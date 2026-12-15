/*
  E1427 — os dados de ensaio do protótipo do menu único (laboratório). Pessoas fictícias, contagens de exemplo.
  O menu de cada pessoa sai da função REAL (lib/menu-unico/menu-unico.ts); a barra de baixo sai das abas REAIS do papel
  ativo (lib/nav-mobile.ts, regra do papel ativo de lib/papel/papel-ativo.ts). Aqui só há quem é a pessoa e o estado da
  tela para as capturas.
*/
import type { ContaDoMenu, ContadorMenu } from "../../menu-unico/menu-unico.ts";

export const PESSOAS_IDS = ["visitante", "morador", "proprietario", "avaliador", "equipe"] as const;
export type PessoaId = (typeof PESSOAS_IDS)[number];

export interface PessoaDoEnsaio {
  id: PessoaId;
  nome: string;
  iniciais: string;
  /** O que aparece debaixo do nome no cartão do menu ("Ver perfil · …"). */
  papeis: string;
  /** Nulo = visitante (sem sessão). */
  conta: ContaDoMenu | null;
  /** O modo gravado (a barra segue a área da tela aberta; fora de uma área, o modo). */
  modo: "owner" | "tenant";
  parceiroAprovado: boolean;
}

const BASE: ContaDoMenu = { morador: true, proprietario: false, avaliador: false, equipe: false, estadiaAtiva: true, imoveisAtivos: 0, indicacoes: false };

export const PESSOAS: Record<PessoaId, PessoaDoEnsaio> = {
  visitante: { id: "visitante", nome: "", iniciais: "", papeis: "", conta: null, modo: "tenant", parceiroAprovado: false },
  morador: { id: "morador", nome: "Marina Costa", iniciais: "MC", papeis: "Moradora", conta: BASE, modo: "tenant", parceiroAprovado: false },
  proprietario: {
    id: "proprietario",
    nome: "Paulo Mendes",
    iniciais: "PM",
    papeis: "Proprietário e morador",
    conta: { ...BASE, proprietario: true, imoveisAtivos: 3 },
    modo: "owner",
    parceiroAprovado: false,
  },
  avaliador: { id: "avaliador", nome: "Renata Alves", iniciais: "RA", papeis: "Avaliadora e moradora", conta: { ...BASE, avaliador: true, estadiaAtiva: false }, modo: "tenant", parceiroAprovado: true },
  equipe: { id: "equipe", nome: "Rui Gestão", iniciais: "RG", papeis: "Equipe e morador", conta: { ...BASE, equipe: true, estadiaAtiva: false }, modo: "tenant", parceiroAprovado: false },
};

/** Contagens de exemplo (no produto, as da casca: as mesmas da barra e do sino). */
export const CONTAGENS: Record<ContadorMenu, number> = { avisos: 4, mensagens: 2, interessados: 3, propostas: 2, pedidos: 1, contratos: 1 };

export function pessoaValida(v: string): PessoaDoEnsaio | null {
  return (PESSOAS_IDS as readonly string[]).includes(v) ? PESSOAS[v as PessoaId] : null;
}

/** O grupo que a captura do menu aberto mostra aberto (o primeiro grupo de trabalho de cada pessoa). */
// E1427 atualizado (mockups de 12/12): o proprietário abre as Ferramentas do proprietário (captura 2 do mockup), o morador as
// do morador (captura 3); o avaliador o seu grupo; a equipe a Conta.
// E1487 (v3.1, 14/12): os grupos novos — o proprietário abre Meus imóveis, o morador Minha moradia.
export const GRUPO_ABERTO: Record<PessoaId, string | null> = { visitante: null, morador: "moradia", proprietario: "imoveis", avaliador: "avaliador", equipe: "conta" };

export const PASTA_CAPTURAS = "docs/capturas/e1427-menu-unico";
export const LARGURAS_CAPTURA = [
  { largura: 390, altura: 844 },
  { largura: 1280, altura: 900 },
] as const;
export const ESTADOS_MENU = ["fechado", "aberto"] as const;
export type EstadoMenu = (typeof ESTADOS_MENU)[number];

export interface CapturaMenu {
  pessoa: PessoaId;
  estado: EstadoMenu;
  largura: number;
  altura: number;
  arquivo: string;
  rota: string;
}

export function rotaDoPrototipo(pessoa: PessoaId, estado: EstadoMenu): string {
  const grupo = GRUPO_ABERTO[pessoa];
  return `/laboratorio/prototipos/menu-unico/${pessoa}${estado === "aberto" ? `?menu=aberto${grupo ? `&grupo=${grupo}` : ""}` : ""}`;
}

/** 5 pessoas × fechado/aberto × 390/1280 = 20 capturas. */
export function capturasDoPrototipo(): CapturaMenu[] {
  return PESSOAS_IDS.flatMap((pessoa) =>
    ESTADOS_MENU.flatMap((estado) =>
      LARGURAS_CAPTURA.map(({ largura, altura }) => ({ pessoa, estado, largura, altura, arquivo: `${pessoa}-${estado}-${largura}.png`, rota: rotaDoPrototipo(pessoa, estado) })),
    ),
  );
}
