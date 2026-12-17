/*
  E1261 PR 1 — o parecer do dono e os itens do desconto (ESPEC-E1261 v11, secções 3, 4.1 e 10; PRONTIDAO-E1261-PR1-v4).
  PURO. Quem pode dar o parecer, as recusas, a composição de cada item a partir das conferências e os textos do coordenador
  (lote 20; a linha do parecer com a conferência aberta, lote 21; as linhas das conferências, lote 23).
   - O parecer nasce da conferência de saída, depois de ela fechar, até ao dia 7 depois da saída (dia de Brasília).
   - Cada item parte de um item que o DONO registou na conferência de saída (o cômodo, a descrição e a foto de saída vêm
     dele) e leva uma foto da conferência de ENTRADA do mesmo contrato, o valor, a categoria e o comprovante.
   - Sem desconto: nenhum item. Com desconto: pelo menos um. A soma nunca passa da caução.
*/
import { plural } from "../plural.ts";
import { brl, horaAnunciada } from "./devolucao-maquina.ts";
import { contratoTemCaucao, descontoValido, prazosDaSaida } from "./prazos.ts";

const diaBR = (d: string) => d.split("-").reverse().join("/");

// ——— quem pode dar o parecer (R7) ———

/**
 * O regime dos itens: contrato com caução, recebida, a saída depois do dia do corte e a conferência de ENTRADA com a marca
 * do aviso da foto (ORDENS 1332, 1379 e 1380). Sem qualquer uma, o regime antigo: sem parecer e sem itens.
 */
export function podeDarParecer(p: { garantia: string | null | undefined; caucaoRecebida: boolean; saida: string | null; corte: string | null; marcaEntrada: string | null | undefined }): boolean {
  return contratoTemCaucao(p.garantia) && p.caucaoRecebida && !!p.saida && !!p.corte && p.saida > p.corte && !!p.marcaEntrada;
}

// ——— as recusas (lote 27 do coordenador, 28/11: 1, 5 e 7 aprovadas; 2, 3, 4 e 6 ajustadas) ———

// Lote 27, recusa 1 (aprovada): o segundo parecer.
export const MSG_PARECER_JA_DADO = "O parecer desta saída já foi dado e não pode ser mudado.";
// Lote 27, recusa 2 (ajustada): o parecer fora do prazo.
export function msgParecerForaDoPrazo(p: { parecerAte: string }): string {
  return `O prazo do parecer terminou no dia ${diaBR(p.parecerAte)}: a caução ficou liberada por inteiro.`;
}
// Lote 27, recusa 3 (ajustada): a conferência de saída ainda aberta, com o fim da janela dela. Sem o fim lido (o contrato
// sem datas), só a primeira oração do texto do coordenador — ver as Dúvidas do PR.
export function msgConferenciaAberta(p: { abreEm: Date | null }): string {
  return p.abreEm ? `O parecer abre quando a vistoria da saída fechar, no máximo em ${horaAnunciada(p.abreEm)}.` : "O parecer abre quando a vistoria da saída fechar.";
}
// Lote 27, recusa 4 (ajustada): o item que não vem da conferência de saída.
export const MSG_ITEM_FORA_DA_SAIDA = "Cada desconto precisa partir de um item que você registrou na vistoria de saída.";
// Lote 27, recusa 5 (aprovada): o item sem foto de entrada.
export const MSG_SEM_FOTO_DE_ENTRADA = "Escolha uma foto da vistoria de entrada deste contrato para comparar com a de saída.";
// Lote 27, recusa 6 (ajustada): a soma acima da caução.
export function msgSomaAcimaDaCaucao(p: { soma: number; caucao: number }): string {
  return `A soma dos descontos (${brl(p.soma)}) passa da caução de ${brl(p.caucao)}.`;
}
// Lote 27, recusa 7 (aprovada): o parecer incoerente (sem desconto com itens, ou com desconto sem nenhum).
export const MSG_PARECER_INCOERENTE = "Escolha \"Sim, sem desconto\" ou inclua pelo menos um desconto.";

// ——— a validação e a composição ———

