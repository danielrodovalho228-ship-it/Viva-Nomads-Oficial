"use client";

import { Children, createContext, isValidElement, useContext, useId, useState } from "react";
import { ChevronDown, PawPrint, Receipt } from "lucide-react";
import {
  FILTROS_PAINEL_VAZIOS,
  OPCOES_PORTE_PET,
  SEGMENTOS_PRECO,
  OPCOES_TIPO,
  rotuloMostrar,
  type FiltrosPainel,
} from "@/lib/busca/painel-filtros";
import { COMODIDADES_FILTRAVEIS } from "@/lib/busca/filtro-comodidades";
import { OPCOES_ACESSIBILIDADE } from "@/lib/busca/filtro-acessibilidade";
import { NOTA_ESTRUTURA_INFORMADA } from "@/lib/selos-estrutura";
import { DICA_CONTAS_INCLUIDAS, DICA_SILENCIOSO, ROTULO_CONTAS_INCLUIDAS, ROTULO_SILENCIOSO } from "@/lib/busca/filtros-pacote1";
import { TEXTO_GARANTIA_MINIMA } from "@/lib/busca/garantia-minima";
import { rotuloVerNaoMedidos } from "@/lib/busca/filtro-internet";
import {
  TEXTO_SEM_INTERNET_MEDIDA,
  faceta,
  faixasInternet,
  facetaComodidade,
  facetaInterruptor,
  facetaPorte,
  facetaUnica,
  secaoInternetVisivel,
  type Faceta,
} from "@/lib/busca/facetas";
import { NIVEIS, ROTULO_NIVEL, type Nivel } from "@/config/niveis";
import { grupoNivel } from "@/lib/busca/filtro-nivel";
import { buttonClasses } from "@/components/ui/button";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Chip } from "@/components/ui/chip";
import { ExplicacaoCinza } from "./explicacao-cinza";
import { BarraSegmentada, BarrasQuartosBanheiros, type Segmento } from "./folha-quartos";
import { ROTULO_FILTRO_NOTA_LOCACAO } from "@/lib/fiscal/nota-locacao";
import { cn } from "@/lib/utils";

/**
 * Folha "Filtros" da /buscar (ordem 314f764e; Prompt 40; E1390 à FF): no celular sobe de baixo (bottom-sheet.tsx); no
 * computador é um painel na lateral direita. Edita um RASCUNHO e mostra, ao vivo, quantos imóveis aparecem antes de
 * aplicar ("Mostrar 23 imóveis" usa a MESMA função da lista). "Limpar tudo" zera o rascunho e (E589) limpa a busca na
 * hora, com a folha aberta. Tocar de novo desliga — sem opção "Qualquer", "Ambos", "Indiferente" ou "Tanto faz".
 *
 * E1390 (decisão do Daniel, 10/12; mockup-buscar-filtros-sequencia): no topo, as duas caixas rápidas (Contas incluídas e
 * Aceita pets, com o porte dentro); depois as seções em sanfona, fechadas ao abrir, nesta ordem — Preço, Tipo de imóvel,
 * Quartos e banheiros, Comodidades, Acessibilidade, Só na Viva, Ordenar. Preço, Tipo, Nível e Ordenar saíram das
 * pílulas da barra e moram AQUI (regra E50: cada conteúdo num lugar só); as datas moram na linha de resumo da barra.
 * Nenhum filtro saiu nem mudou de nome.
 *
 * Regra de forma por tipo de controle (veredito do coordenador, QA do Prompt 40; guarda em
 * src/lib/estilo/estilo-padrao.test.ts):
 *   - chip de opção = pill (<Chip>, variante "chip");
 *   - campo (número, seleção, data) = 8 px (rounded-lg);
 *   - caixa de marcar (E1390) para as listas de duas colunas e caixa rápida de 12 px (rounded-xl);
 *   - botão "Mostrar N imóveis" = 8 px (primário de buttonClasses);
 *   - "Limpar tudo" = botão de contorno (secundário), por baixo do "Mostrar N imóveis" (E1395, rodapé empilhado do mockup).
 */
