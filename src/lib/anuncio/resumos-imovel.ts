/*
  RESUMOS DA PÁGINA DO IMÓVEL (Clareza UX2, ordem 0cc4b050) — regra pura.
  Tudo sai de dado real do anúncio; sem dado, a linha não existe.
*/
import type { Property } from "../types";
import { linhasPrivacidadePublica } from "./privacidade.ts";
import { proximidadesDoImovel, proximidadesVisiveis } from "./proximidades.ts";
import { linhasRegrasCasa, type ChaveRegraCasa } from "./regras-casa.ts";
import { linhasDetalhes } from "./detalhes-anuncio.ts";
import { textoCompromissoManutencao } from "../conforto/exibicao.ts";
import { amenityKeysFromLabels } from "../amenities.ts";
import { linhaPetsPublica } from "./pets-regras.ts";
import { seloSeguroVisivel } from "./nada-nasce-decidido.ts";

export type ChaveDestaque = "saude" | "educacao" | "trabalho" | "internet" | "ar" | "pronto" | "vaga";
export interface Destaque {
  chave: ChaveDestaque;
  titulo: string;
  detalhe?: string;
}

export const MAX_DESTAQUES = 3;
/** Acima disto a descrição ganha "Mostrar mais" (≈ 5 linhas no celular). */
export const LIMITE_DESCRICAO_CURTA = 280;

/**
 * Até 3 destaques, em ordem de relevância; só com dado cadastrado. E259 (9): as comodidades principais marcadas no
 * assistente (espaço de trabalho, internet, ar-condicionado) entram antes de "Pronto para morar" e da vaga — antes, um
 * anúncio com 20 comodidades mostrava só "1 vaga de garagem".
 */
export function destaquesDoImovel(p: Property): Destaque[] {
  const d: Destaque[] = [];
  const chaves = new Set(amenityKeysFromLabels(p.amenities ?? []));
  // PERTO-B: a mesma lista visível de "O que tem por perto" (o mais perto de cada categoria vem primeiro).
  const prox = proximidadesVisiveis(proximidadesDoImovel(p));
  const saude = prox.find((x) => x.categoria === "saude");
  const educ = prox.find((x) => x.categoria === "educacao");
  if (saude) d.push({ chave: "saude", titulo: `Perto de ${saude.nome}`, detalhe: saude.texto });
  if (educ) d.push({ chave: "educacao", titulo: `Perto de ${educ.nome}`, detalhe: educ.texto });
  if (p.tagHomeOffice || (p.workFeatures ?? []).length > 0 || chaves.has("home_office"))
    d.push({ chave: "trabalho", titulo: "Espaço para trabalhar", detalhe: p.workFeatures?.[0] ?? (chaves.has("mesa_trabalho") ? "Com mesa de trabalho" : undefined) });
  const mbps = p.internetMbps ?? 0;
  if (chaves.has("internet_fibra") || mbps > 0)
    d.push({ chave: "internet", titulo: chaves.has("internet_fibra") ? "Internet fibra" : "Internet", detalhe: mbps > 0 ? `${mbps} Mbps informados` : undefined });
  if (chaves.has("ar_condicionado")) d.push({ chave: "ar", titulo: "Ar-condicionado" });
  if (p.readyToLiveBadge) d.push({ chave: "pronto", titulo: "Pronto para morar", detalhe: "Imóvel mobiliado e equipado" });
  const vagas = p.parkingSpots ?? 0;
  if (vagas > 0) d.push({ chave: "vaga", titulo: `${vagas} ${vagas === 1 ? "vaga" : "vagas"} de garagem` });
  return d.slice(0, MAX_DESTAQUES);
}

export function descricaoPrecisaMostrarMais(descricao: string | null | undefined): boolean {
  return (descricao ?? "").trim().length > LIMITE_DESCRICAO_CURTA;
}

export type ChaveBomSaber = "caucao" | "cancelamento" | "seguranca" | "manutencao";
export interface LinhaBomSaber {
  chave: ChaveBomSaber;
  titulo: string;
  resumo: string;
  detalhe: string[];
}

export type ChaveItemRegra = "pessoas" | "pets" | "criancas" | "entrada" | "saida" | ChaveRegraCasa;
export interface ItemRegraCasa {
  chave: ChaveItemRegra;
  texto: string;
}

/** Quantos fatos a linha-resumo de "Regras da casa" mostra (CAMPOS-1: continua curta). */
export const MAX_RESUMO_REGRAS = 2;

/*
  Textos fixos do "Bom saber" (prompt 4, 17/10). Só regras que a plataforma já aplica, sem regra
  jurídica nova; vocabulário público ("valor mensal", "Caução", "conferência de saída").
*/
export const CANCELAMENTO_DETALHE: readonly string[] = [
  "A estadia só é confirmada com o contrato assinado pelas duas partes.",
  "Antes da assinatura, nada é cobrado.",
  "A Caução fica registrada pela plataforma e é devolvida após a conferência de saída.",
  "As condições de saída antecipada estão no contrato, que o morador lê antes de assinar.",
  "O valor mensal vai direto para o proprietário — a Viva nunca retém o valor mensal.",
];

/** Proteções que valem para todo anúncio, declarado ou não. */
export const PROTECOES_VIVA: readonly string[] = [
  "Telefone, e-mail e redes sociais nunca são trocados; o nome completo do morador só aparece depois do aceite.",
  "A conversa acontece pelo chat da Viva e fica registrada.",
  "Aviso antigolpe: a Viva nunca pede PIX ou pagamento fora do contrato.",
  "Conferência de entrada com fotos, registrada na plataforma.",
];

