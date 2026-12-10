"use client";

import { Children, createContext, isValidElement, useContext, useId, useState } from "react";
import {
  FILTROS_PAINEL_VAZIOS,
  OPCOES_PORTE_PET,
  OPCOES_QUARTOS,
  rotuloMostrar,
  type FiltrosPainel,
} from "@/lib/busca/painel-filtros";
import { COMODIDADES_FILTRAVEIS } from "@/lib/busca/filtro-comodidades";
import { DICA_CONTAS_INCLUIDAS, DICA_SILENCIOSO, ROTULO_CONTAS_INCLUIDAS, ROTULO_SILENCIOSO } from "@/lib/busca/filtros-pacote1";
import { TEXTO_GARANTIA_MINIMA } from "@/lib/busca/garantia-minima";
import { rotuloVerNaoMedidos } from "@/lib/busca/filtro-internet";
import {
  TEXTO_SEM_INTERNET_MEDIDA,
  faixasInternet,
  facetaComodidade,
  facetaInterruptor,
  facetaPorte,
  facetaUnica,
  secaoInternetVisivel,
  type Faceta,
} from "@/lib/busca/facetas";
import { buttonClasses } from "@/components/ui/button";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Chip } from "@/components/ui/chip";
import { ExplicacaoCinza } from "./explicacao-cinza";
import { ROTULO_FILTRO_NOTA_LOCACAO } from "@/lib/fiscal/nota-locacao";

