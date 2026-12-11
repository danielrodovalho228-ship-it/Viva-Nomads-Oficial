"use client";

import { ROTULO_FALTA_CHACARA, linhasChacaraRevisao, type DadosChacara } from "@/lib/anuncio/chacara";
import { useState, type ReactNode } from "react";
import { TEXTO_CAUCAO_CADASTRO } from "@/lib/anuncio/nada-nasce-decidido";
import { BASE_DA_TAXA } from "@/lib/cobranca/bolso";
import { formatBRL } from "@/lib/utils";
import Link from "next/link";
import { Check } from "lucide-react";
import { fraseDaPendencia, type ItemProntidao } from "@/lib/anuncio/prontidao";
import type { PendenciasParaPublicar } from "@/lib/anuncio/pendencias-para-publicar";
import { propertyTypeLabel } from "@/lib/amenities";
import {
  ROTULO_ALTERAR,
  SALVAR_E_SAIR,
  TITULO_CAUCAO_TAXA,
  TIPOS_DA_REVISAO,
  TITULO_SEU_IMOVEL,
  fraseDePublicar,
  listasDaRevisao,
  type LinhaDoImovel,
} from "@/lib/anuncio/revisao-etapa10";
import { Button } from "@/components/ui/button";
import { TERMO_IA_TEXTO, textoTermoJaAceito } from "@/lib/anuncio/termo-ia";
import { etapaDoItemProntidao } from "@/lib/anuncio/assistente-dez-etapas";
import { OPERACOES, type Operacao } from "@/lib/anuncio/operacao";
import { TEXTO_HABITAVEL, TEXTO_IPTU, type DeclaracoesPasso10 } from "@/lib/anuncio/requisitos-passo10";
import { IDENTIDADE_OPCIONAL } from "@/lib/identidade/situacao";
import { useEstadoIdentidade } from "@/lib/identidade/use-estado-identidade";
import { ESTADO_IDENTIDADE, REVISAO } from "@/lib/prototipos/cadastro/textos";
import { cn } from "@/lib/utils";
import { ConviteFotoCandidatura } from "@/components/account/convite-foto-candidatura";
import { CONVITE_FOTO_ANUNCIO_TEXTO } from "@/lib/perfil/convite-foto";
import { AceiteDaRevisao, RevisaoVista } from "@/components/cadastro-v2/etapa-revisao";
import { GruposFechados, type GrupoFechado } from "@/components/cadastro-v2/etapa-comodidades";
import { ConvencaoDoCondominio } from "./declaracoes-passo10";
import { VerificarIdentidade } from "./etapa-onde-fica";

/**
 * Passo 10 — Revise e publique. E1328 (etapa D): a Revisão do protótipo aprovado, com a mesma vista (RevisaoVista):
 *  • etapa 10 (coordenador, 11/12): no topo, "O seu imóvel" (o tipo com "Alterar" e os dados de base); depois
 *    "Para publicar, falta: N", agrupado por passo, com um "Resolver" por item (de pendenciasParaPublicar, a mesma conta
 *    do "Para publicar, falta:" de cada passo, E1323) e, separada, "Pode melhorar depois (não impede publicar)";
 *  • a situação da identidade (opcional), "Quem opera o imóvel?" e as declarações, nada escolhido de início (W-3);
 *  • W-1: o que trava a publicação fica junto do bloco — o documento da operação (junto de "Quem opera") e a
 *    convenção (dentro das declarações);
 *  • decisão de 06/12: o documento do imóvel e o aceite são itens da lista e resolvem-se no "Antes de publicar",
 *    depois das declarações; a prévia lateral (computador) é a prévia inteira — não há outra dentro da página;
 *  • os opcionais em grupos fechados: verificar a identidade, os dados da chácara e a foto de perfil.
 * O "Publicar anúncio" mora no rodapé, em todas as larguras, com o motivo ao lado (computador) ou logo acima (telemóvel).
 * As regras de publicar não mudam (prontidão + isEligible + aceite).
 */
