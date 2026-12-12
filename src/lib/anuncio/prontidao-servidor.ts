import { itensFaltantes } from "@/lib/conforto/regras";
import { tipoEntradaBloqueia } from "@/lib/anuncio/chegada-e-pedido";
import { ehChacara, faltaChacara, normalizarChacara } from "@/lib/anuncio/chacara";
import { temInternet, tipoInternetDoAnuncio } from "@/lib/anuncio/internet-imovel";
import { bloqueiaPorMobilia } from "@/lib/anuncio/mobiliado-publicar";
import { rotuloItem } from "@/config/niveis";
import { provaAntigaNoPrazo, type OrigemFoto } from "@/lib/niveis/prova-camera";
import { statusPorImovel } from "@/lib/documento/vigente";
import { matriculaConfereu } from "@/lib/fotos/foto-repetida";
import { MATRICULA_OBRIGATORIA } from "@/lib/flags";
import { CAUCAO_PRAZOS_ATIVA } from "@/lib/flags";
import { declaracoesDoRascunhoOk } from "./requisitos-passo10";
import { fatosDoRascunho } from "./fatos-do-rascunho";
import { lerRascunhoDoDonoComErro } from "./rascunho-do-dono";
import { fatosDaLinha, prontidaoAnuncio, type FatosAnuncio, type LinhaAnuncio, type Prontidao, type StatusDocumento } from "./prontidao";

/**
 * Prontidão dos anúncios de UM dono, lida do banco — a mesma regra pura de
 * lib/anuncio/prontidao.ts. Usada em Meus imóveis, Visão geral, no servidor do
 * Publicar e na ferramenta da Viva. Só do servidor.
 */

// Cliente Supabase do servidor (da pessoa, com RLS, ou o admin). Tipado frouxo de propósito.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Cliente = any;

const COLUNAS =
  "id, status, title, address, city, bathrooms, area_m2, min_period_days, monthly_price, garantias_aceitas, ownership_type, sublease_authorized, description, ready_to_live_badge, video_url, video_arquivo";

/** Fatos do banco por imóvel (o editor usa como base e sobrepõe o que está sendo editado). */
export interface OpcoesFatos {
  /**
   * E498: conta a qualificação dos RASCUNHOS (declarações do Passo 10 no draft_data) — as telas que mostram o progresso
   * (Início, Meus imóveis) contam os mesmos itens que a barra do assistente. Não muda o portão do Publicar.
   */
  qualificacaoDoRascunho?: boolean;
}