export function FolhaFiltros({
  inicial,
  contar,
  contarNaoMedidos,
  onAplicar,
  onLimpar,
  onFechar,
  garantias,
  medicoes = [],
  velocidades,
  ordem,
  opcoesOrdem = [],
  onOrdem,
}: {
  inicial: FiltrosPainel;
  contar: (f: FiltrosPainel) => number;
  /** Prompt 57 fase 2: imóveis com internet informada, mas não medida (linha "Mais N…" no fim da lista). */
  contarNaoMedidos?: (f: FiltrosPainel) => number;
  onAplicar: (f: FiltrosPainel) => void;
  /**
   * E589: "Limpar tudo" limpa a BUSCA na hora (não só o rascunho) — antes, limpar e fechar a folha sem tocar em
   * "Mostrar N imóveis" deixava o filtro preso no contador, na URL e na lista.
   */
  onLimpar?: () => void;
  onFechar: () => void;
  /** Garantias do filtro público (caução unificada + seguro-fiança). */
  garantias: { key: string; label: string }[];
  /** FILTROS-1 (E40): downloads medidos (Mbps) dos anúncios da busca atual — sem nenhum, a seção de internet some. */
  medicoes?: number[];
  /** E1078: as velocidades da busca (a medida, ou a informada sem medição) — a base da seção "Velocidade". */
  velocidades?: number[];
  /** E1390: a ordenação mora na última seção (vale na hora; não muda a contagem). */
  ordem?: string;
  opcoesOrdem?: [string, string][];
  onOrdem?: (v: string) => void;
}) {
  const [rascunho, setRascunho] = useState<FiltrosPainel>(inicial);
  const n = contar(rascunho);
  // Pista 3 (ORDEM-DUET-2302): o total da busca que vale agora (a que a folha recebeu).
  const nAplicado = contar(inicial);
  const extras = contarNaoMedidos ? contarNaoMedidos(rascunho) : 0;
  // Adendo 3 (E40): a seção só existe com medição na busca; aí as três faixas, cada uma com a contagem.
  const medidaVisivel = secaoInternetVisivel(medicoes);
  const internetVisivel = secaoInternetVisivel(velocidades ?? medicoes);
  const faixas = faixasInternet(velocidades ?? medicoes);
  const muda = <K extends keyof FiltrosPainel>(k: K, v: FiltrosPainel[K]) => setRascunho((x) => ({ ...x, [k]: v }));
  /** Escolha única: tocar na escolhida desliga o filtro (volta ao valor vazio). */
  const alterna = <K extends "maxPrice" | "tipo" | "petPorte" | "garantia" | "internetMin">(k: K, v: FiltrosPainel[K]) =>
    setRascunho((x) => ({ ...x, [k]: x[k] === v ? FILTROS_PAINEL_VAZIOS[k] : v }));
  // E452: o Nível só aparece com nível para escolher (ou um já escolhido).
  const porNivel = Object.fromEntries(NIVEIS.map((v) => [v, contar({ ...rascunho, nivelMin: v })])) as Record<Nivel, number>;
  const nivel = grupoNivel(porNivel, rascunho.nivelMin ?? "");
  const [abertas, setAbertas] = useState<Set<string>>(() => new Set());
  const alternaSecao = (id: string) =>
    setAbertas((s) => {
      const novo = new Set(s);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  const secao = (id: string) => ({ id, aberta: abertas.has(id), onAlternar: () => alternaSecao(id) });
  const acess = rascunho.acessibilidade ?? [];

  return (
    <BottomSheet
      open
      onClose={onFechar}
      title="Filtros"
      lateral
      testId="painel-filtros"
      footer={
        // E1395 (MOCKUP-E1390): o rodapé empilhado do mockup — "Mostrar N imóveis" (cheio) por cima, "Limpar tudo"
        // (contorno) por baixo, os dois a toda a largura.
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => onAplicar(rascunho)}
            // Pista 3 (ORDEM-DUET-2302): a folha nunca LEVA de uma lista com imóveis a uma vazia (E15); já na lista vazia,
            // aplicar não piora nada — e é o único jeito de tirar SÓ um filtro (o preço saiu da pílula no E1390; t113).
            disabled={n === 0 && extras === 0 && nAplicado > 0}
            data-testid="aplicar-filtros"
            data-total={n}
            data-nao-medidos={extras}
            className={buttonClasses({ className: "w-full px-4 tabular-nums sm:px-6" })}
          >
            {n === 0 && extras > 0 ? rotuloVerNaoMedidos(extras) : <>{rotuloMostrar(n)}</>}
          </button>
          <button
            type="button"
            onClick={() => {
              setRascunho(FILTROS_PAINEL_VAZIOS);
              onLimpar?.();
            }}
            data-testid="limpar-tudo"
            className={buttonClasses({ variant: "secondary", className: "w-full px-4 sm:px-6" })}
          >
            Limpar tudo
          </button>
          {/* E6: a contagem nunca muda em silêncio — o leitor de tela ouve o novo total a cada escolha. */}
          <span className="sr-only" role="status" aria-live="polite" data-testid="painel-total-anuncio">
            {rotuloMostrar(n)}
          </span>
        </div>
      }
    >
      <div className="space-y-6">
        {/* E1390: as caixas rápidas do topo (FF). O porte do pet mora dentro de "Aceita pets". */}
        {/* Pista 3 (ORDEM-DUET-2302): num Grupo, para a caixa em cinza ter a linha que a explica (E1384). */}
        <Grupo titulo="Filtros rápidos" escondido testId="caixas-rapidas" grade>
          <CaixaRapida
            f={facetaInterruptor(contar, rascunho, "contasOnly")}
            ativo={!!rascunho.contasOnly}
            title={DICA_CONTAS_INCLUIDAS}
            onClick={() => muda("contasOnly", !rascunho.contasOnly)}
            testId="faceta-contas"
            icone={<Receipt className="h-5 w-5" aria-hidden />}
          >
            {ROTULO_CONTAS_INCLUIDAS}
          </CaixaRapida>
          <CaixaRapida
            f={facetaInterruptor(contar, rascunho, "petsOnly")}
            ativo={rascunho.petsOnly}
            onClick={() => setRascunho((x) => ({ ...x, petsOnly: !x.petsOnly, petPorte: "" }))}
            testId="faceta-pets"
            icone={<PawPrint className="h-5 w-5" aria-hidden />}
          >
            Aceita pets
          </CaixaRapida>
        </Grupo>
        {rascunho.petsOnly && (
          <div data-testid="painel-porte-pet">
            <Grupo titulo="Porte do pet">
              {OPCOES_PORTE_PET.map((o) => (
                <ChipFaceta key={o.valor} f={facetaPorte(contar, rascunho, o.valor)} ativo={rascunho.petPorte === o.valor} onClick={() => alterna("petPorte", o.valor)} testId={`faceta-porte-${o.valor}`}>
                  {o.rotulo}
                </ChipFaceta>
              ))}
            </Grupo>
          </div>
        )}

        <div className="border-t border-line">
          <Secao {...secao("preco")} titulo="Preço" ativos={rascunho.maxPrice || rascunho.minPrice ? 1 : 0}>
            {/* E1395 (MOCKUP-E1390, passo 4): a barra segmentada do mockup — três tetos e o mínimo "5.000+". Tocar no
                escolhido desliga; um exclui o outro. O cinza (0 imóveis com os outros filtros) é o mesmo da barra de Quartos. */}
            <div data-testid="painel-preco">
              <BarraSegmentada
                titulo="Total por mês"
                nome="preco"
                tituloEscondido
                algoEscolhido={!!rascunho.maxPrice || !!rascunho.minPrice}
                itens={SEGMENTOS_PRECO.map((o): Segmento => {
                  const max = o.max ?? 0;
                  const min = o.min ?? 0;
                  const ativo = (rascunho.maxPrice ?? 0) === max && (rascunho.minPrice ?? 0) === min;
                  return {
                    chave: o.rotulo,
                    rotulo: o.rotulo,
                    ativo,
                    f: faceta(contar({ ...rascunho, maxPrice: max, minPrice: min }), ativo),
                    testId: min ? `faceta-preco-min-${min}` : `faceta-preco-${max}`,
                    onClick: () => setRascunho((x) => (ativo ? { ...x, maxPrice: 0, minPrice: 0 } : { ...x, maxPrice: max, minPrice: min })),
                  };
                })}
              />
            </div>
          </Secao>

          <Secao {...secao("tipo")} titulo="Tipo de imóvel" ativos={rascunho.tipo ? 1 : 0}>
            <Grupo titulo="Tipo de imóvel" escondido testId="painel-tipo">
              {OPCOES_TIPO.map((o) => (
                <ChipFaceta key={o.valor} f={facetaUnica(contar, rascunho, "tipo", o.valor)} ativo={rascunho.tipo === o.valor} onClick={() => alterna("tipo", o.valor)} testId={`faceta-tipo-${o.valor}`}>
                  {o.rotulo}
                </ChipFaceta>
              ))}
            </Grupo>
          </Secao>

          <Secao {...secao("quartos")} titulo="Quartos e banheiros" ativos={(rascunho.minBedrooms || rascunho.studioOnly ? 1 : 0) + (rascunho.minBathrooms ? 1 : 0)}>
            {/* Mockup aprovado: "Limpar" por grupo também aqui; E1412 (ordem 2404): o "exato" dos Banheiros também (o mesmo controlo nas duas folhas). */}
            <BarrasQuartosBanheiros r={rascunho} contar={contar} muda={(p) => setRascunho((x) => ({ ...x, ...p }))} limpar />
          </Secao>

          <Secao {...secao("comodidades")} titulo="Comodidades" ativos={rascunho.comodidades.length + [rascunho.homeOfficeOnly, rascunho.silenciosoOnly, rascunho.internetMin > 0].filter(Boolean).length}>
            <div className="space-y-6">
              {/* FILTROS-2: Cozinha equipada é do padrão mínimo (garantia, não filtro) — a linha do fim diz isso. Adendo 3
                  (E39): Wi-Fi não é comodidade; a internet só se filtra pela velocidade (abaixo). */}
              <Grupo titulo="Comodidades" escondido testId="painel-comodidades" grade>
                {COMODIDADES_FILTRAVEIS.map((c) => {
                  const ligado = rascunho.comodidades.includes(c.chave);
                  return (
                    <Caixa
                      key={c.chave}
                      f={facetaComodidade(contar, rascunho, c.chave)}
                      ativo={ligado}
                      title={c.dica}
                      onClick={() => muda("comodidades", ligado ? rascunho.comodidades.filter((x) => x !== c.chave) : [...rascunho.comodidades, c.chave])}
                      testId={`faceta-comodidade-${c.chave}`}
                    >
                      {c.rotulo}
                    </Caixa>
                  );
                })}
                <Caixa
                  f={facetaInterruptor(contar, rascunho, "homeOfficeOnly")}
                  ativo={rascunho.homeOfficeOnly}
                  onClick={() => setRascunho((x) => ({ ...x, homeOfficeOnly: !x.homeOfficeOnly, soInternetMedida: x.homeOfficeOnly ? false : x.soInternetMedida }))}
                  testId="faceta-home-office"
                >
                  Para trabalhar de casa
                </Caixa>
                {/* Filtros pacote 1: ruído declarado (baixo, ou médio/alto com isolamento). */}
                <Caixa f={facetaInterruptor(contar, rascunho, "silenciosoOnly")} ativo={!!rascunho.silenciosoOnly} title={DICA_SILENCIOSO} onClick={() => muda("silenciosoOnly", !rascunho.silenciosoOnly)} testId="faceta-silencioso">
                  {ROTULO_SILENCIOSO}
                </Caixa>
              </Grupo>
              {rascunho.homeOfficeOnly && medidaVisivel && (
                <Grupo titulo="Para trabalhar de casa" testId="painel-home-office">
                  <ChipFaceta f={facetaInterruptor(contar, rascunho, "soInternetMedida")} ativo={rascunho.soInternetMedida} onClick={() => muda("soInternetMedida", !rascunho.soInternetMedida)} testId="faceta-so-medida">
                    Só com internet medida
                  </ChipFaceta>
                </Grupo>
              )}
              {/* E40 (Adendo 3): sem nenhuma medição na busca, a seção some (e o filtro da URL é ignorado na /buscar). */}
              {internetVisivel ? (
                <Grupo titulo="Velocidade a partir de" testId="painel-internet">
                  {faixas.map((v) => (
                    <ChipFaceta key={v} f={facetaUnica(contar, rascunho, "internetMin", v)} ativo={rascunho.internetMin === v} onClick={() => alterna("internetMin", v)} testId={`faceta-internet-${v}`}>
                      {v} Mbps
                    </ChipFaceta>
                  ))}
                </Grupo>
              ) : (
                <p className="text-sm text-muted" data-testid="painel-internet-vazio">
                  {TEXTO_SEM_INTERNET_MEDIDA}
                </p>
              )}
              <p className="text-sm text-muted" data-testid="painel-garantia-minima">
                {/* "Wi-Fi" não quebra no hífen em 390 px. */}
                {TEXTO_GARANTIA_MINIMA.split("Wi-Fi").flatMap((t, i) => (i ? [<span key={i} className="whitespace-nowrap">Wi-Fi</span>, t] : [t]))}
              </p>
            </div>
          </Secao>

          <Secao {...secao("acessibilidade")} titulo="Acessibilidade" ativos={acess.length}>
            <Grupo titulo="Acessibilidade" escondido testId="painel-acessibilidade" grade>
              {OPCOES_ACESSIBILIDADE.map((o) => {
                const ligado = acess.includes(o.chave);
                return (
                  <Caixa
                    key={o.chave}
                    f={faceta(contar({ ...rascunho, acessibilidade: ligado ? acess : [...acess, o.chave] }), ligado)}
                    ativo={ligado}
                    title={o.dica}
                    onClick={() => muda("acessibilidade", ligado ? acess.filter((x) => x !== o.chave) : [...acess, o.chave])}
                    testId={`faceta-acessibilidade-${o.chave}`}
                  >
                    {o.rotulo}
                  </Caixa>
                );
              })}
            </Grupo>
            {/* E225-A: é o que o proprietário marcou, não selo (o selo exige prova). */}
            <p className="mt-2 text-sm text-muted" data-testid="painel-acessibilidade-nota">
              {NOTA_ESTRUTURA_INFORMADA}
            </p>
          </Secao>

          <Secao
            {...secao("so-na-viva")}
            titulo="Só na Viva"
            ativos={(rascunho.nivelMin ? 1 : 0) + (rascunho.garantia ? 1 : 0) + [rascunho.notaOnly, rascunho.precoJustoOnly, rascunho.negociaOnly, rascunho.readyToLiveOnly, rascunho.gestorOnly].filter(Boolean).length}
          >
            <div className="space-y-6">
              {/* E105/E452: o Nível só aparece com o que escolher; as 3 opções com o contador do resultado. */}
              {nivel.visivel && (
                <Grupo titulo="Nível" testId="painel-nivel">
                  {NIVEIS.map((v) => (
                    <ChipFaceta
                      key={v}
                      f={{ n: porNivel[v], desabilitado: nivel.desabilitado[v] }}
                      ativo={rascunho.nivelMin === v}
                      onClick={() => muda("nivelMin", rascunho.nivelMin === v ? "" : v)}
                      testId={`faceta-nivel-${v}`}
                    >
                      {v === "premium" ? ROTULO_NIVEL[v] : `${ROTULO_NIVEL[v]} ou acima`}
                    </ChipFaceta>
                  ))}
                </Grupo>
              )}
              <Grupo titulo="Do jeito da Viva" escondido testId="painel-so-na-viva" grade>
                {/* E574: dono PJ/MEI que declarou emitir nota fiscal da locação (selo sobre a declaração). */}
                <Caixa f={facetaInterruptor(contar, rascunho, "notaOnly")} ativo={rascunho.notaOnly} onClick={() => muda("notaOnly", !rascunho.notaOnly)} testId="faceta-nota">
                  {ROTULO_FILTRO_NOTA_LOCACAO}
                </Caixa>
                {/* E580: o mesmo selo "Preço justo" do card (Property.precoJusto). */}
                <Caixa f={facetaInterruptor(contar, rascunho, "precoJustoOnly")} ativo={!!rascunho.precoJustoOnly} onClick={() => muda("precoJustoOnly", !rascunho.precoJustoOnly)} testId="faceta-selo-preco-justo">
                  Preço justo
                </Caixa>
                {/* E439: o dono aceita negociar (properties.negociacao), o mesmo dado do selo do anúncio. */}
                <Caixa f={facetaInterruptor(contar, rascunho, "negociaOnly")} ativo={!!rascunho.negociaOnly} onClick={() => muda("negociaOnly", !rascunho.negociaOnly)} testId="faceta-negocia">
                  Aceita negociação
                </Caixa>
                {/* E43: "Pronto para Morar" é um estado só (readyToLiveOnly). */}
                <Caixa f={facetaInterruptor(contar, rascunho, "readyToLiveOnly")} ativo={rascunho.readyToLiveOnly} onClick={() => muda("readyToLiveOnly", !rascunho.readyToLiveOnly)} testId="faceta-pronto">
                  Pronto para Morar
                </Caixa>
                <Caixa f={facetaInterruptor(contar, rascunho, "gestorOnly")} ativo={rascunho.gestorOnly} onClick={() => muda("gestorOnly", !rascunho.gestorOnly)} testId="faceta-gestor">
                  Gestor profissional
                </Caixa>
              </Grupo>
              <Grupo titulo="Contrato" testId="painel-garantia">
                {/* E43: um chip só para seguro-fiança (o antigo chip de seguro era o mesmo critério). */}
                {garantias.map((g) => (
                  <ChipFaceta key={g.key} f={facetaUnica(contar, rascunho, "garantia", g.key)} ativo={rascunho.garantia === g.key} onClick={() => alterna("garantia", g.key)} testId={`faceta-garantia-${g.key}`}>
                    {g.label}
                  </ChipFaceta>
                ))}
              </Grupo>
            </div>
          </Secao>

          <Secao {...secao("ordenar")} titulo="Ordenar" ativos={ordem && ordem !== "relevance" ? 1 : 0}>
            <div className="flex flex-col gap-1" role="radiogroup" aria-label="Ordenar resultados">
              {opcoesOrdem.map(([v, rot]) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={ordem === v}
                  onClick={() => onOrdem?.(v)}
                  className={cn("flex min-h-11 items-center rounded-lg px-3 text-left text-sm", ordem === v ? "bg-surface-2 font-semibold text-ink" : "text-ink hover:bg-surface-2")}
                  data-testid={`faceta-ordem-${v}`}
                >
                  {rot}
                </button>
              ))}
            </div>
          </Secao>
        </div>
      </div>
    </BottomSheet>
  );
}

