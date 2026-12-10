import { TEXTO_OPCOES_CINZA } from "@/lib/busca/facetas";

/** E1384: a linha visível abaixo do grupo com opção em cinza; as opções desativadas a citam pelo id (aria-describedby). */
export function ExplicacaoCinza({ id }: { id: string }) {
  return (
    <p id={id} className="mt-2 text-sm text-muted" data-testid="opcoes-cinza-explicacao">
      {TEXTO_OPCOES_CINZA}
    </p>
  );
}
