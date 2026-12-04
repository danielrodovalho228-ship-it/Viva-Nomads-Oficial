import { normalizarCodigo } from "@/lib/seguranca/codigo-acesso";
import { ATRIBUTOS_CAMPO_CODIGO, CLASSE_DA_CAIXA, caixasDoCodigo, estadoDaCaixa } from "@/lib/auth/caixas-codigo";

/**
 * E1311 (condição 3 do coordenador) — o código em caixas, com UM campo real por baixo. O campo cobre as caixas e
 * recebe tudo: a digitação, o colar ("123 456" ou "123-456" passam pela normalização e enchem todas), o apagar (anda
 * para trás porque é um campo só) e o preenchimento automático do código (autocomplete="one-time-code"). O leitor de
 * ecrã lê um campo com nome; as caixas são só desenho (aria-hidden). Quantas caixas: TAMANHO_CODIGO.
 * ORDEM-DUET-1796 (V1-D3): o campo não desenha o contorno quadrado à volta das caixas (foco-na-barra); o foco vê-se na
 * caixa ativa, pelo anel verde (WCAG 2.4.7).
 */
export function CampoCodigo({
  codigo,
  onCodigo,
  "aria-label": nome,
}: {
  codigo: string;
  onCodigo: (v: string) => void;
  /** O nome único que o leitor de ecrã lê (a tela passa `Código de ${TAMANHO_CODIGO} dígitos`). */
  "aria-label": string;
}) {
  return (
    <div className="group relative">
      <input
        {...ATRIBUTOS_CAMPO_CODIGO}
        aria-label={nome}
        value={codigo}
        onChange={(e) => onCodigo(e.target.value.slice(0, 9) || normalizarCodigo(""))}
        className="foco-na-barra absolute inset-0 z-10 h-full w-full cursor-text bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent"
      />
      <div aria-hidden="true" data-testid="caixas-codigo" className="flex justify-between gap-2">
        {caixasDoCodigo(codigo).map((d, i) => (
          <span
            key={i}
            data-cheia={d ? "1" : "0"}
            data-estado={estadoDaCaixa(codigo, i)}
            className={`flex h-14 min-w-0 flex-1 items-center justify-center rounded-xl border font-mono text-2xl text-ink ${CLASSE_DA_CAIXA[estadoDaCaixa(codigo, i)]}`}
          >
            {d}
          </span>
        ))}
      </div>
    </div>
  );
}
