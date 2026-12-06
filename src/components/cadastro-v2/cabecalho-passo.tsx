/**
 * E1328 (Cadastro v2, etapa D) — o cabeçalho de um passo, o mesmo no protótipo (Moldura) e no assistente real: o
 * sobretítulo (Passo 5: "Comodidades · 1 de 3"), a pergunta e, no máximo, uma linha de ajuda.
 */
export function CabecalhoPasso(p: { subtitulo?: string | null; pergunta: string; ajuda?: string | null; testidPergunta?: string }) {
  return (
    <>
      {p.subtitulo && (
        <p className="text-sm font-semibold text-forest" data-testid="v2-sobretitulo">
          {p.subtitulo}
        </p>
      )}
      <h1 className="mt-1 text-2xl font-semibold text-ink" data-testid={p.testidPergunta ?? "v2-pergunta"}>
        {p.pergunta}
      </h1>
      {p.ajuda && <p className="mt-2 text-sm text-muted">{p.ajuda}</p>}
    </>
  );
}