export function EtapaRevisar(p: {
  /**
   * Etapa 10 (coordenador, 11/12): o que falta vem da fonte única (pendenciasParaPublicar) — a lista do que impede
   * publicar e, separada, o que pode melhorar depois (os opcionais da mesma prontidão), sem item nas duas.
   */
  pendencias: PendenciasParaPublicar;
  /** "Resolver" de cada item: leva à etapa dele (no próprio Passo 10, ao bloco). 65-B: o vídeo, ao bloco do vídeo. */
  onResolver: (item: ItemProntidao) => void;
  /** "O seu imóvel": o tipo gravado e o mesmo escolher do Passo 1 (mudar o tipo não apaga nada). */
  tipo: string;
  onTipo: (v: string) => void;
  /** O aviso quando as fotos parecem de outro tipo (avisoTipoDasFotos); null = nada. */
  avisoTipo: string | null;
  /** Os dados de base (linhasDoImovel), cada um com o "Alterar" para a etapa onde está. */
  dados: readonly LinhaDoImovel[];
  onAlterar: (l: LinhaDoImovel) => void;
  /** A convenção ficou em "Não sei" (num tipo em condomínio): "confirmar a convenção" entra em "Pode melhorar depois". */
  convencaoNaoSei: boolean;
  /** Pacote 2 (11/12): a caução calculada do 1.º bloco (caucaoDoAnuncio, a mesma do Preço e da página); null sem preço. */
  caucao: { valor: number; rotulo: string } | null;
  /** E1322: null = quem opera ainda não foi respondido. */
  operacao: Operacao | null;
  setOperacao: (v: Operacao) => void;
  /** O documento da sublocação ou da gestão (DocumentoDaOperacao). */
  documentoOperacao: ReactNode;
  declaracoes: DeclaracoesPasso10;
  setDeclaracoes: (d: DeclaracoesPasso10) => void;
  emCondominio: boolean;
  /** O documento do imóvel (DocumentoDoImovel). */
  documentoImovel: ReactNode;
  editingId: string | null;
  publishing: boolean;
  publish: (asDraft?: boolean) => void;
  aceitouIa: boolean;
  setAceitouIa: (v: boolean) => void;
  /** 64-B: o texto mudou depois do aceite — aviso logo acima da caixa. */
  avisoAceite?: string | null;
  /** L2-B item 23: o dono já aceitou a versão atual do termo (servidor) → linha no lugar da caixa. */
  termoJaAceito?: { aceitoEm: string } | null;
  publishError: string | null;
  /** O motivo do "Publicar anúncio" travado; null quando nada falta. */
  motivoTravado: string | null;
  /** Tocar no motivo leva ao que falta (E260). */
  onMotivo: () => void;
  /** E102-A: só no tipo Chácara/Sítio — os dados preenchidos do grupo rural. */
  chacara?: DadosChacara | null;
}) {
  // E748: a situação da identidade vem de uma fonte só (a mesma do Passo 1, IdentidadeOpcional).
  const { situacao, recarregar } = useEstadoIdentidade();
  const chaveIdentidade = situacao?.situacao ?? null;
  const [escolhendoTipo, setEscolhendoTipo] = useState(false);
  const { impede, alcance, depois } = listasDaRevisao(p.pendencias.prontidao, { convencaoNaoSei: p.convencaoNaoSei });

  // Etapa 10 (coordenador, 11/12): uma só lista, agrupada pelo passo, com um "Resolver" por item para a etapa dele.
  // O primeiro "Resolver" de cada passo (1 a 9) guarda o nome de antes (conferencia-resolver-<passo>): leva ao mesmo lugar.
  const grupos = p.pendencias.etapas
    .map((e) => ({ e, itens: impede.filter((i) => etapaDoItemProntidao(i.key).n === e.n) }))
    .filter((g) => g.itens.length > 0)
    .map(({ e, itens }) => ({
      n: e.n,
      nome: e.titulo,
      itens: itens.map((i, k) => ({
        texto: fraseDaPendencia(i),
        resolver: (
          <button
            type="button"
            onClick={() => p.onResolver(i)}
            className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-forest underline underline-offset-4"
            data-testid={e.n !== 10 && k === 0 ? `conferencia-resolver-${e.id}` : `revisao-resolver-${i.key}`}
            data-resolver={i.key}
          >
            {REVISAO.resolver}
          </button>
        ),
      })),
    }));

  // E1328 (decisão de 06/12): o documento e o aceite são itens da lista e resolvem-se no "Antes de publicar".
  const aceite = (
    <AceiteDaRevisao
      texto={TERMO_IA_TEXTO}
      marcado={p.aceitouIa}
      aoMudar={p.setAceitouIa}
      aviso={p.avisoAceite}
      jaAceito={p.termoJaAceito ? textoTermoJaAceito(p.termoJaAceito.aceitoEm) : null}
    />
  );
  // Depois do "Antes de publicar": o "Salvar sem publicar" da edição e os termos.
  const junto = (
    <div className="grid gap-4" data-testid="revisao-junto">
      {/* Etapa 10 (coordenador, 11/12): um só botão de guardar, no rascunho e na edição; guarda sem mudar a publicação e sai. */}
      <Button variant="outline" onClick={() => p.publish(true)} disabled={p.publishing} className="justify-self-start" data-testid="revisao-salvar-e-sair">
        {SALVAR_E_SAIR}
      </Button>
      <p className="text-sm text-muted" data-testid="revisao-termos">
        Ao publicar, você concorda com os{" "}
        <Link href="/termos" className="underline underline-offset-2">
          Termos de Uso
        </Link>{" "}
        e a{" "}
        <Link href="/privacidade" className="underline underline-offset-2">
          Política de Privacidade
        </Link>{" "}
        da Viva Nomads.
      </p>
    </div>
  );

  const opcionais: GrupoFechado[] = [
    { id: "identidade", titulo: REVISAO.grupos.identidade, conteudo: <div className="pb-4"><VerificarIdentidade onConfirmada={() => void recarregar()} /></div> },
    ...(p.chacara
      ? [
          {
            id: "chacara",
            titulo: REVISAO.grupos.chacara,
            conteudo: (
              <div className="pb-4" data-testid="revisao-chacara">
                <p className="text-sm font-semibold text-ink">{ROTULO_FALTA_CHACARA}</p>
                <ul className="mt-1 space-y-1 text-sm">
                  {linhasChacaraRevisao(p.chacara).map((l) => (
                    <li key={l.chave} className={cn("flex items-center gap-1", l.ok ? "text-ink" : "text-muted")} data-testid={`revisao-chacara-${l.chave}`}>
                      {l.texto}
                      {l.ok && <Check className="h-4 w-4 text-forest" aria-label="feito" />}
                    </li>
                  ))}
                </ul>
              </div>
            ),
          },
        ]
      : []),
    // Ordem 504d9679, peça 3: convite opcional; nunca entra na conta de podePublicar.
    ...(!p.editingId ? [{ id: "foto", titulo: REVISAO.grupos.foto, conteudo: <div className="pb-4"><ConviteFotoCandidatura texto={CONVITE_FOTO_ANUNCIO_TEXTO} testId="convite-foto-anuncio" /></div> }] : []),
  ];

  // "Pode melhorar depois": o vídeo leva ao bloco dele (65-B); os outros são para ler.
  const depoisVista = depois.map((o) => ({
    chave: o.key,
    conteudo:
      o.key === "video" ? (
        <button type="button" onClick={() => p.onResolver(o)} className="font-medium text-forest underline" data-testid="melhorar-video">
          {o.label}
        </button>
      ) : (
        <span data-testid={`revisao-depois-${o.key}`}>{o.label}</span>
      ),
  }));

  const seuImovel = (
    <section aria-labelledby="seu-imovel-titulo" className="rounded-lg border border-line bg-white p-4" data-testid="revisao-seu-imovel">
      <h2 id="seu-imovel-titulo" className="text-lg font-semibold text-ink">
        {TITULO_SEU_IMOVEL}
      </h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-xl font-semibold text-ink" data-testid="revisao-tipo" data-tipo={p.tipo}>
              {p.tipo ? propertyTypeLabel(p.tipo) : "Tipo por escolher"}
            </p>
            <button
              type="button"
              onClick={() => setEscolhendoTipo((v) => !v)}
              aria-expanded={escolhendoTipo}
              className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-forest underline underline-offset-4"
              data-testid="revisao-tipo-alterar"
            >
              {ROTULO_ALTERAR}
            </button>
          </div>
          {p.avisoTipo && (
            <p role="status" className="mt-2 rounded-lg bg-surface-2 px-3 py-2 text-sm text-ink" data-testid="revisao-aviso-tipo">
              {p.avisoTipo}
            </p>
          )}
          {escolhendoTipo && (
            <div className="mt-3 grid gap-2" role="radiogroup" aria-label="Tipo do imóvel" data-testid="revisao-tipos">
              {TIPOS_DA_REVISAO.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  role="radio"
                  aria-checked={p.tipo === t.value}
                  onClick={() => {
                    p.onTipo(t.value);
                    setEscolhendoTipo(false);
                  }}
                  className={cn(
                    "min-h-11 rounded-lg border px-3 text-left text-sm",
                    p.tipo === t.value ? "border-forest bg-forest/5 font-semibold text-ink" : "border-line text-ink",
                  )}
                  data-testid={`revisao-tipo-opcao-${t.value}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <dl className="grid grid-cols-1 divide-y divide-line sm:grid-cols-2 sm:divide-y-0 sm:gap-x-6">
          {p.dados.map((l) => (
            <div key={l.chave} className="flex min-h-11 items-center justify-between gap-3" data-testid={`revisao-dado-${l.chave}`}>
              <div className="min-w-0">
                <dt className="text-xs text-muted">{l.rotulo}</dt>
                <dd className="truncate text-sm font-medium text-ink">{l.valor}</dd>
              </div>
              <button
                type="button"
                onClick={() => p.onAlterar(l)}
                className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-forest underline underline-offset-4"
                data-testid={`revisao-alterar-${l.chave}`}
                aria-label={`${ROTULO_ALTERAR}: ${l.rotulo}`}
              >
                {ROTULO_ALTERAR}
              </button>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );

  // Pacote 2 (11/12): a caução e a base da taxa, lidas das fontes (REGRA_CAUCAO e a conta da taxa), nunca à mão.
  const caucaoTaxa = (
    <section aria-labelledby="caucao-taxa-titulo" className="grid gap-1 text-sm" data-testid="revisao-caucao-taxa">
      <h2 id="caucao-taxa-titulo" className="text-base font-semibold text-ink">
        {TITULO_CAUCAO_TAXA}
      </h2>
      <p className="text-ink">{TEXTO_CAUCAO_CADASTRO}</p>
      {p.caucao && (
        <p className="flex items-baseline justify-between gap-3" data-testid="revisao-caucao-valor">
          <span className="text-muted">{p.caucao.rotulo}</span>
          <span className="font-semibold text-ink">{formatBRL(p.caucao.valor)}</span>
        </p>
      )}
      <p className="text-muted" data-testid="revisao-base-taxa">{BASE_DA_TAXA}</p>
    </section>
  );

  return (
    <div data-testid="etapa-revisar">
      <RevisaoVista
        topo={
          <>
            {seuImovel}
            {caucaoTaxa}
          </>
        }
        alcance={alcance.map((i) => ({
          chave: i.key,
          texto: fraseDaPendencia(i),
          resolver: (
            <button
              type="button"
              onClick={() => p.onResolver(i)}
              className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-forest underline underline-offset-4"
              data-testid={`revisao-resolver-${i.key}`}
              data-resolver={i.key}
            >
              {REVISAO.resolver}
            </button>
          ),
        }))}
        depois={depoisVista}
        frase={fraseDePublicar({ podePublicar: p.motivoTravado === null && impede.length === 0, naoBloqueiam: depois.length })}
        erro={p.publishError}
        grupos={grupos}
        total={impede.length}
        // E557: "Tudo pronto" só com o "Publicar anúncio" de fato liberado (a mesma regra do botão).
        travado={p.motivoTravado}
        identidade={{
          // Enquanto a situação não chega, só o nome; nunca um estado inventado.
          titulo: chaveIdentidade ? ESTADO_IDENTIDADE[chaveIdentidade] : "Identidade",
          texto: IDENTIDADE_OPCIONAL,
        }}
        operacoes={OPERACOES}
        operacao={p.operacao}
        aoOperacao={(v) => p.setOperacao(v as Operacao)}
        juntoOperacao={p.documentoOperacao}
        declaracoes={[
          { chave: "iptu", rotulo: TEXTO_IPTU, marcada: p.declaracoes.iptuOk, aoMudar: (m) => p.setDeclaracoes({ ...p.declaracoes, iptuOk: m }) },
          { chave: "habitavel", rotulo: TEXTO_HABITAVEL, marcada: p.declaracoes.habitavel, aoMudar: (m) => p.setDeclaracoes({ ...p.declaracoes, habitavel: m }) },
        ]}
        juntoDeclaracoes={p.emCondominio ? <div className="mt-3"><ConvencaoDoCondominio valor={p.declaracoes} onChange={p.setDeclaracoes} /></div> : null}
        antes={{ documento: p.documentoImovel, aceite }}
        junto={junto}
        motivo={p.publishing ? null : p.motivoTravado}
        aoMotivo={p.onMotivo}
      />
      <GruposFechados grupos={opcionais} />
    </div>
  );
}