/** E1390: uma seção em sanfona da folha — o cabeçalho abre e fecha; fechada, o corpo nem existe. */
function Secao({ id, titulo, ativos, aberta, onAlternar, children }: { id: string; titulo: string; ativos: number; aberta: boolean; onAlternar: () => void; children: React.ReactNode }) {
  const corpo = useId();
  return (
    <section className="border-b border-line" data-testid={`secao-${id}`} data-aberta={aberta}>
      <h3>
        <button
          type="button"
          aria-expanded={aberta}
          aria-controls={corpo}
          onClick={onAlternar}
          className="flex min-h-14 w-full items-center justify-between gap-4 text-left text-base font-semibold text-ink"
          data-testid={`secao-${id}-abrir`}
        >
          <span>
            {titulo}
            {ativos > 0 && <span className="ml-2 text-sm font-normal text-muted tabular-nums">({ativos})</span>}
          </span>
          <ChevronDown className={cn("h-5 w-5 shrink-0 motion-safe:transition-transform", aberta && "rotate-180")} aria-hidden />
        </button>
      </h3>
      {aberta && (
        <div id={corpo} className="pb-6" data-testid={`secao-${id}-corpo`}>
          {children}
        </div>
      )}
    </section>
  );
}

/**
 * FILTROS-1 (E42): chip com a contagem da busca se ele for escolhido ("· 12") e desabilitado em 0 — o mesmo jeito do
 * grupo de níveis. A opção escolhida nunca desabilita (precisa dar para desligar).
 */
