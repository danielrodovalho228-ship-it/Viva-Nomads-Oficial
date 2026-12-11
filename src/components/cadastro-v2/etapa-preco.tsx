import type { ReactNode } from "react";
import { ErroCampo } from "./campos";

/**
 * ORDEM-DUET-2330 (Cadastro v2, divergência #10) — Passo 8, Preço: a vista partilhada pelo protótipo aprovado e pelo
 * assistente real (como RegrasVista, TituloVista e DisponibilidadeVista). SÓ DESENHO: a vista dá a moldura do passo (a
 * grade de 6, o campo do valor com o rótulo, o erro e a linha da sugestão, a grelha de duas colunas, a caução, o
 * simulador); o conteúdo de cada bloco (os textos, as contas, os "set") vem de quem a usa, igual ao que já era.
 */
export type PrecoVistaProps = {
  testid?: string;
  /** O campo do valor mensal: o rótulo real, o controlo (CampoReais), o erro e a linha da sugestão. */
  campo: { id: string; rotulo: string; juntoRotulo?: ReactNode; controlo: ReactNode; erro?: string | null; sugestao?: ReactNode };
  /** As duas colunas por baixo do valor (no desenho: condomínio e contas). */
  grelha: readonly [ReactNode, ReactNode];
  /** Só o real: o que vem logo depois da grelha (a prévia do que o morador vê). */
  depoisDaGrelha?: ReactNode;
  caucao: ReactNode;
  simulador?: ReactNode;
  /** Só o real: o resto do passo, pela ordem de sempre (negociação, taxa de preparação, nota fiscal). */
  depois?: ReactNode;
};

/** A classe do campo do v2 (o mesmo do Passo 3, do 4 e do protótipo); a borda (border-line ou de erro) junta-se a ela. */
export const CLASSE_CAMPO_V2 = "mt-2 h-12 w-full rounded-lg border bg-white px-3 text-base text-ink";

export function PrecoVista(v: PrecoVistaProps) {
  const c = v.campo;
  return (
    <div className="grid gap-6" data-testid={v.testid}>
      <div>
        <label htmlFor={c.id} className="text-sm font-semibold text-ink">
          {c.rotulo}
          {c.juntoRotulo}
        </label>
        {c.controlo}
        {c.erro && <ErroCampo id={`${c.id}-erro`}>{c.erro}</ErroCampo>}
        {c.sugestao}
      </div>
      <div className="grid gap-4 sm:grid-cols-2" data-testid="v2-preco-grelha">
        {v.grelha[0]}
        {v.grelha[1]}
      </div>
      {v.depoisDaGrelha}
      {v.caucao}
      {v.simulador}
      {v.depois}
    </div>
  );
}

/** A linha da sugestão do desenho (W-3): o texto e, ao lado, "Usar a sugestão" em link, com alvo de 44 px. */
export function LinhaSugestao(p: { id?: string; testid: string; texto: ReactNode; rotulo: string; aoUsar: () => void; testidBotao: string }) {
  return (
    <p id={p.id} className="mt-2 flex flex-wrap items-center gap-x-3 text-sm text-muted" data-testid={p.testid}>
      {p.texto}
      <button type="button" onClick={p.aoUsar} className="inline-flex min-h-11 items-center font-semibold text-forest underline underline-offset-4 active:text-forest-700" data-testid={p.testidBotao}>
        {p.rotulo}
      </button>
    </p>
  );
}
