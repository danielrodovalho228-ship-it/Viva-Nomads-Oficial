/*
  E1436 — o cadastro completo do imóvel (mockups e1436-cadastro-completo-celular.html e -desktop.html, aprovados pelo
  Daniel em 11/12; substituem o conjunto do Cadastro v2). Fatia 1: a ORDEM NOVA das 10 etapas e o esqueleto de cada tela
  — o nome da etapa (a barra "Etapa N de 10 · Nome"), o rótulo curto (as pílulas do computador), o título e a linha do
  porquê, e os textos do rodapé ("Salvar e sair") e da faixa "Guardado automaticamente" (o visto é ícone).
  A ordem: o endereço sobe para o começo, detalhes e comodidades juntam-se numa etapa, o preço vem antes do título e os
  documentos ganham etapa própria. Os IDs (posições) estão em etapas-ids.ts. PURO.
  Roda: node --test src/lib/anuncio/e1436-fatia1-ordem.test.ts
*/

import { etapaDaUrl } from "../etapas-anuncio.ts";
import { ETAPA } from "./etapas-ids.ts";

export interface EtapaE1436 {
  /** O nome do passo na URL (`?etapa=`), o mesmo de `ETAPAS` (etapas-anuncio.ts). */
  id: "tipo" | "endereco" | "fotos" | "detalhes" | "regras" | "preco" | "disponibilidade" | "descricao" | "documentos" | "revisao";
  /** O nome da etapa na barra do topo ("Etapa 1 de 10 · Tipo do imóvel"). */
  nome: string;
  /** O rótulo curto das pílulas do computador ("1 · Tipo"). */
  pilula: string;
  /** O título da tela. */
  titulo: string;
  /** A linha do porquê, logo abaixo do título. */
  porque: string;
}

/** As 10 etapas, na ordem nova (índice = posição = ID em etapas-ids.ts). Textos do mockup, palavra por palavra. */
export const ETAPAS_E1436: readonly EtapaE1436[] = [
  { id: "tipo", nome: "Tipo do imóvel", pilula: "Tipo", titulo: "Que tipo de imóvel é?", porque: "O tipo certo faz o seu anúncio aparecer nas buscas certas." },
  {
    id: "endereco",
    nome: "Endereço",
    pilula: "Endereço",
    titulo: "Onde fica o imóvel?",
    porque: "Conferimos a cidade logo no começo, para você não perder tempo se a Viva ainda não chegou lá.",
  },
  {
    id: "fotos",
    nome: "Fotos",
    pilula: "Fotos",
    titulo: "As fotos do imóvel",
    porque: "Anúncio com foto boa recebe mais pedidos. Envie pelo menos 8 fotos, sem pessoas e sem documentos.",
  },
  {
    id: "detalhes",
    nome: "Detalhes e comodidades",
    pilula: "Detalhes",
    titulo: "Detalhes e comodidades",
    porque: "É o que o morador compara entre anúncios. O que veio das fotos está marcado e só fica com o seu toque.",
  },
  {
    id: "regras",
    nome: "Regras da casa",
    pilula: "Regras",
    titulo: "Regras da casa",
    porque: "Regra clara antes evita conversa difícil depois. O que você marcar entra no contrato.",
  },
  {
    id: "preco",
    nome: "Preço e custos",
    pilula: "Preço",
    titulo: "Preço e custos",
    porque: "O morador vê um valor só, sem surpresa. Aqui você monta esse valor e vê o que fica para você.",
  },
  {
    id: "disponibilidade",
    nome: "Disponibilidade",
    pilula: "Datas",
    titulo: "Disponibilidade",
    porque: "Diga a partir de quando o imóvel recebe e os dias que já estão ocupados.",
  },
  {
    id: "descricao",
    nome: "Título e descrição",
    pilula: "Título",
    titulo: "Título e descrição",
    porque: "Escrevemos uma sugestão com tudo o que você já contou. Você edita como quiser.",
  },
  {
    id: "documentos",
    nome: "Documentos e confiança",
    pilula: "Documentos",
    titulo: "Documentos e confiança",
    porque: "É o que separa um anúncio qualquer de um anúncio em que o morador confia.",
  },
  {
    id: "revisao",
    nome: "Revisão e publicação",
    pilula: "Revisão",
    titulo: "Revise e publique",
    porque: "Confira de relance. O que precisar de correção leva você à etapa certa.",
  },
];

export const TOTAL_ETAPAS_E1436 = ETAPAS_E1436.length;

/** A barra do topo: "Etapa 3 de 10 · Fotos" (pos = 0..9). */
export const textoEtapaTopo = (pos: number) => `Etapa ${pos + 1} de ${TOTAL_ETAPAS_E1436} · ${ETAPAS_E1436[pos].nome}`;

/**
 * As pílulas do computador: "3 · Fotos"; feita, só o nome — o visto do mockup é o ícone (Prompt 47: nenhum emoji na
 * interface; o ícone vem de quem desenha, como nas pílulas de hoje).
 */
export const textoPilula = (pos: number, feita: boolean) => (feita ? ETAPAS_E1436[pos].pilula : `${pos + 1} · ${ETAPAS_E1436[pos].pilula}`);

/** O rodapé: "← Voltar", "Salvar e sair", "Continuar →". */
export const SALVAR_E_SAIR = "Salvar e sair";

/** A faixa acima do rodapé, sempre visível. O visto do mockup é o ícone, ao lado (Prompt 47: nenhum emoji na interface). */
export const GUARDADO_AUTOMATICAMENTE = "Guardado automaticamente";

/**
 * Fatia central (E1436): a qualificação separada morreu — o nível vive no Passo 4. O passo que a URL pede: `?etapa=`
 * manda; sem ele, o link antigo `?qualificacao=1` (cartão de Meus imóveis, e-mails, favoritos) abre o Passo 4.
 */
export function etapaPedida(etapa: string | null, qualificacao: string | null): number | null {
  const daUrl = etapaDaUrl(etapa);
  if (daUrl !== null) return daUrl;
  return qualificacao === "1" ? ETAPA.detalhes : null;
}

/** Fatia central (E1436, Passo 4): a contagem do padrão mínimo, à vista ("9 de 12 confirmadas. Faltam 3."). */
export function textoContagemPadrao(confirmadas: number, total: number): string {
  const faltam = Math.max(0, total - confirmadas);
  return `${confirmadas} de ${total} confirmadas.${faltam === 0 ? "" : faltam === 1 ? " Falta 1." : ` Faltam ${faltam}.`}`;
}

/** Fatia central (E1436, Passo 3): o progresso da análise das fotos, que nunca prende — "7 de 8 lidas. … pode continuar". */
export function textoAnaliseFotos(lidas: number, total: number): string {
  const ultima = total - lidas === 1 ? " Estamos a terminar a última." : "";
  return `${lidas} de ${total} lidas.${ultima} Você pode continuar: a análise segue em segundo plano e avisa aqui quando acabar.`;
}