/**
 * Folha de filtros da /buscar (ordem 314f764e; Prompt 40): no celular sobe de
 * baixo (bottom-sheet.tsx); no computador é um painel na lateral direita.
 * Edita um RASCUNHO e mostra, ao vivo, quantos imóveis aparecem antes de
 * aplicar ("Mostrar 23 imóveis" usa a MESMA função da lista). "Limpar tudo"
 * zera o rascunho e (E589) limpa a busca na hora, com a folha aberta. Todas as escolhas são chips: tocar de novo
 * desliga — sem opção "Qualquer", "Ambos", "Indiferente" ou "Tanto faz".
 *
 * Regra de forma por tipo de controle (veredito do coordenador, QA do Prompt 40; guarda em
 * src/lib/estilo/estilo-padrao.test.ts):
 *   - chip de opção = pill (<Chip>, variante "chip");
 *   - campo (número, seleção, data) = 8 px (rounded-lg);
 *   - botão "Mostrar N imóveis" = 8 px (primário de buttonClasses);
 *   - "Limpar tudo" = botão de contorno (secundário), ao lado do "Mostrar N imóveis" (E105: como texto, o Daniel não
 *     achou).
 *
 * E105 (regra E50, cada conteúdo num lugar só): Preço, Tipo, Nível e as datas (a entrada, "datas flexíveis" e — desde o
 * I1 — a duração da estadia) têm pílula na linha de cima e moram SÓ lá; a folha fica com o que não tem pílula — Quartos,
 * Do seu jeito, Internet, Contrato e Comodidades. O rascunho continua carregando os filtros das pílulas (a contagem e o "Mostrar N" respeitam todos).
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
  topo,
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
  /** E82-A: o 1º bloco da folha (a descrição, recolhida numa linha). */
  topo?: React.ReactNode;
}) {
  const [rascunho, setRascunho] = useState<FiltrosPainel>(inicial);
  const n = contar(rascunho);
  const extras = contarNaoMedidos ? contarNaoMedidos(rascunho) : 0;
  // Adendo 3 (E40): a seção só existe com medição na busca; aí as três faixas, cada uma com a contagem.
  const medidaVisivel = secaoInternetVisivel(medicoes);
  const internetVisivel = secaoInternetVisivel(velocidades ?? medicoes);
  const faixas = faixasInternet(velocidades ?? medicoes);
  const muda = <K extends keyof FiltrosPainel>(k: K, v: FiltrosPainel[K]) => setRascunho((r) => ({ ...r, [k]: v }));
  /** Escolha única: tocar na escolhida desliga o filtro (volta ao valor vazio). */
  const alterna = <K extends "maxPrice" | "minBedrooms" | "periodo" | "tipo" | "petPorte" | "garantia" | "internetMin">(k: K, v: FiltrosPainel[K]) =>
    setRascunho((r) => ({ ...r, [k]: r[k] === v ? FILTROS_PAINEL_VAZIOS[k] : v }));

  return (
    <BottomSheet
      open
      onClose={onFechar}
      title="Filtros"
      lateral
      testId="painel-filtros"
      footer={
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => {
              setRascunho(FILTROS_PAINEL_VAZIOS);
              onLimpar?.();
            }}
            data-testid="limpar-tudo"
            className={buttonClasses({ variant: "secondary", className: "shrink-0 px-4 sm:px-6" })}
          >
            Limpar tudo
          </button>
          <button
            type="button"
            onClick={() => onAplicar(rascunho)}
            disabled={n === 0 && extras === 0}
            data-testid="aplicar-filtros"
            data-total={n}
            data-nao-medidos={extras}
            className={buttonClasses({ className: "min-w-0 flex-1 px-4 tabular-nums sm:flex-none sm:px-6" })}
          >
            {n === 0 && extras > 0 ? rotuloVerNaoMedidos(extras) : <>{rotuloMostrar(n)}</>}
          </button>
          {/* E6: a contagem nunca muda em silêncio — o leitor de tela ouve o novo total a cada escolha. */}
          <span className="sr-only" role="status" aria-live="polite" data-testid="painel-total-anuncio">
            {rotuloMostrar(n)}
          </span>
        </div>
      }
    >
      <div className="space-y-6">
        {topo}
        <Grupo titulo="Quartos">
          {OPCOES_QUARTOS.map((o) => (
            <ChipFaceta key={o.valor} f={facetaUnica(contar, rascunho, "minBedrooms", o.valor)} ativo={rascunho.minBedrooms === o.valor} onClick={() => alterna("minBedrooms", o.valor)} testId={`faceta-quartos-${o.valor}`}>
              {o.rotulo}
            </ChipFaceta>
          ))}
        </Grupo>
        <Grupo titulo="Do seu jeito">
          <ChipFaceta f={facetaInterruptor(contar, rascunho, "petsOnly")} ativo={rascunho.petsOnly} onClick={() => setRascunho((r) => ({ ...r, petsOnly: !r.petsOnly, petPorte: "" }))} testId="faceta-pets">
            Aceita pets
          </ChipFaceta>
          <ChipFaceta
            f={facetaInterruptor(contar, rascunho, "homeOfficeOnly")}
            ativo={rascunho.homeOfficeOnly}
            onClick={() => setRascunho((r) => ({ ...r, homeOfficeOnly: !r.homeOfficeOnly, soInternetMedida: r.homeOfficeOnly ? false : r.soInternetMedida }))}
            testId="faceta-home-office"
          >
            Para trabalhar de casa
          </ChipFaceta>
          {/* E43: "Pronto para Morar" mora só aqui (saiu da barra de cima). */}
          <ChipFaceta f={facetaInterruptor(contar, rascunho, "readyToLiveOnly")} ativo={rascunho.readyToLiveOnly} onClick={() => muda("readyToLiveOnly", !rascunho.readyToLiveOnly)} testId="faceta-pronto">
            Pronto para Morar
          </ChipFaceta>
          {/* Filtros pacote 1: ruído declarado (baixo, ou médio/alto com isolamento) e contas dentro do valor do mês — a
              mesma regra do aviso AVISO_TUDO_INCLUIDO do cartão (src/lib/busca/filtros-pacote1.ts). */}
          <ChipFaceta f={facetaInterruptor(contar, rascunho, "silenciosoOnly")} ativo={!!rascunho.silenciosoOnly} title={DICA_SILENCIOSO} onClick={() => muda("silenciosoOnly", !rascunho.silenciosoOnly)} testId="faceta-silencioso">
            {ROTULO_SILENCIOSO}
          </ChipFaceta>
          <ChipFaceta f={facetaInterruptor(contar, rascunho, "contasOnly")} ativo={!!rascunho.contasOnly} title={DICA_CONTAS_INCLUIDAS} onClick={() => muda("contasOnly", !rascunho.contasOnly)} testId="faceta-contas">
            {ROTULO_CONTAS_INCLUIDAS}
          </ChipFaceta>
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
        <Grupo titulo="Contrato" testId="painel-garantia">
          {/* E43: um chip só para seguro-fiança (o antigo chip de seguro era o mesmo critério). */}
          {garantias.map((g) => (
            <ChipFaceta key={g.key} f={facetaUnica(contar, rascunho, "garantia", g.key)} ativo={rascunho.garantia === g.key} onClick={() => alterna("garantia", g.key)} testId={`faceta-garantia-${g.key}`}>
              {g.label}
            </ChipFaceta>
          ))}
          <ChipFaceta f={facetaInterruptor(contar, rascunho, "gestorOnly")} ativo={rascunho.gestorOnly} onClick={() => muda("gestorOnly", !rascunho.gestorOnly)} testId="faceta-gestor">
            Gestor profissional
          </ChipFaceta>
          {/* E439: o dono aceita negociar (properties.negociacao), o mesmo dado do selo do anúncio. */}
          <ChipFaceta f={facetaInterruptor(contar, rascunho, "negociaOnly")} ativo={!!rascunho.negociaOnly} onClick={() => muda("negociaOnly", !rascunho.negociaOnly)} testId="faceta-negocia">
            Aceita negociação
          </ChipFaceta>
          {/* E580: o mesmo selo "Preço justo" do card (Property.precoJusto); a contagem é a de imóveis da busca com ele. */}
          <ChipFaceta f={facetaInterruptor(contar, rascunho, "precoJustoOnly")} ativo={!!rascunho.precoJustoOnly} onClick={() => muda("precoJustoOnly", !rascunho.precoJustoOnly)} testId="faceta-selo-preco-justo">
            Preço justo
          </ChipFaceta>
          {/* E574: dono PJ/MEI que declarou emitir nota fiscal da locação (selo de confiança sobre a declaração). */}
          <ChipFaceta f={facetaInterruptor(contar, rascunho, "notaOnly")} ativo={rascunho.notaOnly} onClick={() => muda("notaOnly", !rascunho.notaOnly)} testId="faceta-nota">
            {ROTULO_FILTRO_NOTA_LOCACAO}
          </ChipFaceta>
        </Grupo>
        <Grupo titulo="Comodidades" testId="painel-comodidades">
          {/* FILTROS-2: Cozinha equipada é do padrão mínimo (garantia, não filtro) — a linha abaixo diz isso. Adendo 3
              (E39): Wi-Fi não é mais comodidade; a internet só se filtra pela velocidade medida. */}
          {COMODIDADES_FILTRAVEIS.map((c) => {
            const ligado = rascunho.comodidades.includes(c.chave);
            return (
              <ChipFaceta
                key={c.chave}
                f={facetaComodidade(contar, rascunho, c.chave)}
                ativo={ligado}
                title={c.dica}
                onClick={() => muda("comodidades", ligado ? rascunho.comodidades.filter((x) => x !== c.chave) : [...rascunho.comodidades, c.chave])}
                testId={`faceta-comodidade-${c.chave}`}
              >
                {c.rotulo}
              </ChipFaceta>
            );
          })}
        </Grupo>
        <p className="text-sm text-muted" data-testid="painel-garantia-minima">
          {/* "Wi-Fi" não quebra no hífen em 390 px. */}
          {TEXTO_GARANTIA_MINIMA.split("Wi-Fi").flatMap((t, i) => (i ? [<span key={i} className="whitespace-nowrap">Wi-Fi</span>, t] : [t]))}
        </p>
      </div>
    </BottomSheet>
  );
}