export async function fatosDosImoveis(cliente: Cliente, ownerId: string, ids?: string[], opcoes: OpcoesFatos = {}): Promise<Map<string, FatosAnuncio>> {
  const mapa = new Map<string, FatosAnuncio>();
  const consulta = (colunas: string) => {
    let q = cliente.from("properties").select(colunas).eq("owner_id", ownerId);
    if (ids && ids.length) q = q.in("id", ids);
    return q;
  };
  // 0091 (autorizacao_anexada) pode ainda não estar aplicada: cai nas colunas antigas.
  // 0116 (sem_cameras_interior) idem: cai para as colunas sem ela (a declaração não barra).
  let { data: props, error } = await consulta(`${COLUNAS}, autorizacao_anexada, sem_cameras_interior`);
  if (error) ({ data: props, error } = await consulta(`${COLUNAS}, autorizacao_anexada`));
  if (error) ({ data: props } = await consulta(COLUNAS));
  const lista = (props ?? []) as (LinhaAnuncio & { id: string; status: string })[];
  if (lista.length === 0) return mapa;
  const idsLista = lista.map((p) => p.id);

  const [{ data: fotos }, { data: docs }, conforto, entrada] = await Promise.all([
    cliente.from("property_photos").select("property_id").in("property_id", idsLista),
    cliente.from("qualification_checklists").select("property_id, document_status, created_at").eq("owner_id", ownerId).in("property_id", idsLista).order("created_at", { ascending: false }),
    // Prompt 59: declarações do padrão mínimo (sem a 0210, erro → não barra aqui; o banco é a trava).
    cliente.from("conforto_declaracoes").select("property_id, chave, confirmado, versao_lista").in("property_id", idsLista),
    // 61-B: tipo de entrada (sem a 0225, erro → não barra). FILTROS-1: a velocidade da internet na mesma leitura.
    cliente.from("properties").select("id, tipo_entrada, internet_mbps").in("id", idsLista),
  ]);
  // TIPO-CHACARA-B: tipo e o grupo do tipo (0235). Leitura à parte: sem a coluna, erro → não barra aqui.
  const tipoLido = await cliente.from("properties").select("id, property_type, detalhes_anuncio").in("id", idsLista);
  const chacaraPor = tipoLido.error
    ? null
    : new Map(
        ((tipoLido.data ?? []) as { id: string; property_type: string | null; detalhes_anuncio: { chacara?: unknown } | null }[])
          .filter((r) => ehChacara(r.property_type))
          .map((r) => [r.id, faltaChacara(normalizarChacara(r.detalhes_anuncio?.chacara))]),
      );
  // E102-B: "Não tem internet" (qualquer tipo com a pergunta) barra pelo padrão mínimo.
  const semInternetPor = new Set(
    tipoLido.error
      ? []
      : ((tipoLido.data ?? []) as { id: string; property_type: string | null; detalhes_anuncio: unknown }[])
          .filter((r) => !temInternet(tipoInternetDoAnuncio(r.property_type, r.detalhes_anuncio)))
          .map((r) => r.id),
  );
  // FOTO-NA-HORA-B: provas de nível anteriores à regra ainda no prazo (sem a 0242, erro → nada aparece).
  const provasLidas = await cliente.from("nivel_itens").select("property_id, chave, foto_path, foto_origem, refazer_ate").in("property_id", idsLista).eq("foto_origem", "arquivo");
  const provasPor = new Map<string, { chave: string; rotulo: string; ate: string }[]>();
  const agora = new Date();
  for (const x of provasLidas.error ? [] : ((provasLidas.data ?? []) as { property_id: string; chave: string; foto_path: string | null; foto_origem: OrigemFoto; refazer_ate: string | null }[])) {
    if (!x.refazer_ate || !provaAntigaNoPrazo({ fotoOrigem: x.foto_origem, refazerAte: x.refazer_ate, fotoPath: x.foto_path }, agora)) continue;
    provasPor.set(x.property_id, [...(provasPor.get(x.property_id) ?? []), { chave: x.chave, rotulo: rotuloItem(x.chave), ate: x.refazer_ate }]);
  }
  // E640 (b): foto igual à de outro anúncio trava a publicação até a matrícula ser conferida (sem a 0309, erro → nada trava).
  const repetidaLida = await cliente.from("properties").select("id, foto_repetida_em").in("id", idsLista).not("foto_repetida_em", "is", null);
  const repetidaPor = new Set<string>(repetidaLida.error ? [] : ((repetidaLida.data ?? []) as { id: string }[]).map((r) => r.id));
  const matriculaOkPor = new Set<string>();
  if (repetidaPor.size) {
    const m = await cliente.from("property_ownership_checks").select("property_id, resultado").eq("user_id", ownerId).in("property_id", [...repetidaPor]);
    for (const r of (m.error ? [] : (m.data ?? [])) as { property_id: string | null; resultado: string | null }[]) if (r.property_id && matriculaConfereu(r.resultado)) matriculaOkPor.add(r.property_id);
  }
  // E633: a matrícula atualizada enviada (qualquer conferência dela, inclusive em revisão manual). Sem a tabela/erro → nada aparece.
  const matriculasLidas = await cliente.from("property_ownership_checks").select("property_id").eq("user_id", ownerId).in("property_id", idsLista);
  const matriculaPor = new Set<string>(matriculasLidas.error ? [] : ((matriculasLidas.data ?? []) as { property_id: string | null }[]).map((r) => r.property_id).filter((x): x is string => !!x));
  // E637: devolução da caução passada de 30 dias bloqueia o anúncio NOVO do dono até regularizar (só com a chave ligada).
  // E1248 (peça B): a pendência é a DESTE dono — de todos os contratos dos imóveis dele, não só dos imóveis listados.
  let caucaoPendente = false;
  if (CAUCAO_PRAZOS_ATIVA) caucaoPendente = await donoComCaucaoPendente(cliente, ownerId);
  const tipoEntradaPor = entrada.error ? null : new Map(((entrada.data ?? []) as { id: string; tipo_entrada: string | null }[]).map((e) => [e.id, e.tipo_entrada]));
  // Mobiliado (coordenador, 11/12): "Ainda não, vou mobiliar" (furnished false) barra quem ainda vai publicar.
  const mobiliaLida = await cliente.from("properties").select("id, furnished").in("id", idsLista);
  const mobiliaPor = mobiliaLida.error ? null : new Map(((mobiliaLida.data ?? []) as { id: string; furnished: boolean | null }[]).map((e) => [e.id, e.furnished]));
  const internetPor = entrada.error ? null : new Map(((entrada.data ?? []) as { id: string; internet_mbps: number | null }[]).map((e) => [e.id, Number(e.internet_mbps) || 0]));
  const declPor = new Map<string, { chave: string; confirmado: boolean; versao_lista?: number | null }[]>();
  const confortoLido = !conforto.error;
  for (const d of (conforto.data ?? []) as { property_id: string; chave: string; confirmado: boolean; versao_lista?: number | null }[]) {
    declPor.set(d.property_id, [...(declPor.get(d.property_id) ?? []), d]);
  }
  const fotosPor = new Map<string, number>();
  for (const f of (fotos ?? []) as { property_id: string }[]) fotosPor.set(f.property_id, (fotosPor.get(f.property_id) ?? 0) + 1);
  // E-DOC-VIGENTE (Relay 47): vale o APROVADO mais recente; um envio novo em análise (ou recusado) não o rebaixa.
  const docPor: Map<string, StatusDocumento> = statusPorImovel((docs ?? []) as { property_id: string | null; document_status: string | null }[]);
  // E233-A: sem vaga no plano (o limite de anúncios do modelo antigo saiu); só os requisitos reais.
  for (const p of lista) {
    const f = fatosDaLinha(p, fotosPor.get(p.id) ?? 0, docPor.get(p.id) ?? "none");
    // O padrão mínimo é condição para PASSAR a publicado; o publicado sem ele segue o prazo de adequação (D4).
    if (confortoLido && p.status !== "active") f.confortoFaltam = itensFaltantes(declPor.get(p.id) ?? []).length;
    // 61-B: o tipo de entrada só barra o anúncio NOVO (rascunho); o que já foi publicado segue sem bloqueio retroativo.
    if (tipoEntradaPor && p.status === "draft") f.tipoEntradaOk = !tipoEntradaBloqueia({ tipoEntrada: tipoEntradaPor.get(p.id), jaPublicado: false });
    // FILTROS-1 (E39): o anúncio novo só publica com a velocidade da internet (o publicado sem ela segue no ar).
    if (internetPor && p.status === "draft") f.internetOk = (internetPor.get(p.id) ?? 0) > 0;
    // TIPO-CHACARA-B: chácara/sítio só passa a publicado com acesso, tipo de internet e o ponto marcado no mapa.
    if (chacaraPor?.has(p.id) && p.status !== "active") f.chacaraFaltam = chacaraPor.get(p.id);
    // E102-B: sem internet no imóvel, não passa a publicado; o motivo é a falta de internet, não os Mbps em branco.
    if (semInternetPor.has(p.id) && p.status !== "active") f.semInternet = true;
    // Mobiliado (coordenador, 11/12): "Ainda não, vou mobiliar" não passa a publicado; o publicado segue no ar.
    if (mobiliaPor && bloqueiaPorMobilia(mobiliaPor.get(p.id), p.status)) f.semMobilia = true;
    if (provasPor.has(p.id)) f.provasParaRefazer = provasPor.get(p.id);
    // E640 (b): a trava vale para quem ainda vai publicar; a matrícula conferida a resolve.
    if (p.status !== "active" && repetidaPor.has(p.id) && !matriculaOkPor.has(p.id)) f.fotoRepetidaAberta = true;
    // E633: a matrícula atualizada é prova de titularidade de quem AINDA VAI publicar; o publicado segue sem item.
    if (!matriculasLidas.error) {
      f.matriculaObrigatoria = MATRICULA_OBRIGATORIA;
      if (p.status !== "active") f.matriculaEnviada = matriculaPor.has(p.id);
    }
    // E637: quem ainda vai publicar não passa com devolução de caução em atraso; o já publicado segue no ar.
    if (caucaoPendente && p.status !== "active") f.caucaoDevolucaoPendente = true;
    mapa.set(p.id, f);
  }
  if (opcoes.qualificacaoDoRascunho) {
    // C4: o draft_data vem pela RPC (coluna sensível). E556: ele é a FONTE do rascunho (a mesma do editor). Uma leitura
    // que falha tenta de novo uma vez; se ainda falhar, o rascunho sai do mapa — o card não mostra um percentual de
    // outra fonte (as colunas), que mudava de um carregamento para outro.
    // ORDEM-DUET-1894: pelo leitor único do rascunho (o mesmo da barreira da publicação e do editor).
    const lerRascunho = (id: string) => lerRascunhoDoDonoComErro(cliente, id);
    const semRascunho = new Set<string>();
    await Promise.all(
      lista
        .filter((p) => p.status === "draft")
        .map(async (p) => {
          let { rascunho: draftData, erro: e } = await lerRascunho(p.id);
          if (e) ({ rascunho: draftData, erro: e } = await lerRascunho(p.id));
          const f = mapa.get(p.id);
          if (e) {
            semRascunho.add(p.id);
            return;
          }
          if (!f || !draftData) return;
          f.qualificacaoOk = declaracoesDoRascunhoOk(draftData, f);
          // ORDEM-DUET-2166 (t2123, 53 × 50): a mesma base do assistente (aceiteIaOk: aceiteValido no anúncio novo) — o
          // rascunho que ainda vai publicar tem o aceite do termo da IA por fazer; o draft_data com a chave decide por cima.
          f.aceiteIaOk = false;
          // E556: todos os itens que o editor lê do estado vêm do draft_data, pela mesma função do editor.
          mapa.set(p.id, fatosDoRascunho(draftData, f));
        }),
    );
    for (const id of semRascunho) mapa.delete(id);
  }
  return mapa;
}

