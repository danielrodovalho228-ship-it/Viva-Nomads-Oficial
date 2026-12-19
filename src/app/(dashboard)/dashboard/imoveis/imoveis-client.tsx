"use client";

import { plural } from "@/lib/plural";
import { ConfirmarExcluirRascunho } from "@/components/anuncio/confirmar-excluir-rascunho";
import { imovelPublicado } from "@/lib/anuncio/publicados";
import { gruposRascunhosDuplicados, idsRascunhosDuplicados } from "@/lib/anuncio/rascunhos-duplicados";
import { useState } from "react";
import Link from "@/components/ui/link";
import { Plus, Bath, BedDouble, Home, Handshake, Trash2 } from "lucide-react";
import { selosDaFoto } from "@/lib/cartao-selos-foto";
import { SelosFoto } from "@/components/property/selos-foto";
import { copiarAnuncio, deleteProperty } from "@/lib/data/actions";
import { useRouter } from "next/navigation";
import { PageTitle, EmptyState } from "@/components/dashboard/primitives";
import { Button, ButtonLink } from "@/components/ui/button";
import { ReadyToLiveBadge } from "@/components/ui/badge";
import { BrandImage } from "@/components/brand-image";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import { useDemoMode, DemoBadge } from "@/lib/demo/demo-mode";
import { useExemplos } from "@/lib/demo/usar-exemplos";
import type { Property, PropertyStatus } from "@/lib/types";
import { avisoExcluirRascunho, rotuloExcluirRascunho } from "@/lib/anuncio/excluir-rascunho";
import { faixaDocumentoAprovado, hrefParaMelhorar, pendenciasComPrazo, type Prontidao } from "@/lib/anuncio/prontidao";
import { hrefPassoDoRascunho } from "@/lib/anuncio/destino-pendencia";
import { pendenciasParaPublicar } from "@/lib/anuncio/pendencias-para-publicar";
import { CONVITE_ADICIONAR_FOTOS, hrefContinuarRascunho, hrefFotosDoCartao, mostrarPrecoNoCartao, SEM_FOTOS_AINDA, textoPassoQueFalta, tituloNaLista } from "@/lib/anuncio/cartao-rascunho";
import { cn, formatBRL } from "@/lib/utils";
import { PrecoComContexto } from "@/components/preco/preco-com-contexto";
import { mesesDoCartao, rotuloPreco } from "@/lib/cartao-preco";
import { precoDoImovel, ROTULO_MENSAL, ROTULO_TOTAL_MES } from "@/lib/precos";
import { totalDoCartaoDoDono } from "@/lib/cartao-modelo";
import { EstadoDoAnuncio } from "@/components/anuncio/estado-anuncio";
import { estadoDoDono } from "@/lib/central/revisao-anuncio";
import { linhaDaPausaNoCartao } from "@/lib/anuncio/pausa";
import { destinoDoCartao } from "@/lib/anuncio/destino-cartao";
import { ORDENS, abasVisiveis, anunciosDaLista, filtrarEOrdenar, juntarCopiasAoPai, paginarAnuncios, textoContagemLista, textoMostrarMais, type AbaEstado, type OrdemLista } from "@/lib/anuncio/lista-meus-imoveis";

/** E511: a barra da lista (abas, busca, ordem) aparece a partir desta quantidade de imóveis. */
const MIN_BARRA = 4;
import { linhaDoNivel, linhasDoCartao, rotuloDoNivel, type CartaoDoImovel } from "@/lib/painel/imoveis-e-interessados";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import { disponivelDoPrecoNoCartaoDoDono } from "@/lib/painel/ocupacao-meus-imoveis";
import { escalaDaBarra } from "@/lib/estilo/barra-progresso";
import { BuscaPropria } from "@/lib/busca-propria";

/** Rótulo + tom do status do anúncio (rascunho/ativo/pausado/arquivado). */
const STATUS_META: Record<PropertyStatus, { label: string; tone: string }> = {
  draft: { label: "Rascunho", tone: "bg-amber-50 text-amber-700" },
  active: { label: "Ativo", tone: "bg-sage-100 text-forest" },
  paused: { label: "Pausado", tone: "bg-surface-2 text-muted" },
};