function ChipFaceta({ f, ativo, onClick, testId, title, children }: { f: Faceta; ativo: boolean; onClick: () => void; testId: string; title?: string; children: React.ReactNode }) {
  // E1384: desativada, a opção cita a linha de explicação do seu grupo.
  const descritoPor = useContext(ExplicacaoGrupo);
  return (
    <Chip
      ativo={ativo}
      disabled={f.desabilitado}
      aria-describedby={f.desabilitado ? descritoPor : undefined}
      onClick={onClick}
      title={title}
      data-testid={testId}
      data-n={f.n}
      className="alvo-toque disabled:cursor-not-allowed disabled:opacity-50"
    >
      {/* O nome acessível continua sendo o rótulo; o total ao vivo é anunciado pelo status do rodapé. */}
      {children} <span aria-hidden="true" className="tabular-nums opacity-70" data-testid={`${testId}-n`}>· {f.n}</span>
    </Chip>
  );
}

/** E1390: caixa de marcar das listas de duas colunas (Comodidades, Acessibilidade, Só na Viva), com a contagem. */
function Caixa({ f, ativo, onClick, testId, title, children }: { f: Faceta; ativo: boolean; onClick: () => void; testId: string; title?: string; children: React.ReactNode }) {
  const descritoPor = useContext(ExplicacaoGrupo);
  return (
    <label className={cn("flex min-h-11 min-w-0 items-center gap-3 text-sm text-ink", f.desabilitado && "cursor-not-allowed opacity-50")} title={title}>
      <input
        type="checkbox"
        className="h-5 w-5 shrink-0 accent-forest"
        checked={ativo}
        disabled={f.desabilitado}
        aria-describedby={f.desabilitado ? descritoPor : undefined}
        onChange={onClick}
        data-testid={testId}
        data-n={f.n}
      />
      <span className="min-w-0">
        {children} <span aria-hidden="true" className="tabular-nums text-muted" data-testid={`${testId}-n`}>· {f.n}</span>
      </span>
    </label>
  );
}

