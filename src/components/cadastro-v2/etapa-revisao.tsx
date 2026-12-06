"use client";

import type { ReactNode } from "react";
import { REVISAO } from "@/lib/prototipos/cadastro/textos";
import { LinhaEscolha } from "./campos";

export interface GrupoDaRevisao {
  /** O passo (1..10). */
  n: number;
  nome: string;
  /** O que falta neste passo, já nas palavras de quem chama. */
  itens: readonly string[];
  /** O "Resolver" (ligação no protótipo, botão no real); null no próprio Passo 10. */
  resolver: ReactNode | null;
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
 * desenho (o documento da operação, o do imóvel, o aceite) entra por `juntoOperacao` e `junto`, colado ao bloco;
 * os opcionais ficam fora daqui, nos grupos fechados.
 */
export function RevisaoVista(p: {
  erro: string | null;
  grupos: readonly GrupoDaRevisao[];
  /** Quantos itens faltam (o título da lista). */
  total: number;
  /** E557: nada na lista mas a publicação travada (no real, o aceite ou as declarações): o título diz o que falta. */
  travado?: string | null;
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
  /** O que trava a publicação, depois das declarações. */
  junto?: ReactNode;
  /** No telemóvel, o motivo do "Publicar anúncio" travado, logo acima do rodapé; null quando nada falta. */
  motivo?: string | null;
  /** No real, tocar no motivo leva ao que falta (E260): o mesmo desenho, num botão. */
  aoMotivo?: () => void;
}) {
  return (
    <div className="grid gap-8">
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
              <li key={g.n} className="flex items-start justify-between gap-4 px-4 py-3" data-testid={`v2-revisao-passo-${g.n}`}>
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {g.n}. {g.nome}
                  </p>
                  <ul className="mt-1 text-sm text-muted">
                    {g.itens.map((i) => (
                      <li key={i}>{i}</li>
                    ))}
                  </ul>
                </div>
                {g.resolver}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="identidade-titulo" data-testid="v2-identidade-revisao">
        <h2 id="identidade-titulo" className="text-lg font-semibold text-ink">
          {p.identidade.titulo}
        </h2>
        <p className="mt-1 text-sm text-muted">{p.identidade.texto}</p>
      </section>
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