/**
 * E1248 (peça B, B1 a B8): o dono tem alguma devolução de caução em atraso? Lê os imóveis DELE (todos, não só os pedidos:
 * a pendência do imóvel X trava o anúncio novo do imóvel Y), os contratos desses imóveis e só então as linhas de prazos.
 * O morador, o responsável local e a equipe não herdam a pendência de ninguém. Leitura falhou → não trava (como antes).
 */
async function donoComCaucaoPendente(cliente: Cliente, ownerId: string): Promise<boolean> {
  const imoveis = await cliente.from("properties").select("id").eq("owner_id", ownerId);
  const idsImoveis = imoveis.error ? [] : ((imoveis.data ?? []) as { id: string }[]).map((p) => p.id);
  if (!idsImoveis.length) return false;
  const contratos = await cliente.from("contratos").select("id").in("property_id", idsImoveis);
  const idsContratos = contratos.error ? [] : ((contratos.data ?? []) as { id: string }[]).map((c) => c.id);
  if (!idsContratos.length) return false;
  const pend = await cliente.from("caucao_prazos").select("contrato_id").in("contrato_id", idsContratos).not("pendencia_em", "is", null).is("devolvida_em", null).limit(1);
  return !pend.error && (pend.data ?? []).length > 0;
}

export async function prontidaoDosImoveis(cliente: Cliente, ownerId: string, ids?: string[], opcoes: OpcoesFatos = {}): Promise<Map<string, Prontidao>> {
  const mapa = new Map<string, Prontidao>();
  for (const [id, f] of await fatosDosImoveis(cliente, ownerId, ids, opcoes)) mapa.set(id, prontidaoAnuncio(f));
  return mapa;
}

export async function prontidaoDoImovel(cliente: Cliente, ownerId: string, id: string): Promise<Prontidao | null> {
  return (await prontidaoDosImoveis(cliente, ownerId, [id])).get(id) ?? null;
}