/**
 * FILTROS-1 (E42): chip com a contagem da busca se ele for escolhido ("· 12") e desabilitado em 0 — o mesmo jeito do
 * grupo de níveis. A opção escolhida nunca desabilita (precisa dar para desligar).
 */
function ChipFaceta({
  f,
  ativo,
  onClick,
  testId,
  title,
  children,
}: {
  f: Faceta;
  ativo: boolean;
  onClick: () => void;
  testId: string;
  title?: string;
  children: React.ReactNode;
}) {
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

/** E1384: o id da linha "Opções em cinza…" do grupo (só existe quando o grupo tem opção desativada). */
const ExplicacaoGrupo = createContext<string | undefined>(undefined);

/**
 * E1384: o grupo com alguma opção em cinza mostra, logo abaixo das opções, a linha visível que explica o cinza (no celular
 * não há hover); as opções desativadas a citam por aria-describedby.
 */
function Grupo({ titulo, testId, children }: { titulo: string; testId?: string; children: React.ReactNode }) {
  const id = useId();
  const cinza = Children.toArray(children).some((c) => isValidElement<{ f?: Faceta }>(c) && !!c.props.f?.desabilitado);
  return (
    <fieldset data-testid={testId}>
      <legend className="mb-3 text-base font-semibold text-ink">{titulo}</legend>
      <ExplicacaoGrupo.Provider value={cinza ? id : undefined}>
        <div className="flex flex-wrap gap-2">{children}</div>
      </ExplicacaoGrupo.Provider>
      {cinza && <ExplicacaoCinza id={id} />}
    </fieldset>
  );
}
