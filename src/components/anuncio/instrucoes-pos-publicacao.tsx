// A2 (decisão do Daniel): depois de publicar, as instruções de chegada e da casa num bloco OPCIONAL. Abre a mesma fonte
// do fluxo do contrato (o editor da estadia, que grava no imóvel): o que o dono preencher aqui é o que aparece lá.
import type { Instrucoes } from "@/lib/estadia/instrucoes";
import { instrucoesPreenchidas } from "@/lib/estadia/instrucoes";
import { EditorInstrucoes } from "@/app/(dashboard)/dashboard/estadia/[contratoId]/estadia-tela";

export function InstrucoesPosPublicacao(p: { propertyId: string; titulo: string; inicial: Instrucoes }) {
  const preenchidas = instrucoesPreenchidas(p.inicial);
  return (
    <details className="mb-4 rounded-xl border border-line bg-white p-4" data-testid="pos-publicacao-instrucoes">
      <summary className="cursor-pointer text-sm font-semibold text-ink">Instruções de chegada e da casa (opcional)</summary>
      <p className="mt-2 text-sm text-muted">
        {preenchidas
          ? `«${p.titulo}» já tem instruções. Pode revê-las agora ou mais tarde, na página da estadia.`
          : `«${p.titulo}» está publicado. Se quiser, deixe já como entrar, o Wi-Fi e as regras da casa; também pode fazer isso mais tarde, na página da estadia.`}
      </p>
      <div className="mt-3">
        <EditorInstrucoes propertyId={p.propertyId} inicial={p.inicial} />
      </div>
    </details>
  );
}
