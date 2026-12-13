"use client";

import type { ReactNode } from "react";
import { REVISAO } from "@/lib/prototipos/cadastro/textos";
import { TITULO_ALCANCE_LIMITADO, TITULO_PODE_MELHORAR } from "@/lib/anuncio/revisao-etapa10";
import { LinhaEscolha } from "./campos";
import { CartaoEscolha } from "@/components/anuncio/escolha-assistente";

export interface GrupoDaRevisao {
  /** O passo (1..10). */
  n: number;
  nome: string;
  /**
   * O que falta neste passo, já nas palavras de quem chama. Etapa 10 (coordenador, 11/12): um "Resolver" por item
   * (ligação no protótipo, botão no real), que abre a etapa certa; null quando não há para onde ir.
   */
  itens: readonly { texto: string; resolver: ReactNode | null }[];
}

export interface DeclaracaoDaRevisao {
  chave: string;
  rotulo: string;
  marcada: boolean;
  aoMudar: (marcada: boolean) => void;
}

/**
 * E1328 (etapa D, Passo 10) — a Revisão do protótipo aprovado como vista controlada: o protótipo e o assistente real
 * desenham com ela. A vista não decide os rótulos (o que falta, as operações, as declarações): quem chama dá-os.
 * W-3: "Quem opera o imóvel?" e as declarações nascem por responder. W-1: o que trava a publicação e não é deste
 * desenho entra colado ao bloco: o documento da operação por `juntoOperacao`; o documento do imóvel e o aceite no
 * "Antes de publicar" (`antes`, decisão de 06/12), depois das declarações;
 * os opcionais ficam fora daqui, nos grupos fechados.
 */
