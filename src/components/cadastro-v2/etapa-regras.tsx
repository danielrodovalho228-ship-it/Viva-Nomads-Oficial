"use client";

import { Fragment, type ReactNode } from "react";
import { Switch } from "@/components/ui/switch";
import { ENTRADA, REGRAS } from "@/lib/prototipos/cadastro/textos";
import { ErroCampo, LinhaEscolha } from "./campos";

/**
 * E1328 (Cadastro v2, etapa D) — Passo 6, Regras: a vista partilhada pelo protótipo aprovado e pelo assistente real
 * (como DetalhesVista e EnderecoVista). Os quatro interruptores, cada um com a consequência numa linha (pets, crianças,
 * fumar, festas), e "Como se entra no imóvel?" com as opções de entrada — nada mais no bloco. O que só o real tem (a
 * senha trocada da fechadura) entra junto da entrada, só quando há o que dizer (W-1); o resto vai em grupos fechados.
 */
export type ChaveRegra = (typeof REGRAS)[number]["chave"];
export type OpcaoEntrada = { valor: string; rotulo: string; testid?: string };

export type RegrasVistaProps = {
  /** Ligado ou não; desligado é o que nasce (W-3: nada nasce decidido). */
  valores: Record<ChaveRegra, boolean>;
  aoMudar: (chave: ChaveRegra, ligado: boolean) => void;
  opcoes: readonly OpcaoEntrada[];
  /** A entrada escolhida (null ou "" = nenhuma). */
  entrada: string | null;
  aoEntrada: (valor: string) => void;
  erro?: string | null;
  /** Só o real: o que acompanha a entrada escolhida (a senha trocada da fechadura com senha). */
  juntoEntrada?: ReactNode;
  /** Só o real (E1436, fatia central): o que abre logo abaixo de uma regra ligada (as condições dos pets, no mockup e1436). */
  junto?: Partial<Record<ChaveRegra, ReactNode>>;
};

export function RegrasVista(v: RegrasVistaProps) {
  return (
    <div data-testid="v2-regras">
      <ul className="divide-y divide-line rounded-lg border border-line bg-white">
        {REGRAS.map((g) => (
          <Fragment key={g.chave}>
            <li className="flex min-h-16 items-center justify-between gap-4 px-4 py-3" data-testid={`v2-regra-${g.chave}`}>
              <div>
                <p className="text-base font-semibold text-ink">{g.rotulo}</p>
                <p className="text-sm text-muted">{g.consequencia}</p>
              </div>
              <Switch checked={v.valores[g.chave]} onChange={(l) => v.aoMudar(g.chave, l)} label={g.rotulo} testId={`regra-${g.chave}`} />
            </li>
            {v.junto?.[g.chave] && (
              <li className="px-4 pb-4" data-testid={`v2-junto-${g.chave}`}>
                {v.junto[g.chave]}
              </li>
            )}
          </Fragment>
        ))}
      </ul>
      <fieldset className="mt-8" aria-describedby={v.erro ? "entrada-erro" : "entrada-ajuda"} aria-invalid={v.erro ? true : undefined} data-testid="v2-entrada">
        <legend className="text-base font-semibold text-ink">{ENTRADA.pergunta}</legend>
        <p id="entrada-ajuda" className="mt-1 text-sm text-muted">
          {ENTRADA.ajuda}
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {v.opcoes.map((o) => (
            <LinhaEscolha key={o.valor} nome="entrada" valor={o.valor} escolhido={v.entrada === o.valor} aoEscolher={() => v.aoEntrada(o.valor)} testid={o.testid}>
              {o.rotulo}
            </LinhaEscolha>
          ))}
        </div>
        {v.juntoEntrada}
        {v.erro && <ErroCampo id="entrada-erro">{v.erro}</ErroCampo>}
      </fieldset>
    </div>
  );
}
