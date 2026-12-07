"use client";

import { ROTULO_FALTA_CHACARA, linhasChacaraRevisao, type DadosChacara } from "@/lib/anuncio/chacara";
import type { ReactNode } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import type { ItemProntidao } from "@/lib/anuncio/prontidao";
import type { EtapaComPendencias } from "@/lib/anuncio/pendencias-para-publicar";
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
 *  • "Faltam N itens para publicar", um grupo por passo com o "Resolver" (o que falta vem de pendenciasParaPublicar,
 *    a mesma conta do "Para publicar, falta:" de cada passo, E1323);
 *  • a situação da identidade (opcional), "Quem opera o imóvel?" e as declarações, nada escolhido de início (W-3);
 *  • W-1: o que trava a publicação fica junto do bloco — o documento da operação (junto de "Quem opera") e a
 *    convenção (dentro das declarações);
 *  • decisão de 06/12: o documento do imóvel e o aceite são itens da lista e resolvem-se no "Antes de publicar",
 *    depois das declarações; a prévia lateral (computador) é a prévia inteira — não há outra dentro da página;
 *  • os opcionais em grupos fechados: verificar a identidade, para melhorar, os dados da chácara e a foto de perfil.
 * O "Publicar anúncio" mora no rodapé, em todas as larguras, com o motivo ao lado (computador) ou logo acima (telemóvel).
 * As regras de publicar não mudam (prontidão + isEligible + aceite).
 */
export function EtapaRevisar(p: {
  /** O que falta, por etapa (pendenciasParaPublicar). */
  pendencias: readonly EtapaComPendencias[];
  total: number;
  completude: ItemProntidao[];
  /** "Resolver" de cada passo pendente: leva ao primeiro item que falta nele. */
  onResolver: (item: ItemProntidao) => void;
  /** Opcionais que faltam (65-B: o vídeo leva ao bloco de vídeo do passo Fotos pelo onResolver). */
  melhorar: ItemProntidao[];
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
  const primeiroPendente = (n: number) => p.completude.find((i) => !i.ok && etapaDoItemProntidao(i.key).n === n);

  const grupos = p.pendencias
    .filter((e) => e.faltam.length > 0)
    .map((e) => {
      const pendente = e.n !== 10 ? primeiroPendente(e.n) : undefined;
      return {
        n: e.n,
        nome: e.titulo,
        itens: e.faltam,
        resolver: pendente ? (
          <button
            type="button"
            onClick={() => p.onResolver(pendente)}
            className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-forest underline underline-offset-4"
            data-testid={`conferencia-resolver-${e.id}`}
          >
            {REVISAO.resolver}
          </button>
        ) : null,
      };
    });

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
      {/* O rascunho salva sozinho: sem "Salvar como rascunho". Na edição de um anúncio, salvar sem publicar continua. */}
      {p.editingId && (
        <Button variant="outline" onClick={() => p.publish(true)} disabled={p.publishing} className="justify-self-start">
          Salvar sem publicar
        </Button>
      )}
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
    ...(p.melhorar.length > 0
      ? [
          {
            id: "melhorar",
            titulo: REVISAO.grupos.melhorar,
            conteudo: (
              <ul className="space-y-1 pb-4 text-sm text-muted" data-testid="prontidao-opcionais">
                {p.melhorar.map((o) => (
                  <li key={o.key}>
                    {o.key === "video" ? (
                      <button type="button" onClick={() => p.onResolver(o)} className="font-medium text-forest underline" data-testid="melhorar-video">
                        {o.label}
                      </button>
                    ) : (
                      o.label
                    )}
                  </li>
                ))}
              </ul>
            ),
          },
        ]
      : []),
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

  return (
    <div data-testid="etapa-revisar">
      <RevisaoVista
        erro={p.publishError}
        grupos={grupos}
        total={p.total}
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