export function RevisaoVista(p: {
  erro: string | null;
  grupos: readonly GrupoDaRevisao[];
  /** Quantos itens faltam (o título da lista). */
  total: number;
  /** E557: nada na lista mas a publicação travada (no real, o aceite ou as declarações): o título diz o que falta. */
  travado?: string | null;
  /**
   * E1436 (fatia 1): a identidade, quem opera e as declarações moram na etapa 9 (DocumentosVista) do assistente real;
   * a revisão só os desenha quando quem chama os dá (o protótipo do Cadastro v2).
   */
  documentos?: BlocosDocumentos;
  /**
   * E1328 (decisão de 06/12): "Antes de publicar", depois das declarações — o documento do imóvel e o aceite do termo
   * da IA. E1436 (fatia 1): no assistente real o documento do imóvel mora na etapa 9; aqui fica só o aceite.
   */
  antes: { documento?: ReactNode; aceite: ReactNode };
  /** O que vem depois do "Antes de publicar" (no real, os termos e o "Salvar sem publicar" da edição). */
  junto?: ReactNode;
  /**
   * Etapa 10 (coordenador, 11/12): "Pode melhorar depois (não impede publicar)", separada da lista e com outro peso;
   * os itens vêm de quem chama (nenhum deles está na lista do que impede). Vazio ou ausente = a secção não aparece.
   */
  depois?: readonly { chave: string; conteudo: ReactNode }[];
  /** Pacote 2 (11/12): o grupo do meio — falta, mas publica com alcance limitado; cada item com o seu "Resolver". */
  alcance?: readonly { chave: string; texto: string; resolver: ReactNode | null }[];
  /** A frase de publicar com pendências que não bloqueiam (fraseDePublicar); null = nada. */
  frase?: string | null;
  /** O bloco "O seu imóvel", no topo (no real). */
  topo?: ReactNode;
  /** No telemóvel, o motivo do "Publicar anúncio" travado, logo acima do rodapé; null quando nada falta. */
  motivo?: string | null;
  /** No real, tocar no motivo leva ao que falta (E260): o mesmo desenho, num botão. */
  aoMotivo?: () => void;
}) {
  return (
    <div className="grid gap-8">
      {p.topo}
      {p.erro && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700" data-testid="v2-erro">
          {p.erro}
        </p>
      )}
      <section aria-labelledby="falta-titulo" data-testid="v2-revisao-falta">
        <h2 id="falta-titulo" className="text-lg font-semibold text-ink">
          {p.total > 0 ? REVISAO.falta(p.total) : (p.travado ?? REVISAO.pronto)}
        </h2>
        {p.grupos.length > 0 && (
          <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-white">
            {p.grupos.map((g) => (
              <li key={g.n} className="px-4 py-3" data-testid={`v2-revisao-passo-${g.n}`}>
                <p className="text-sm font-semibold text-ink">
                  {g.n}. {g.nome}
                </p>
                <ul className="mt-1 text-sm text-muted">
                  {g.itens.map((i) => (
                    <li key={i.texto} className="flex min-h-11 items-center justify-between gap-4">
                      <span>{i.texto}</span>
                      {i.resolver}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
        {p.frase && (
          <p className="mt-3 text-sm text-ink" data-testid="v2-revisao-frase">
            {p.frase}
          </p>
        )}
      </section>
      {p.alcance && p.alcance.length > 0 && (
        <section aria-labelledby="alcance-titulo" data-testid="v2-revisao-alcance">
          <h2 id="alcance-titulo" className="text-base font-semibold text-ink">
            {TITULO_ALCANCE_LIMITADO}
          </h2>
          <ul className="mt-2 divide-y divide-line rounded-lg border border-line bg-white text-sm text-muted">
            {p.alcance.map((i) => (
              <li key={i.chave} className="flex min-h-11 items-center justify-between gap-4 px-4">
                <span>{i.texto}</span>
                {i.resolver}
              </li>
            ))}
          </ul>
        </section>
      )}
      {p.depois && p.depois.length > 0 && (
        <section aria-labelledby="depois-titulo" data-testid="v2-revisao-depois">
          <h3 id="depois-titulo" className="text-sm font-semibold text-muted">
            {TITULO_PODE_MELHORAR}
          </h3>
          <ul className="mt-2 space-y-1 text-sm text-muted" data-testid="prontidao-opcionais">
            {p.depois.map((d) => (
              <li key={d.chave}>{d.conteudo}</li>
            ))}
          </ul>
        </section>
      )}
      {p.documentos && (
        <>
          <IdentidadeBloco {...p.documentos.identidade} />
          <OperacaoBloco {...p.documentos} />
          <DeclaracoesBloco {...p.documentos} />
        </>
      )}
      <section aria-labelledby="antes-titulo" data-testid="v2-revisao-antes">
        <h2 id="antes-titulo" className="text-lg font-semibold text-ink">
          {REVISAO.antes}
        </h2>
        <div className="mt-3 grid gap-4">
          {p.antes.documento}
          {p.antes.aceite}
        </div>
      </section>
      {p.junto}
      {/* No telemóvel o rodapé não tem lugar para o motivo ao lado do "Publicar anúncio": fica aqui, logo acima dele. */}
      {p.motivo &&
        (p.aoMotivo ? (
          <button type="button" onClick={p.aoMotivo} className="alvo-toque block text-left text-sm text-muted sm:hidden" data-testid="v2-publicar-motivo">
            {p.motivo}
          </button>
        ) : (
          <p className="text-sm text-muted sm:hidden" data-testid="v2-publicar-motivo">
            {p.motivo}
          </p>
        ))}
    </div>
  );
}

/**
 * E1436 (fatia 1) — as peças de "Documentos e confiança" (a identidade, quem opera e as declarações), as mesmas na etapa 9
 * do assistente real (DocumentosVista) e na revisão do protótipo do Cadastro v2. Os testids são os de antes.
 */
export interface BlocosDocumentos {
  identidade: { titulo: string; texto: string };
  operacoes: readonly { valor: string; rotulo: string }[];
  /** null = por responder (W-3). */
  operacao: string | null;
  aoOperacao: (valor: string) => void;
  /** O que a operação escolhida pede (o documento da sublocação ou da gestão). */
  juntoOperacao?: ReactNode;
  declaracoes: readonly DeclaracaoDaRevisao[];
  /** O que as declarações pedem a mais (no real, a convenção do condomínio, com três respostas). */
  juntoDeclaracoes?: ReactNode;
}

export function IdentidadeBloco(p: { titulo: string; texto: string }) {
  return (
    <section aria-labelledby="identidade-titulo" data-testid="v2-identidade-revisao">
      <h2 id="identidade-titulo" className="text-lg font-semibold text-ink">
        {p.titulo}
      </h2>
      <p className="mt-1 text-sm text-muted">{p.texto}</p>
    </section>
  );
}

export function OperacaoBloco(p: Pick<BlocosDocumentos, "operacoes" | "operacao" | "aoOperacao" | "juntoOperacao">) {
  return (
    <fieldset data-testid="v2-revisao-operacao">
      <legend className="text-lg font-semibold text-ink">{REVISAO.operacao}</legend>
      <div className="mt-3 grid gap-2">
        {p.operacoes.map((o) => (
          <LinhaEscolha key={o.valor} nome="operacao" valor={o.valor} escolhido={p.operacao === o.valor} aoEscolher={() => p.aoOperacao(o.valor)} testid={`v2-operacao-${o.valor}`}>
            {o.rotulo}
          </LinhaEscolha>
        ))}
      </div>
      {p.juntoOperacao}
    </fieldset>
  );
}

export function DeclaracoesBloco(p: Pick<BlocosDocumentos, "declaracoes" | "juntoDeclaracoes">) {
  return (
    <fieldset data-testid="v2-revisao-declaracoes">
      <legend className="text-lg font-semibold text-ink">{REVISAO.declaracoes}</legend>
      <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-white">
        {p.declaracoes.map((d) => (
          <li key={d.chave}>
            <label className="flex min-h-14 cursor-pointer items-start gap-3 px-4 py-3 text-base text-ink" data-testid={`v2-declaracao-${d.chave}`}>
              <input type="checkbox" checked={d.marcada} onChange={(e) => d.aoMudar(e.target.checked)} className="mt-1 h-6 w-6 shrink-0 accent-forest" />
              {d.rotulo}
            </label>
          </li>
        ))}
      </ul>
      {p.juntoDeclaracoes}
    </fieldset>
  );
}

/**
 * E1436 (fatia 1) — a etapa 9, "Documentos e confiança": o documento do imóvel, a identidade, quem opera e as
 * declarações, na ordem do mockup. Antes moravam na revisão; as peças são as mesmas.
 */
export function DocumentosVista(p: BlocosDocumentos & { documento: ReactNode }) {
  return (
    <div className="grid gap-8" data-testid="v2-documentos">
      {/* O cartão do documento já traz o título ("Documento do imóvel"); a secção só o nomeia para o leitor de ecrã. */}
      <section aria-label={REVISAO.documentoImovel} data-testid="v2-documentos-imovel">
        {p.documento}
      </section>
      <IdentidadeBloco {...p.identidade} />
      <OperacaoBloco {...p} />
      <DeclaracoesBloco {...p} />
    </div>
  );
}

/**
 * E1328 (decisão de 06/12): o aceite do termo da IA no "Antes de publicar" — a mesma peça no protótipo e no real.
 * W-3: nasce por marcar. Com o termo já aceite (servidor), uma linha no lugar da caixa.
 */
export function AceiteDaRevisao(p: { texto: string; marcado: boolean; aoMudar: (marcado: boolean) => void; aviso?: string | null; jaAceito?: string | null }) {
  return (
    <>
      {p.aviso && (
        <p role="status" className="text-sm font-medium text-ink" data-testid="aceite-ia-aviso">
          {p.aviso}
        </p>
      )}
      {p.jaAceito ? (
        <p className="text-sm text-muted" data-testid="aceite-ia-ja-aceito">
          {p.jaAceito}
        </p>
      ) : (
        // E193: um cartão; continua uma caixa de marcar para o leitor de tela.
        <div data-testid="aceite-ia">
          <CartaoEscolha papel="checkbox" on={p.marcado} onClick={() => p.aoMudar(!p.marcado)} rotulo={<span className="font-normal">{p.texto}</span>} />
        </div>
      )}
    </>
  );
}