const hasPhoto = (s?: string) =>
  typeof s === "string" && (/^https?:\/\//.test(s) || s.startsWith("/"));

/**
 * Lista "Anúncios" (E1488, 14/12; antes "Meus imóveis"). O título da página é o nome da aba (E1421). Em modo demonstração (admin) a fonte vira o seed em
 * memória (8 imóveis fictícios); desligado, volta à lista real do servidor.
 */
export function MyPropertiesClient({
  properties: real,
  prontidao = {},
  pausas = {},
  revisoes = {},
  cartoes = {},
  ocupacao = {},
}: {
  properties: Property[];
  prontidao?: Record<string, Prontidao>;
  pausas?: Record<string, string | null>;
  /** Central, fatia 1b: a última revisão de cada anúncio novo (à espera, ou devolvido com o motivo). */
  revisoes?: Record<string, { estado: string; motivo: string | null }>;
  /** E1467, fatia 2: os números do cartão e a linha do nível, por imóvel publicado (lidos no servidor). */
  cartoes?: Record<string, CartaoDoImovel>;
  /** E1425 (tela 7 do mockup menu-destinos): a linha da ocupação de cada casa no ar (lida no servidor). Sem leitura, sem linha. */
  ocupacao?: Record<string, string>;
}) {
  const { on: demoOn } = useDemoMode();
  // E1324 (PR 2): a identidade não é condição para publicar — saiu do cartão (o E699 (a) a punha no "Falta para publicar").
  // Ids excluídos nesta sessão (rascunhos descartados) — some da lista na hora.
  const [removidos, setRemovidos] = useState<Set<string>>(new Set());
  const [excluindo, setExcluindo] = useState<string | null>(null);
  // E953: a confirmação abre como painel no cartão; o erro fica DENTRO do cartão; o sucesso avisa perto do topo da lista.
  const [confirmandoExcluir, setConfirmandoExcluir] = useState<string | null>(null);
  const [erroNoCartao, setErroNoCartao] = useState<Record<string, string>>({});
  // A1: "Copiar como novo anúncio" cria um rascunho novo e abre-o no cadastro.
  const router = useRouter();
  const [copiando, setCopiando] = useState<string | null>(null);
  async function copiar(id: string) {
    setCopiando(id);
    setErroNoCartao((e) => ({ ...e, [id]: "" }));
    const r = await copiarAnuncio(id).catch(() => ({ ok: false as const, erro: "Sem conexão. Confira a internet e tente de novo." }));
    if (r.ok) {
      router.push(`/dashboard/imoveis/novo?draft=${r.id}`);
      return;
    }
    setCopiando(null);
    setErroNoCartao((e) => ({ ...e, [id]: r.erro }));
  }
  const [avisoExcluido, setAvisoExcluido] = useState(false);
  // E980: os exemplos chegam sob demanda (só com a demonstração ligada).
  const exemplos = useExemplos(demoOn);
  const properties = (demoOn ? (exemplos?.DEMO_PROPERTIES ?? []) : real).filter((p) => !removidos.has(p.id));

  const duplicados = idsRascunhosDuplicados(properties);
  // E383: de cada grupo de rascunhos repetidos, só o mais recente aparece; as cópias ficam atrás de "ver cópias".
  const grupos = gruposRascunhosDuplicados(properties);
  const copiasDe = new Map(grupos.map((g) => [g[0], g.slice(1)] as const));
  const copias = new Set(grupos.flatMap((g) => g.slice(1)));
  const [copiasAbertas, setCopiasAbertas] = useState<Set<string>>(new Set());
  const grupoAberto = (id: string) => grupos.some((g) => g.includes(id) && copiasAbertas.has(g[0]));
  const visiveis = properties.filter((p) => !copias.has(p.id) || grupoAberto(p.id));
  // E511: abas de estado, busca, ordem e "Mostrar mais" (antes, 27+ cartões de uma vez). A barra aparece a partir de
  // MIN_BARRA imóveis; abaixo disso a lista é curta e a barra só ocuparia lugar.
  const [aba, setAba] = useState<AbaEstado>("todos");
  const [busca, setBusca] = useState("");
  const [ordem, setOrdem] = useState<OrdemLista>("recentes");
  const [paginas, setPaginas] = useState(1);
  // E624: a unidade de toda contagem é o ANÚNCIO (cópias de rascunho abertas não contam) — abas, "N imóveis",
  // "Mostrando N de T" e "Mostrar mais" leem o mesmo número.
  const anuncios = anunciosDaLista(properties, copias);
  const comBarra = anuncios.length >= MIN_BARRA;
  // E514: as cópias abertas ficam logo depois do cartão-pai (antes, iam para o fim da lista).
  const filtrada = juntarCopiasAoPai(comBarra ? filtrarEOrdenar(visiveis, { aba, busca, ordem }) : visiveis, copiasDe);
  const pagina = paginarAnuncios(filtrada, copias, paginas);
  const abas = abasVisiveis(anuncios);

  const semErroDo = (id: string) => (e: Record<string, string>) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== id));
  function abrirExcluir(id: string) {
    setErroNoCartao(semErroDo(id));
    setAvisoExcluido(false);
    setConfirmandoExcluir(id);
  }
  function cancelarExcluir(id: string) {
    setConfirmandoExcluir(null);
    setErroNoCartao(semErroDo(id));
    // O foco volta para a lixeira daquele cartão.
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-excluir-id="${id}"]`)?.focus());
  }
  async function excluirRascunho(id: string) {
    setErroNoCartao(semErroDo(id));
    setExcluindo(id);
    const res = await semQuedaDeRede(deleteProperty(id));
    setExcluindo(null);
    if (res.ok) {
      setConfirmandoExcluir(null);
      setRemovidos((s) => new Set(s).add(id));
      setAvisoExcluido(true);
    } else setErroNoCartao((e) => ({ ...e, [id]: res.error ?? "Não foi possível excluir o rascunho agora. Tente de novo." }));
  }

  return (
    <>
      <PageTitle
        title="Anúncios"
        subtitle="Gerencie seus anúncios e o status de publicação."
        action={
          <div className="flex items-center gap-2">
            {demoOn && <DemoBadge />}
            <ButtonLink href="/dashboard/imoveis/novo" variant="gold">
              <Plus className="h-4 w-4" /> Anunciar uma casa
            </ButtonLink>
          </div>
        }
      />
      {/* E953: o sucesso da exclusão é anunciado aqui (região viva sempre presente); o erro fica dentro do cartão. */}
      <div role="status" aria-live="polite" data-testid="imoveis-aviso-exclusao">
        {avisoExcluido && (
          <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800" data-testid="imoveis-excluido">
            Rascunho excluído
          </p>
        )}
      </div>

      {properties.length === 0 ? (
        <EmptyState ilustracao="anunciar"
          title="Você ainda não tem imóveis"
          text="Comece pelas fotos do seu imóvel: o resto do cadastro vem depois."
          action={
            <ButtonLink href="/dashboard/imoveis/novo" variant="secondary">
              Cadastrar imóvel
            </ButtonLink>
          }
        />
      ) : (
        <div className="grid gap-4">
          {comBarra && (
            <div className="grid gap-3" data-testid="imoveis-barra">
              <div role="group" aria-label="Estado do anúncio" className="flex gap-2 overflow-x-auto" data-testid="imoveis-abas">
                {abas.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    aria-pressed={aba === a.id}
                    onClick={() => {
                      setAba(a.id);
                      setPaginas(1);
                    }}
                    className={cn(
                      "inline-flex h-11 shrink-0 items-center gap-1 rounded-lg border px-3 text-sm font-semibold",
                      aba === a.id ? "border-forest bg-sage-100 text-forest" : "border-line bg-white text-ink",
                    )}
                    data-testid={`imoveis-aba-${a.id}`}
                  >
                    {a.rotulo} <span className="tabular-nums text-muted">({a.n})</span>
                  </button>
                ))}
              </div>
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_14rem]">
                <label className="block">
                  {/* E1489: a página tem busca própria — a faixa do topo fica sem a sua. */}
                  <BuscaPropria />
                  <span className="sr-only">Buscar por nome, bairro ou cidade</span>
                  <input
                    type="search"
                    value={busca}
                    onChange={(e) => {
                      setBusca(e.target.value);
                      setPaginas(1);
                    }}
                    placeholder="Buscar por nome, bairro ou cidade"
                    className="h-11 w-full rounded-lg border border-line bg-white px-3 text-base text-ink"
                    data-testid="imoveis-busca"
                  />
                </label>
                <label className="block">
                  <span className="sr-only">Ordenar</span>
                  <select
                    value={ordem}
                    onChange={(e) => {
                      setOrdem(e.target.value as OrdemLista);
                      setPaginas(1);
                    }}
                    className="h-11 w-full rounded-lg border border-line bg-white px-3 text-base text-ink"
                    data-testid="imoveis-ordem"
                  >
                    {ORDENS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.rotulo}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="text-sm text-muted" role="status" data-testid="imoveis-contagem">
                {textoContagemLista(pagina)}
              </p>
            </div>
          )}
          {comBarra && pagina.total === 0 && (
            <p className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink" data-testid="imoveis-sem-resultado">
              Nenhum imóvel com esse filtro. Troque a aba ou apague a busca.
            </p>
          )}
          {pagina.visiveis.map((p) => {
            const demoItem = demoOn;
            const stats = demoItem ? exemplos?.DEMO_PROPERTY_STATS[p.id] : undefined;
            const comp = prontidao[p.id];
            // E1331 (PR 2): contagem, percentagem e a 1.ª etapa com pendência saem da MESMA função (a do Passo 10).
            const pend = comp ? pendenciasParaPublicar(comp) : null;
            // Sem a prontidão lida (falha de leitura), o assistente decide pelo que está gravado — nunca um passo inventado.
            const continuar = pend ? hrefContinuarRascunho(pend, p.id) : hrefPassoDoRascunho(p.id);
            // E510: foto e título levam ao mesmo destino dos botões do cartão (ativo → página; rascunho → onde parou;
            // pausado → editor). Na demonstração, o título segue como texto (não há edição de verdade).
            const destino = destinoDoCartao({ id: p.id, status: p.status, retomar: continuar });
            // E1425 (tela 7, decisão do Gerente de 13/12/2026): "anúncio parado por você" só quando o dono pausou.
            const pausaDoDono = linhaDaPausaNoCartao(p.status, pausas[p.id] ?? null);
            const temFoto = hasPhoto(p.photos[0]);
            return (
              <div
                key={p.id}
                className="flex flex-col gap-4 rounded-xl border border-sage-200 bg-white p-4 sm:flex-row"
                data-testid="meu-anuncio"
                data-imovel={p.id}
              >
                {/* E510: a foto é clicável em todo estado (o mesmo destino do título; fora da ordem de tabulação, o título já é o
                    link). `contents`: o link não cria caixa — a foto segue 4:3 e sem esticar com o cartão (E311, #1724). */}
                {/* E416 (05/11): os selos do anúncio sobre a foto, a mesma fileira da vitrine (sem coração aqui). */}
                {/* t622 (ORDEM-2038 §2): sem foto, não há moldura — nem caixa 4:3 vazia, nem selos sobre o nada. O aviso
                    "Sem fotos ainda · Adicionar fotos" mora no corpo do cartão (abaixo). */}
                {temFoto && (
                  <div className="relative w-full shrink-0 sm:w-48 sm:self-start" data-testid="meu-anuncio-foto">
                    <Link href={destino} tabIndex={-1} aria-hidden className="contents" data-testid="cartao-foto-link">
                      <BrandImage
                        src={p.photos[0]}
                        alt={tituloNaLista(p)}
                        sizes="200px"
                        className="aspect-[4/3] w-full shrink-0 sm:w-48 sm:self-start"
                        substituto={<IlustracaoViva nome="anunciar" className="h-24 w-32" />}
                      />
                    </Link>
                    <SelosFoto
                      semCoracao
                      selos={selosDaFoto({ precoJusto: !!p.precoJusto, pets: !!p.petsAllowed, nivel: p.nivel, nivelVistoriado: p.nivelVistoriado, negocia: !!p.negociacao?.aceita })}
                    />
                  </div>
                )}
                {/* E1467 (cura da ronda de produção, 12/12): sem foto guardada, o lugar da foto mostra o substituto desenhado
                    (a casa da Viva) — nunca o bloco cinzento cru. O convite "Sem fotos ainda · Adicionar fotos" segue no corpo. */}
                {!temFoto && (
                  <div className="grid aspect-[4/3] w-full shrink-0 place-items-center rounded-xl border border-sage-200 bg-white sm:w-48 sm:self-start" data-testid="meu-anuncio-sem-foto" aria-hidden>
                    <IlustracaoViva nome="anunciar" className="h-24 w-32" />
                  </div>
                )}
                <div className="flex flex-1 flex-col">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* 64-B: o selo vira o menu de pausa (demonstração: só o selo). */}
                    {demoItem ? (
                      <span className={cn("rounded-full px-3 py-1 text-xs font-medium", STATUS_META[p.status].tone)}>{STATUS_META[p.status].label}</span>
                    ) : (
                      <EstadoDoAnuncio id={p.id} status={p.status} motivo={pausas[p.id] ?? null} />
                    )}
                    {p.status === "draft" && estadoDoDono(revisoes[p.id]) && (
                      <span className="rounded-full bg-sage-100 px-3 py-1 text-xs font-semibold text-forest" data-testid="cartao-revisao">
                        {estadoDoDono(revisoes[p.id])!.rotulo}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-full border border-sage-200 px-3 py-1 text-xs font-medium text-ink">
                      {p.ownershipType !== "own" ? (
                        <>
                          <Handshake className="h-3.5 w-3.5 text-sage" /> {p.ownershipType === "managed" ? "Administrado" : "Operado"}
                        </>
                      ) : (
                        <>
                          <Home className="h-3.5 w-3.5 text-forest" /> Próprio
                        </>
                      )}
                    </span>
                    {p.readyToLiveBadge && <ReadyToLiveBadge />}
                    {/* E416 (05/11): o nível foi para os selos da foto (acima), junto dos outros. */}
                    {demoItem && <DemoBadge />}
                    {/* E383: o mais recente do grupo diz quantas cópias há e abre/fecha as cópias; cada cópia aberta se
                        marca para o dono decidir excluir. */}
                    {(copiasDe.get(p.id)?.length ?? 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => setCopiasAbertas((s) => { const n = new Set(s); if (n.has(p.id)) n.delete(p.id); else n.add(p.id); return n; })}
                        aria-expanded={copiasAbertas.has(p.id)}
                        className="inline-flex min-h-8 items-center rounded-full border border-amber-200 bg-white px-3 text-xs font-medium text-amber-800"
                        data-testid="rascunho-copias"
                      >
                        {copiasDe.get(p.id)!.length === 1 ? "1 cópia deste rascunho" : `${copiasDe.get(p.id)!.length} cópias deste rascunho`} · {copiasAbertas.has(p.id) ? "ocultar" : "ver"}
                      </button>
                    )}
                    {copias.has(p.id) && duplicados.has(p.id) && (
                      <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700" data-testid="rascunho-duplicado">
                        Rascunho duplicado — excluir?
                      </span>
                    )}
                  </div>
                  {/* E510: o título é link em todo estado. Só o anúncio no ar tem página pública (rascunho e pausado davam 404 —
                      t249 D-V7): nos outros ele leva à edição, como "Continuar editando" / "Editar". */}
                  {demoItem ? (
                    <span className="mt-2 font-title text-lg font-semibold text-ink">{tituloNaLista(p)}</span>
                  ) : (
                    <Link href={destino} className="mt-2 font-title text-lg font-semibold text-ink hover:text-forest" data-testid="cartao-titulo-link">
                      {tituloNaLista(p)}
                    </Link>
                  )}
                  {pausaDoDono && (
                    <p className="mt-1 text-sm text-muted" data-testid="cartao-pausado-por-voce">
                      {pausaDoDono}
                    </p>
                  )}
                  {p.status === "draft" && revisoes[p.id]?.estado === "devolvido" && revisoes[p.id]?.motivo && (
                    <p className="mt-1 text-sm text-ink" data-testid="cartao-revisao-motivo">
                      O que a equipe pediu: {revisoes[p.id]!.motivo}
                    </p>
                  )}
                  <div className="mt-1 flex gap-4 text-sm text-muted">
                    {/* E1331 (PR 2): zero não aparece como dado — sem quartos/banheiros, sem o ícone. */}
                    {p.bedrooms > 0 && (
                      <span className="inline-flex items-center gap-1" data-testid="cartao-quartos">
                        <BedDouble className="h-4 w-4" /> {p.bedrooms}
                      </span>
                    )}
                    {p.bathrooms > 0 && (
                      <span className="inline-flex items-center gap-1" data-testid="cartao-banheiros">
                        <Bath className="h-4 w-4" /> {p.bathrooms}
                      </span>
                    )}
                    {stats && (
                      <span className="text-xs">
                        {stats.leads} {plural(stats.leads, "interessado", "interessados")} · {stats.views} visualizações
                      </span>
                    )}
                  </div>
                  {/* t622 (ORDEM-2038 §2): sem foto, uma linha no corpo (sem caixa, sem proporção) com o convite às fotos —
                      rascunho → passo Fotos; fora do cadastro → seção Fotos do editor. E383: nunca o "nome" da foto de teste. */}
                  {!temFoto && (
                    <p className="mt-2 text-sm text-muted" data-testid="cartao-sem-fotos">
                      {SEM_FOTOS_AINDA}
                      {!demoItem && (
                        <>
                          {" · "}
                          <Link href={hrefFotosDoCartao(p)} className="relative font-medium text-forest underline underline-offset-4 after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 after:content-['']" data-testid="cartao-adicionar-fotos">
                            {CONVITE_ADICIONAR_FOTOS}
                          </Link>
                        </>
                      )}
                    </p>
                  )}
                  {/* E1467, fatia 2 (painéis, 12/12): o cartão do anúncio publicado mostra os números que importam —
                      interessados, estadias e favoritos ("—" quando a leitura falhou, nunca um zero falso) — e a linha do
                      nível com o próximo passo. As outras ações (Desempenho, Cartão, a página) vivem dentro do anúncio. */}
                  {!demoItem && imovelPublicado(p) && (
                    <dl className="mt-3 grid grid-cols-3 gap-2 text-sm" data-testid="meu-anuncio-numeros">
                      {linhasDoCartao(cartoes[p.id]?.numeros).map((l) => (
                        <div key={l.id} className="rounded-lg bg-surface-2 px-3 py-2" data-testid={`meu-anuncio-${l.id}`}>
                          <dt className="text-xs text-muted">{l.rotulo}</dt>
                          <dd className="font-medium text-ink tabular-nums">{l.valor}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {!demoItem && imovelPublicado(p) && (() => {
                    const n = cartoes[p.id]?.nivel;
                    const linha = n ? linhaDoNivel({ nivel: n.atual, proximo: n.proximo, falta: n.falta }) : null;
                    return linha ? (
                      <p className="mt-2 text-sm text-ink" data-testid="meu-anuncio-nivel">
                        <span className="font-medium">Nível {rotuloDoNivel(n!.atual)}. </span>
                        <Link href={`/dashboard/imoveis/${p.id}/nivel`} className="text-forest underline underline-offset-4">
                          {linha}
                        </Link>
                      </p>
                    ) : null;
                  })()}
                  {/* E1425 (mockup menu-destinos, tela 7): o estado verdadeiro da casa no ar — ocupada até quando, livre a partir de quando. */}
                  {!demoItem && p.status === "active" && ocupacao[p.id] && (
                    <p className="mt-2 text-sm text-ink" data-testid="meu-anuncio-ocupacao">
                      {ocupacao[p.id]}
                    </p>
                  )}
                  {/* Prontidão (fonte única: lib/anuncio/prontidao). "Falta" só tem
                      obrigatórios; selo/vídeo aparecem à parte, como melhoria. */}
                  {!demoItem && comp && (() => {
                    const faixa = faixaDocumentoAprovado(comp, p.status);
                    return faixa ? (
                      <p className="mt-3 rounded-lg bg-sage-100 px-3 py-2 text-xs font-medium text-forest" role="status" data-testid="faixa-documento-aprovado">
                        {/* E1331 (PR 2): só o título — os itens moram nas etapas e no Passo 10; a contagem está no resumo. */}
                        {faixa.titulo}
                      </p>
                    ) : null;
                  })()}
                  {/* E984: publicado sem o "% completo" (E567), mas a prova com prazo continua aqui — vencida, o nível cai. */}
                  {!demoItem && comp && imovelPublicado(p) && pendenciasComPrazo(comp.opcionais).length > 0 && (
                    <p className="mt-3 text-[11px] text-amber-800" data-testid="prazos-publicado">
                      Com prazo:{" "}
                      {pendenciasComPrazo(comp.opcionais).map((o, i) => {
                        const href = hrefParaMelhorar(o.key, p.id, false);
                        return (
                          <span key={o.key}>
                            {i > 0 && " · "}
                            {href ? (
                              <Link href={href} className="font-medium underline" data-testid={`melhorar-${o.key}`}>
                                {o.label}
                              </Link>
                            ) : (
                              o.label
                            )}
                          </span>
                        );
                      })}
                    </p>
                  )}
                  {/* E1331 (PR 2): a barra da função única. E1425 (tela 7, decisão do Gerente de 13/12/2026): o texto nomeia o PASSO
                      que falta ("Falta o passo das fotos…"), não conta itens; os itens soltos moram nas etapas e no Passo 10. */}
                  {!demoItem && pend && !imovelPublicado(p) && (
                    <div className="mt-3" data-testid="prontidao">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-ink" data-testid="cartao-faltam">
                          {textoPassoQueFalta(pend)}
                        </span>
                        <span className="text-muted" data-testid="cartao-pct">
                          {pend.pct}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
                        <div className="h-full w-full origin-left rounded-full bg-forest motion-safe:transition-transform" style={escalaDaBarra(pend.pct)} />
                      </div>
                    </div>
                  )}
                  {/* Conformidade (cartões uniformes, 31/10): a linha da estadia mínima, mais longa, empurrava os botões para
                      baixo só nesse cartão. O preço ocupa o espaço que sobra e quebra a linha; os botões ficam no mesmo
                      lugar em todos os cartões (e a foto não estica com a altura do cartão). */}
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3" data-testid="anuncio-rodape">
                    <div className="min-w-0 flex-1 basis-56">
                      {/* E1331 (PR 2): sem preço, sem o bloco ("Total por mês", o mensal e a estadia mínima) — "R$ 0" não é dado. */}
                      {mostrarPrecoNoCartao(precoDoImovel(p).mensal) && (
                        <>
                          <p className="text-xs text-muted" data-testid="anuncio-preco-rotulo">
                            {ROTULO_TOTAL_MES} · {ROTULO_MENSAL} {formatBRL(precoDoImovel(p).mensal)}
                          </p>
                          <PrecoComContexto rotulo={rotuloDoCartaoDoDono(p)} destaque="lg" />
                          {/* I3 (delta 2): as limpezas únicas numa linha à parte, fora do total (como na página). */}
                          {totalDoCartaoDoDono(p).limpezas && (
                            <p className="text-xs text-ink tabular-nums" data-testid="anuncio-limpezas-unicas">
                              {totalDoCartaoDoDono(p).limpezas}
                            </p>
                          )}
                        </>
                      )}
                      {/* E399-C pacote 5: só o dono vê — por que o anúncio está sem o selo "Preço justo". */}
                      {p.avisoPrecoJusto && (
                        <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-ink" data-testid="anuncio-preco-justo-aviso">
                          Sem o selo &quot;Preço justo&quot;: 30 noites no Airbnb saem por {formatBRL(p.avisoPrecoJusto.valorAirbnb)}. Para ganhar o selo, o
                          total por mês precisa ficar até {formatBRL(p.avisoPrecoJusto.ate)}.
                        </p>
                      )}
                    </div>
                    {/* Itens fictícios não têm página/edição real — sem links. */}
                    {!demoItem && (
                      <div className="flex flex-wrap gap-2">
                        {/* E1467, fatia 2 (painéis, 12/12): uma ação só no cartão do anúncio publicado — "Ver o anúncio" abre o
                            anúncio do dono (o editor), onde vivem as outras: a página pública, o Desempenho, o Cartão para
                            compartilhar e o Nível ("Neste anúncio"). O rascunho segue com "Continuar editando" (E507). */}
                        {p.status === "draft" ? (
                          <ButtonLink href={continuar} variant="secondary" size="sm">
                            Continuar editando
                          </ButtonLink>
                        ) : (
                          <ButtonLink href={`/dashboard/imoveis/${p.id}/editar`} variant="secondary" size="sm" data-testid="meu-anuncio-ver">
                            Ver o anúncio
                          </ButtonLink>
                        )}
                        {/* A1 (decisão do Daniel, cercas do coordenador): a cópia nasce rascunho, sem fotos, documento nem
                            comprovações; o título tem de mudar para publicar. Ação secundária: o primário do cartão segue o mesmo. */}
                        {p.status !== "draft" && (
                          <Button type="button" variant="ghost" size="sm" onClick={() => copiar(p.id)} disabled={copiando === p.id} data-testid="meu-anuncio-copiar">
                            {copiando === p.id ? "Copiando…" : "Copiar como novo anúncio"}
                          </Button>
                        )}
                        {/* E1368 (Gerente, 09/12/2026): o link para os parceiros do imóvel saiu — no lançamento não há
                            parceiros de serviços por imóvel, e a página ficava vazia. Volta com os convites (com a chave de ligar). */}
                        {/* Qualificação é POR IMÓVEL: cada rascunho qualifica o seu. E196: "Qualificação" abre as MESMAS 5 telas
                            do assistente (no rascunho) e é o único caminho — os requisitos e o documento ficam no "Antes de
                            publicar" da Revisão (Passo 10); a antiga página longa (/qualificar) foi absorvida. */}
                        {p.status === "draft" && (
                          <ButtonLink href={`/dashboard/imoveis/novo?draft=${p.id}&qualificacao=1`} variant="outline" size="sm" data-testid="rascunho-qualificacao">
                            Qualificação
                          </ButtonLink>
                        )}
                        {/* Excluir rascunho (item 1 do reteste — limpa órfãos). */}
                        {p.status === "draft" && (
                          <button
                            type="button"
                            // E515: o rótulo (e a confirmação) nomeia o rascunho (título e bairro), não "este rascunho".
                            aria-label={rotuloExcluirRascunho(p.title, p.neighborhood)}
                            aria-expanded={confirmandoExcluir === p.id}
                            onClick={() => abrirExcluir(p.id)}
                            disabled={excluindo === p.id}
                            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50"
                            data-testid="excluir-rascunho"
                            data-excluir-id={p.id}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    )}
                    {!demoItem && p.status !== "draft" && erroNoCartao[p.id] && (
                      <p className="w-full text-sm text-red-700" role="alert" data-testid="meu-anuncio-copiar-erro">
                        {erroNoCartao[p.id]}
                      </p>
                    )}
                    {/* E953: a confirmação abre ABAIXO da fileira de ações, na largura do cartão (nunca espremida). */}
                    {!demoItem && p.status === "draft" && confirmandoExcluir === p.id && (
                      <ConfirmarExcluirRascunho
                        id={p.id}
                        aviso={avisoExcluirRascunho(p.title, p.neighborhood)}
                        ocupado={excluindo === p.id}
                        erro={erroNoCartao[p.id] ?? null}
                        onConfirmar={() => void excluirRascunho(p.id)}
                        onCancelar={() => cancelarExcluir(p.id)}
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {/* E511: "Mostrar mais" soma outra página (12 cartões) — nunca 27+ cartões de uma vez. */}
          {pagina.restantes > 0 && (
            <Button type="button" variant="secondary" onClick={() => setPaginas((n) => n + 1)} className="justify-self-center" data-testid="imoveis-mostrar-mais">
              {textoMostrarMais(pagina.restantes)}
            </Button>
          )}
        </div>
      )}
    </>
  );
}

/**
 * E251 (d): o anúncio ainda não tem contrato. I3 (delta 2, ORDEM-DUET-2006): o total do cartão de Meus anúncios é o
 * MESMO do cartão da busca e da página ("Total por N meses (estadia mínima): R$ X", sem as limpezas únicas, que vão
 * numa linha à parte). Sem estadia mínima gravada, sem total.
 */
function rotuloDoCartaoDoDono(p: Property) {
  const r = rotuloPreco({ mensal: precoDoImovel(p).totalPorMes, meses: mesesDoCartao(undefined, p.minPeriodDays), disponivelEm: p.availableFrom });
  return { ...r, disponivel: disponivelDoPrecoNoCartaoDoDono(p.status, r.disponivel), estadia: totalDoCartaoDoDono(p).estadia };
}