export const SEGURANCA_SEM_DECLARACAO =
  "O anunciante ainda não declarou câmeras e acesso; pergunte pelo chat antes de fechar.";
/** E532: com declaração, a janela "Segurança" aponta o bloco "Privacidade" (as linhas declaradas moram só lá). */
export const VER_BLOCO_PRIVACIDADE = "Câmeras e acesso declarados pelo anunciante: veja o bloco Privacidade do anúncio.";
export const RESUMO_SEGURANCA_SEM_DECLARACAO = "Proteções da Viva · câmeras e acesso a confirmar pelo chat";
/**
 * E1454 fatia 2: a frase-resumo do Segurança no botão fechado (mockup aprovado). É a mesma com ou sem declaração: o
 * declarado (câmeras, acesso) mora só no bloco Privacidade (E532), e o botão agora aparece na página.
 */
export const RESUMO_SEGURANCA = "Conversa registrada, pelo chat da Viva";

const pessoas = (n: number) => `até ${n} ${n === 1 ? "pessoa" : "pessoas"}`;

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * Itens da folha "Regras da casa": os fatos de sempre (pessoas, pets, entrada, saída) e depois as regras
 * estruturadas DEFINIDAS (CAMPOS-1: silêncio, fumo, festas, visitas). O que não foi definido não aparece.
 */
export function itensRegrasCasa(p: Property): ItemRegraCasa[] {
  const i: ItemRegraCasa[] = [];
  if (p.maxGuests != null) i.push({ chave: "pessoas", texto: maiuscula(pessoas(p.maxGuests)) });
  // E263-A: "Aceita pets" com as condições do dono, numa linha só.
  if (p.petsAllowed !== undefined) i.push({ chave: "pets", texto: p.petsAllowed ? linhaPetsPublica(true, p.petsRegras) : "Sem pets" });
  // E259 (9): "Aceita crianças" do Passo 6 vira linha nas regras (antes não aparecia em lugar nenhum da página).
  if (p.childrenAllowed !== undefined) i.push({ chave: "criancas", texto: p.childrenAllowed ? "Aceita crianças" : "Sem crianças" });
  // CAMPOS-2: com a janela de entrada/saída ligada, ela substitui os horários antigos (uma linha só).
  const janela = linhasDetalhes(p.detalhesAnuncio).find((d) => d.chave === "janela");
  if (janela) i.push({ chave: "entrada", texto: janela.texto });
  else {
    if (p.checkinAfter) i.push({ chave: "entrada", texto: `Entrada a partir das ${p.checkinAfter}` });
    if (p.checkoutBefore) i.push({ chave: "saida", texto: `Saída até às ${p.checkoutBefore}` });
  }
  for (const r of linhasRegrasCasa(p.regrasCasa)) i.push(r);
  return i;
}

/**
 * E98-A: o compromisso de manutenção da Viva (vale para todo imóvel) é uma linha do "Bom saber", não um item solto
 * embaixo dele. Resumo = o prazo da urgência; o detalhe traz os prazos um por linha. Mesma fonte (PRAZO_SOLUCAO_H).
 */
export function linhaManutencaoBomSaber(): LinhaBomSaber {
  const partes = textoCompromissoManutencao().replace(/^Manutenção:\s*/, "").split(" · ").map(maiuscula);
  return { chave: "manutencao", titulo: "Manutenção", resumo: partes[0], detalhe: partes };
}

/*
  E1454 fatia 1: o primeiro tema do "Bom saber" é "Caução e pagamento" (o texto aprovado no mockup, que saiu da caixa das
  "Regras da estadia"). As regras da casa já não se repetem aqui: vivem só em "Regras da estadia" (acaba o "Sem regras
  informadas ainda").
*/
export const CAUCAO_PAGAMENTO_RESUMO = "O valor mensal vai direto ao proprietário";
export const CAUCAO_PAGAMENTO_DETALHE =
  "Caução conforme contrato, registrada e documentada pela plataforma, e devolvida após a conferência de saída. O pagamento do valor mensal é feito direto ao proprietário. A plataforma conecta, confere a documentação do imóvel e registra a negociação, mas nunca recebe o dinheiro.";
export const ACEITA_SEGURO_FIANCA = "Aceita Seguro-Fiança.";

/** As 4 linhas do bloco "Bom saber": caução e pagamento, cancelamento, segurança e manutenção. */
export function linhasBomSaber(p: Property): LinhaBomSaber[] {
  const priv = linhasPrivacidadePublica(p.privacidade, p.chegadaEPedido?.tipoEntrada);

  return [
    {
      chave: "caucao",
      titulo: "Caução e pagamento",
      resumo: CAUCAO_PAGAMENTO_RESUMO,
      detalhe: seloSeguroVisivel(p.acceptsInsurance) ? [CAUCAO_PAGAMENTO_DETALHE, ACEITA_SEGURO_FIANCA] : [CAUCAO_PAGAMENTO_DETALHE],
    },
    {
      chave: "cancelamento",
      titulo: "Cancelamento",
      resumo: "Nada é cobrado antes da assinatura", // E1454 fatia 2: a frase-resumo do mockup aprovado.
      detalhe: [...CANCELAMENTO_DETALHE],
    },
    {
      chave: "seguranca",
      titulo: "Segurança",
      resumo: RESUMO_SEGURANCA,
      // Sempre as proteções da Viva; o declarado mora no bloco "Privacidade" (E532: não repete aqui) — ou o convite a perguntar.
      detalhe: [...PROTECOES_VIVA, priv.length > 0 ? VER_BLOCO_PRIVACIDADE : SEGURANCA_SEM_DECLARACAO],
    },
    linhaManutencaoBomSaber(),
  ];
}