/** E1390: as caixas rápidas do topo da folha (Contas incluídas, Aceita pets) — botão de alternar, com a contagem. */
function CaixaRapida({ f, ativo, onClick, testId, title, icone, children }: { f: Faceta; ativo: boolean; onClick: () => void; testId: string; title?: string; icone: React.ReactNode; children: React.ReactNode }) {
  const descritoPor = useContext(ExplicacaoGrupo);
  return (
    <button
      type="button"
      aria-pressed={ativo}
      disabled={f.desabilitado}
      aria-describedby={f.desabilitado ? descritoPor : undefined}
      onClick={onClick}
      title={title}
      data-testid={testId}
      data-n={f.n}
      className={cn(
        "flex min-h-20 flex-col items-start justify-between gap-2 rounded-xl border p-3 text-left text-sm font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-50",
        ativo ? "border-ink bg-surface-2" : "border-line bg-white hover:border-ink",
      )}
    >
      {icone}
      <span>
        {children} <span aria-hidden="true" className="font-normal tabular-nums text-muted" data-testid={`${testId}-n`}>· {f.n}</span>
      </span>
    </button>
  );
}

/** E1384: o id da linha "Opções em cinza…" do grupo (só existe quando o grupo tem opção desativada). */
const ExplicacaoGrupo = createContext<string | undefined>(undefined);

/**
 * E1384: o grupo com alguma opção em cinza mostra, logo abaixo das opções, a linha visível que explica o cinza (no celular
 * não há hover); as opções desativadas a citam por aria-describedby. E1390: `grade` põe as caixas em duas colunas;
 * `escondido` deixa o título só para o leitor de tela (a seção já diz o nome).
 */
function Grupo({ titulo, testId, grade = false, escondido = false, children }: { titulo: string; testId?: string; grade?: boolean; escondido?: boolean; children: React.ReactNode }) {
  const id = useId();
  const cinza = Children.toArray(children).some((c) => isValidElement<{ f?: Faceta }>(c) && !!c.props.f?.desabilitado);
  return (
    <fieldset data-testid={testId}>
      <legend className={escondido ? "sr-only" : "mb-3 text-base font-semibold text-ink"}>{titulo}</legend>
      <ExplicacaoGrupo.Provider value={cinza ? id : undefined}>
        <div className={grade ? "grid grid-cols-2 gap-x-4" : "flex flex-wrap gap-2"}>{children}</div>
      </ExplicacaoGrupo.Provider>
      {cinza && <ExplicacaoCinza id={id} />}
    </fieldset>
  );
}