export interface ItemPedido {
  itemSaidaId: string;
  itemEntradaId: string | null;
  categoria: string;
  valor: number;
  comprovante: string | null;
}
export interface FatosDoParecer {
  /** Hoje, AAAA-MM-DD em Brasília. */
  hoje: string;
  /** O dia da saída (o da linha dos prazos). */
  saida: string;
  parecerJaDado: boolean;
  /** A conferência de saída fechada (ou a janela dela encerrada e fechada pela ação, R16). */
  conferenciaSaidaFechada: boolean;
  /** O fim da janela da conferência de saída (a recusa 3); null quando não se lê. */
  abreEm?: Date | null;
  caucao: number;
  semDesconto: boolean;
  itens: readonly ItemPedido[];
  /** Os itens que o DONO registou na conferência de saída do contrato. */
  saidaDoDono: Readonly<Record<string, { comodo: string; descricao: string; foto: string | null }>>;
  /** Os itens da conferência de entrada do contrato (das duas partes). */
  entradaDoContrato: Readonly<Record<string, { foto: string | null }>>;
}
export interface ItemComposto {
  itemSaidaId: string;
  itemEntradaId: string;
  categoria: string;
  comodo: string;
  descricao: string;
  valor: number;
  fotoEntrada: string;
  fotoSaida: string;
  comprovante: string;
}

export function validarParecer(f: FatosDoParecer): { ok: true; itens: ItemComposto[] } | { ok: false; motivo: string } {
  if (f.parecerJaDado) return { ok: false, motivo: MSG_PARECER_JA_DADO };
  const { parecerAte } = prazosDaSaida(f.saida);
  if (f.hoje > parecerAte) return { ok: false, motivo: msgParecerForaDoPrazo({ parecerAte }) };
  if (!f.conferenciaSaidaFechada) return { ok: false, motivo: msgConferenciaAberta({ abreEm: f.abreEm ?? null }) };
  if (f.semDesconto) return f.itens.length ? { ok: false, motivo: MSG_PARECER_INCOERENTE } : { ok: true, itens: [] };
  if (!f.itens.length) return { ok: false, motivo: MSG_PARECER_INCOERENTE };
  const itens: ItemComposto[] = [];
  for (const i of f.itens) {
    const s = Object.hasOwn(f.saidaDoDono, i.itemSaidaId) ? f.saidaDoDono[i.itemSaidaId] : null;
    if (!s) return { ok: false, motivo: MSG_ITEM_FORA_DA_SAIDA };
    if (!s.foto) return { ok: false, motivo: TEXTO_ITEM_SEM_FOTO };
    const e = i.itemEntradaId && Object.hasOwn(f.entradaDoContrato, i.itemEntradaId) ? f.entradaDoContrato[i.itemEntradaId] : null;
    if (!e?.foto) return { ok: false, motivo: MSG_SEM_FOTO_DE_ENTRADA };
    const v = descontoValido({ valor: i.valor, categoria: i.categoria, comodo: s.comodo, fotoEntrada: e.foto, fotoSaida: s.foto, comprovante: i.comprovante });
    if (!v.ok) return { ok: false, motivo: v.motivo };
    itens.push({ itemSaidaId: i.itemSaidaId, itemEntradaId: i.itemEntradaId!, categoria: i.categoria, comodo: s.comodo, descricao: s.descricao, valor: Number(i.valor), fotoEntrada: e.foto, fotoSaida: s.foto, comprovante: i.comprovante! });
  }
  const soma = Math.round(itens.reduce((t, i) => t + i.valor, 0) * 100) / 100;
  if (soma > f.caucao) return { ok: false, motivo: msgSomaAcimaDaCaucao({ soma, caucao: f.caucao }) };
  return { ok: true, itens };
}

// ——— os textos do coordenador ———

