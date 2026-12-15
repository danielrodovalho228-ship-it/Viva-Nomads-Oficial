/*
  E556 (família E497/E498) — a completude do RASCUNHO tem UMA fonte: o draft_data, lido pela mesma função no card
  (Meus imóveis, Início) e no editor (barra "N% pronto" e revisão). As colunas do imóvel só guardam parte do rascunho
  (algumas só são gravadas ao publicar: garantias_aceitas, internet_mbps, sem_cameras_interior…), então ler as colunas
  dava "falta" para o que o dono já salvou — e o card e a revisão discordavam (reprova de 05/11: "Garantia aceita").
  Cada item é calculado pela MESMA regra do editor; chave ausente no draft_data = rascunho antigo → fica o que veio do
  banco (nunca inventa "ok" nem "falta"). Os fatos que não moram no rascunho (documento, sublocação, padrão mínimo,
  qualificação, chácara) seguem do banco. Puro (node --test).
*/
import { mbpsValido } from "./sugestoes-cadastro.ts";
import { tipoEntradaValido } from "./chegada-e-pedido.ts";
import { manualSemEndereco } from "./proximidades.ts";
import { videoDoAnuncio } from "../video-anuncio.ts";
import type { Proximity } from "../types";
import { faltasDosDetalhes, type FatosAnuncio } from "./prontidao.ts";
import { aceiteRestaurado } from "./aceite-ia-rascunho.ts";
import { lerConfirmados, naoConfirmados } from "./confirmados.ts";
import { respostasDoRascunho } from "./nada-nasce-decidido.ts";
import { faltasDaFicha, normalizarFicha } from "../ficha-dentro/ficha-dentro.ts";

const tem = (d: Record<string, unknown>, ...k: string[]) => k.some((x) => x in d);
const txt = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

export function fatosDoRascunho(draftData: unknown, f: FatosAnuncio, opcoes: { publicado?: boolean } = {}): FatosAnuncio {
  if (!draftData || typeof draftData !== "object") return f;
  const d = draftData as Record<string, unknown>;
  const out: FatosAnuncio = { ...f };
  if (tem(d, "street", "neighborhood", "city")) out.enderecoOk = !!(txt(d.street).trim() && txt(d.neighborhood).trim() && txt(d.city).trim());
  if (tem(d, "bathrooms", "areaM2")) {
    out.detalhesFaltam = faltasDosDetalhes(d.bathrooms, d.areaM2);
    out.detalhesOk = out.detalhesFaltam.length === 0;
  }
  if ("minPeriod" in d) out.periodoOk = (Number(d.minPeriod) || 0) > 0;
  if (Array.isArray(d.photos)) out.fotos = d.photos.length;
  if ("title" in d) out.titulo = txt(d.title);
  if ("monthlyPrice" in d) out.preco = Number(d.monthlyPrice) || 0;
  if (d.garantias && typeof d.garantias === "object") out.garantiaOk = Object.values(d.garantias as Record<string, unknown>).some(Boolean);
  const priv = d.privacidade;
  if (priv && typeof priv === "object") out.privacidadeOk = (priv as { semCamerasInterior?: unknown }).semCamerasInterior === true;
  if ("description" in d) out.descricao = txt(d.description);
  if (d.qual && typeof d.qual === "object") out.selo = (d.qual as { baseBadge?: unknown }).baseBadge === true;
  if (tem(d, "videoUrl", "videoArquivo")) out.video = videoDoAnuncio({ videoArquivo: txt(d.videoArquivo) || null, videoUrl: txt(d.videoUrl) || null }).tipo !== null;
  if (Array.isArray(d.manualProximities)) out.proximidadesSemEndereco = (d.manualProximities as Proximity[]).filter(manualSemEndereco).length;
  // O anúncio já publicado não tem estes dois itens no portão (o editor também não os passa).
  if (!opcoes.publicado) {
    // E1435: o tipo só conta escolhido pelo dono — vazio, ou só sugerido pela análise antiga (a marca "tipo"), o Passo 1
    // fica pendente. Sem a chave (rascunho antigo): fica o que veio (E556).
    if ("propertyType" in d) {
      const soSugerido = Array.isArray(d.sugeridos) && (d.sugeridos as unknown[]).includes("tipo");
      out.tipoOk = txt(d.propertyType).trim() !== "" && !soSugerido;
    }
    // O tipo de entrada só vai ao draft_data quando preenchido (payloadDaChegada); ausente = o do banco.
    if (typeof d.tipoEntrada === "string") out.tipoEntradaOk = tipoEntradaValido(d.tipoEntrada);
    // E1328 (decisão de 06/12): o aceite do termo da IA, pela mesma regra do assistente (versão e texto do aceite).
    if ("aceiteIa" in d) out.aceiteIaOk = aceiteRestaurado(d.aceiteIa, out.titulo, out.descricao).marcado;
    // Mobiliado (coordenador, 11/12): "Ainda não, vou mobiliar" no rascunho barra; "Sim" solta (o rascunho é mais novo).
    if ("furnished" in d) out.semMobilia = d.furnished === false || undefined;
    if ("internetMbps" in d && f.internetOk !== undefined) out.internetOk = (mbpsValido(d.internetMbps) ?? 0) > 0;
    // E660 + E1328 (decisão do #4425): a ficha obrigatória entra na lista do que falta, lida do rascunho (o assistente
    // grava fichaDentro no draft_data). Sem a chave (rascunho antigo) ou ficha ilegível: fica o que veio (E556).
    if ("fichaDentro" in d) {
      const ficha = normalizarFicha(d.fichaDentro);
      if (ficha) out.fichaFaltam = faltasDaFicha(ficha).length;
    }
    // E614: preço sugerido, garantia e período padrão só contam no % depois de o dono confirmar.
    const conf = lerConfirmados(d.confirmados);
    if (conf) out.naoConfirmados = naoConfirmados(conf);
    // E1322 (regra 3 da ORDEM-DUET-1865): no rascunho nunca publicado, valor por defeito ou sugestão sem confirmação
    // conta como não respondido — o preço e o consumo "sugeridos", a posse "own" nunca perguntada, a data por declarar.
    // Chave ausente = rascunho antigo sem ela: fica o que veio do banco (E556). O autosave grava as quatro chaves.
    const r = respostasDoRascunho(d);
    if ("monthlyPrice" in d && !r.precoRespondido) out.preco = 0;
    if ("availableFrom" in d) out.disponibilidadeOk = r.disponibilidadeOk;
    if ("ownershipType" in d) out.operacaoRespondida = r.operacaoRespondida;
    if (tem(d, "utilitiesMode", "utilitiesEstimate")) out.consumoOk = r.consumoOk;
  }
  return out;
}
