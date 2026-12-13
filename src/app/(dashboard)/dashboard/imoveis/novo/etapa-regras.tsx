"use client";

import { CartaoEscolha } from "@/components/anuncio/escolha-assistente";
import { RegrasVista, type ChaveRegra, type OpcaoEntrada, type RegrasVistaProps } from "@/components/cadastro-v2/etapa-regras";
import { TIPOS_ENTRADA, type TipoEntrada } from "@/lib/anuncio/chegada-e-pedido";

/**
 * E1328 (Cadastro v2, etapa D) — Passo 6 do assistente real com o desenho aprovado (RegrasVista, a mesma peça do
 * protótipo). Os interruptores são os de sempre (pets, crianças, fumar) e as festas da convivência; a entrada é o tipo
 * de entrada do 61-B, com os rótulos e a ordem do desenho. "Outro" (o desenho não tem) só aparece se já foi escolhido —
 * nada some do rascunho (W-1: só quando há o que dizer). A senha trocada fica junto, só com a fechadura com senha.
 */

/** O rótulo de cada entrada no desenho aprovado, na ordem dele (fixtures ENTRADAS_ENSAIO). */
export const ENTRADAS_DO_DESENHO: readonly { chave: Exclude<TipoEntrada, "outro">; rotulo: string }[] = [
  { chave: "porteiro", rotulo: "Porteiro ou recepção" },
  { chave: "chave_com_proprietario", rotulo: "Chave com o proprietário" },
  { chave: "fechadura_com_codigo", rotulo: "Fechadura com senha" },
  { chave: "cofre_de_chaves", rotulo: "Cofre de chaves" },
];

/** As opções da entrada: as quatro do desenho; "Outro" só se o rascunho já o tem. */
export function opcoesDeEntrada(atual: string): OpcaoEntrada[] {
  const r: OpcaoEntrada[] = ENTRADAS_DO_DESENHO.map((e) => ({ valor: e.chave, rotulo: e.rotulo, testid: `tipo-entrada-${e.chave}` }));
  if (atual === "outro") {
    const outro = TIPOS_ENTRADA.find((t) => t.chave === "outro")!;
    r.push({ valor: outro.chave, rotulo: outro.rotulo, testid: "tipo-entrada-outro" });
  }
  return r;
}

export type EtapaRegrasProps = {
  valores: Record<ChaveRegra, boolean>;
  aoMudar: (chave: ChaveRegra, ligado: boolean) => void;
  tipoEntrada: string;
  aoTipoEntrada: (v: string) => void;
  senhaTrocada: boolean;
  aoSenhaTrocada: (v: boolean) => void;
  erro?: string | null;
  /** E1436 (fatia central): o que abre logo abaixo de uma regra ligada (as condições dos pets). */
  junto?: RegrasVistaProps["junto"];
};

export function EtapaRegras(p: EtapaRegrasProps) {
  return (
    <RegrasVista
      valores={p.valores}
      aoMudar={p.aoMudar}
      opcoes={opcoesDeEntrada(p.tipoEntrada)}
      entrada={p.tipoEntrada || null}
      aoEntrada={p.aoTipoEntrada}
      erro={p.erro}
      junto={p.junto}
      juntoEntrada={
        p.tipoEntrada === "fechadura_com_codigo" ? (
          // E259 (2): "A senha é trocada antes de cada nova estadia", só com a fechadura com senha.
          <CartaoEscolha papel="checkbox" on={p.senhaTrocada} onClick={() => p.aoSenhaTrocada(!p.senhaTrocada)} testid="senha-trocada" rotulo="A senha é trocada antes de cada nova estadia" className="mt-2" />
        ) : null
      }
    />
  );
}