/** Lote 20 (secção 4.1): a conferência de entrada, para as duas partes, no regime dos itens. */
export const TEXTO_FOTO_ENTRADA = "Fotografe cada cômodo agora: na saída, só é possível pedir desconto sobre o que estiver registrado nesta vistoria.";
/** Lote 23 (ORDEM-1379): acima da lista de itens da conferência de saída, só para o proprietário. */
export const TEXTO_FOTO_SAIDA = "Fotografe aqui tudo o que você pode querer descontar da caução. O desconto só vale com a foto de saída desta vistoria, ao lado da de entrada, e ela não pode ser acrescentada depois que a vistoria fechar.";
/** Lote 23: no item sem foto da conferência de saída, em linha discreta, só para o proprietário. */
export const TEXTO_ITEM_SEM_FOTO = "Sem foto, este item não poderá virar desconto.";
/** Lote 20 (10.3): a linha fixa sob o tipo do item. */
export const LINHA_DESGASTE = "Desgaste natural nunca desconta da caução.";
export const PERGUNTA_PARECER = "O imóvel voltou como estava na entrada?";
export const RESPOSTAS_PARECER = ["Sim, sem desconto", "Há desconto"] as const;

export function textoConfirmarSemDesconto(p: { caucao: number }): string {
  return `Confirmar o parecer sem desconto? A caução de ${brl(p.caucao)} fica liberada por inteiro, e isso não se desfaz.`;
}
export function textoBotaoEnviarParecer(p: { n: number; pleiteado: number }): string {
  return `Enviar o parecer (${p.n} ${plural(p.n, "desconto", "descontos")}, ${brl(p.pleiteado)})`;
}

/** Os assuntos dos avisos 1 a 5 (lote 20, 10.4): os avisos 3 e 4 têm o mesmo. */
export const ASSUNTOS_DO_PARECER = {
  avisoSaida: "Dê o parecer da saída",
  lembreteParecer: "Falta menos de 24 horas para o parecer",
  liberacao: "Caução liberada por inteiro",
  // Lote 27 (pergunta 1): "Caução" com maiúscula em todos os assuntos novos do E1261, e só neles (a trava do vocabulário).
  descontosPedidos: "Descontos pedidos na Caução",
} as const;

/** Aviso 1: a saída confirmada, ao proprietário. */
export function textoAvisoSaida(p: { parecerAte: string; caucao: number }): string {
  return `A estadia terminou. Dê o parecer da saída até ${diaBR(p.parecerAte)}: sem desconto, ou com cada desconto e a sua prova. Sem parecer até lá, a caução de ${brl(p.caucao)} fica liberada por inteiro.`;
}
/** Aviso 2 (crítico): o lembrete do parecer, nas últimas 24 horas. */
export function textoLembreteParecer(p: { parecerAte: string; caucao: number }): string {
  return `Falta menos de 24 horas para você dar o parecer da saída. Depois de ${diaBR(p.parecerAte)}, a caução de ${brl(p.caucao)} fica liberada por inteiro.`;
}
/** Aviso 3: o parecer sem desconto, aos dois. */
export function textoLiberacaoSemDesconto(p: { caucao: number; devolverAte: string }): string {
  return `O parecer foi dado sem desconto: a caução de ${brl(p.caucao)} está liberada por inteiro e deve ser devolvida até ${diaBR(p.devolverAte)}.`;
}
/** Aviso 4: o silêncio no 7.º dia, aos dois (só o regime dos itens o recebe, ORDEM-1379). */
export function textoLiberacaoSilencio(p: { parecerAte: string; caucao: number; devolverAte: string }): string {
  return `O parecer não foi dado até ${diaBR(p.parecerAte)}: a caução de ${brl(p.caucao)} está liberada por inteiro e deve ser devolvida até ${diaBR(p.devolverAte)}.`;
}
/** Aviso 5: o parecer com desconto, ao morador; {contestarAte} com o dia e a hora (o relógio do E1248). */
export function textoDescontosPedidos(p: { n: number; pleiteado: number; contestarAte: Date }): string {
  return `O proprietário pediu ${p.n} ${plural(p.n, "desconto", "descontos")} na caução, somando ${brl(p.pleiteado)}. Responda a cada um até ${horaAnunciada(p.contestarAte)}: o item sem resposta vale como aceito.`;
}

/** Lote 21 (ORDEM-1368): no lugar do botão "Dar o parecer", com a conferência de saída aberta. */
export function linhaParecerAbreEm(p: { abreEm: Date; parecerAte: string }): string {
  return `O parecer abre quando a vistoria da saída fechar, no máximo em ${horaAnunciada(p.abreEm)}. O prazo para dá-lo vai até ${diaBR(p.parecerAte)}.`;
}

/** O estado "aguardando parecer", por papel (10.2). */
export function textoAguardandoParecerDono(p: { parecerAte: string; caucao: number }): { titulo: string; corpo: string; botao: string } {
  const ate = diaBR(p.parecerAte);
  return {
    titulo: `Dê o parecer da saída até ${ate}`,
    corpo: `Compare o imóvel com as fotos de entrada. Sem desconto, a caução de ${brl(p.caucao)} fica liberada por inteiro. Se o parecer não for dado até ${ate}, ela é liberada por inteiro do mesmo jeito.`,
    botao: "Dar o parecer",
  };
}
export function textoAguardandoParecerMorador(p: { parecerAte: string; caucao: number }): { titulo: string; corpo: string } {
  return {
    titulo: "Aguardando o parecer do proprietário",
    corpo: `O proprietário tem até ${diaBR(p.parecerAte)} para dizer se há desconto na caução de ${brl(p.caucao)}. Sem parecer até lá, ela fica liberada por inteiro.`,
  };
}

// ——— o aviso da foto nas conferências (I15 a I18) ———

/**
 * O que a tela da conferência mostra, com a chave ligada: o texto da ENTRADA às duas partes, quando ainda não há linha da
 * conferência de entrada (ela nascerá com a marca) ou quando a linha tem a marca — a aberta antes do aviso não o mostra (a
 * trava do coordenador); as duas linhas da SAÍDA só ao proprietário, e só no regime dos itens (a entrada com a marca).
 */
export function avisoFotoNaConferencia(p: { chaveLigada: boolean; entrada: { existe: boolean; marca: string | null }; parte: "proprietario" | "inquilino" | null }): { entrada: boolean; saida: boolean } {
  if (!p.chaveLigada) return { entrada: false, saida: false };
  return { entrada: !p.entrada.existe || !!p.entrada.marca, saida: !!p.entrada.marca && p.parte === "proprietario" };
}

/** E1261 (R20): o dia de uma hora, em Brasília — o parecer das 22:00 de Brasília conta no próprio dia, e não no seguinte. */
export function diaDoParecer(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));
}

// ——— o cartão do dono (R7, R13, R14) ———

/** O que a leitura do servidor dá ao cartão do contrato do dono. */
export interface ParecerView {
  contratoId: string;
  /** O regime dos itens, o parecer por dar, o prazo a correr e quem olha é o dono. */
  podeDar: boolean;
  /** A conferência de saída ainda aberta (nem fechada, nem com a janela acabada). */
  conferenciaAberta: boolean;
  /** O fim da janela de 48 horas da conferência de saída ({abreEm}), ISO. */
  abreEm: string | null;
  parecerAte: string;
  caucao: number;
  itensSaida: { id: string; comodo: string; descricao: string; fotoUrl: string | null }[];
  itensEntrada: { id: string; comodo: string; descricao: string; fotoUrl: string | null }[];
}

/** Fora do regime dos itens, nada; com a conferência de saída aberta, a linha do lote 21; fechada, o botão "Dar o parecer". */
export function oQueOCartaoDoParecerMostra(p: { podeDar: boolean; conferenciaAberta: boolean }): "nada" | "linha" | "botao" {
  if (!p.podeDar) return "nada";
  return p.conferenciaAberta ? "linha" : "botao";
}

/** Os tipos do item, com os rótulos da tela (desgaste natural nunca está entre eles). */
export const TIPOS_DO_DESCONTO = [
  { valor: "dano", rotulo: "Dano" },
  { valor: "sujeira_excessiva", rotulo: "Sujeira excessiva" },
  { valor: "item_faltando", rotulo: "Item faltando" },
] as const;
