"use client";

/*
  Mensagens, fatia 1 (mockups aprovados pelo Daniel, 12/12: mensagens-sequencia-completa-celular.html e
  -desktop.html) — os cartões dentro da conversa. Só desenho: o que cada cartão diz vem da regra pura
  (lib/mensagens/cartoes-conversa.ts) sobre a leitura do servidor (cartoesDaConversa).
  - PedidoFixo (tela 5): "O seu pedido" fixo no topo da conversa, com "Ver o pedido".
  - CartaoPropostaConversa (telas 6 e 12): a proposta vigente; numa contraproposta, a oferta com o "Era" dentro do
    MESMO cartão. Aceitar, contrapor ou recusar continua na página da proposta ("Ver a proposta").
    "Retirar a contraproposta" (tela 12; decisão do Gerente sobre o #4602): só no cartão de quem a fez, antes da
    resposta; a ação é do servidor (retirarContraproposta) e a conversa volta à rodada anterior, sem aviso novo.
  - FichaSobreConversa (tela 13): a mesma ficha para os dois lados, só com o que passou pelos cartões.
*/
import { useCallback, useEffect, useState } from "react";
import Link from "@/components/ui/link";
import { cartoesDaConversa } from "@/lib/data/cartoes-conversa-actions";
import { leSozinho, valorDoCartao, type Inicial, type Parte } from "@/lib/mensagens/lote-da-conversa";
import { dadosDaConversaAtual, type CartaoProposta, type DadosDosCartoes, type FichaDaConversa, type PedidoFixo } from "@/lib/mensagens/cartoes-conversa";

export const TEXTO_FICHA_SO_CARTOES = "Só entra aqui o que passou pelos cartões da conversa. O que foi só escrito continua na conversa.";
export const TEXTO_FICHA_MESMA = "A mesma ficha para o morador e para o proprietário.";

const ROTULO = "text-xs font-semibold uppercase text-forest";
const BOTAO_CHEIO = "mt-3 flex min-h-11 items-center justify-center rounded-xl bg-forest px-4 text-sm font-semibold text-white hover:bg-forest-700";

/**
 * A leitura dos cartões da conversa aberta. O resultado guarda de que conversa (imóvel + pessoa) é: trocar de conversa
 * nunca mostra os cartões da anterior, nem enquanto a resposta nova não chega (a mesma regra da visita na conversa).
 */
export function useCartoesDaConversa(
  propertyId: string | undefined,
  outroId: string | undefined,
  ligado: boolean,
  /** §28: a parte do lote da conversa (lib/mensagens/lote-da-conversa.ts). Sem lote (undefined), lê sozinho. */
  inicial?: Inicial<DadosDosCartoes | null>,
): readonly [DadosDosCartoes | null, () => void] {
  const chave = ligado && propertyId && outroId ? `${propertyId}:${outroId}` : null;
  const [lido, setLido] = useState<Parte<DadosDosCartoes | null> | null>(null);
  // Reler depois de uma ação na conversa (retirar a contraproposta): a mesma leitura, outra vez.
  const [leitura, setLeitura] = useState(0);
  const recarregar = useCallback(() => setLeitura((n) => n + 1), []);
  const sozinho = leSozinho(inicial, leitura);
  useEffect(() => {
    if (!chave || !propertyId || !outroId) return;
    // §28: a 1ª leitura vem no lote da conversa; o hook só lê sozinho na releitura (ou sem lote).
    if (!leSozinho(inicial, leitura)) return;
    let vivo = true;
    cartoesDaConversa(propertyId, outroId)
      .then((dados) => {
        if (vivo) setLido({ chave, valor: dados });
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, propertyId, outroId, leitura, sozinho]);
  // O que vale para ESTA conversa: o relido, senão a parte do lote (nunca o de outra conversa).
  const carregado = chave ? { chave, dados: valorDoCartao(lido, inicial, chave) } : null;
  return [dadosDaConversaAtual(carregado, chave), recarregar] as const;
}

export function PedidoFixoCartao({ pedido }: { pedido: PedidoFixo }) {
  return (
    <div className="border-b border-line bg-white px-4 py-3" data-testid="conversa-pedido">
      <div className="rounded-xl border-2 border-forest bg-white p-4">
        <p className={ROTULO}>{pedido.titulo}</p>
        {pedido.periodo && <p className="mt-1 text-base font-semibold text-ink" data-testid="conversa-pedido-periodo">{pedido.periodo}</p>}
        {(pedido.detalhes.length > 0 || pedido.motivo) && (
          <p className="mt-1 text-sm text-muted">
            {pedido.detalhes.join(" · ")}
            {pedido.detalhes.length > 0 && pedido.motivo && <br />}
            {pedido.motivo && <span data-testid="conversa-pedido-motivo">Motivo partilhado: {pedido.motivo}</span>}
          </p>
        )}
        <Link href={pedido.href} className={BOTAO_CHEIO} data-testid="conversa-pedido-ver">
          Ver o pedido
        </Link>
      </div>
    </div>
  );
}

export function CartaoPropostaConversa({
  cartao,
  onRetirar,
}: {
  cartao: CartaoProposta;
  /** Retira a contraproposta; devolve o erro a mostrar, ou null quando correu bem. */
  onRetirar?: (propostaId: string) => Promise<string | null>;
}) {
  const [retirando, setRetirando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  return (
    <div
      className="w-full max-w-md rounded-xl border-2 border-forest bg-white p-4"
      data-testid="conversa-cartao-proposta"
      data-contraproposta={cartao.contraproposta ? "1" : undefined}
      data-minha-vez={cartao.minhaVez ? "1" : undefined}
    >
      <p className={ROTULO} data-testid="conversa-cartao-proposta-rotulo">{cartao.rotulo}</p>
      <dl className="mt-2">
        {cartao.linhas.map((l) => (
          <div key={l.rotulo} className="flex justify-between gap-3 border-b border-sage-200 py-2 text-sm last:border-b-0" data-linha={l.rotulo}>
            <dt className="text-muted">{l.rotulo}</dt>
            <dd className="text-right font-semibold text-ink">{l.valor}</dd>
          </div>
        ))}
      </dl>
      {/* "cartao-proposta" é o mesmo alvo de sempre do link da proposta na conversa (t193, t212). */}
      <Link href={cartao.href} className={BOTAO_CHEIO} data-testid="cartao-proposta">
        Ver a proposta
      </Link>
      {cartao.podeRetirar && onRetirar && (
        <button
          type="button"
          disabled={retirando}
          onClick={async () => {
            setRetirando(true);
            setErro(null);
            const e = await onRetirar(cartao.id).catch(() => "Não foi possível retirar a contraproposta agora. Tente de novo.");
            setRetirando(false);
            setErro(e);
          }}
          className="mt-2 flex min-h-11 w-full items-center justify-center rounded-xl border-2 border-forest bg-white px-4 text-sm font-semibold text-forest hover:bg-sage-100 disabled:opacity-60"
          data-testid="conversa-retirar-contraproposta"
        >
          {retirando ? "Retirando…" : "Retirar a contraproposta"}
        </button>
      )}
      <ErroDoRetirar erro={erro} />
      {cartao.nota && <p className="mt-2 text-center text-xs text-muted" data-testid="conversa-cartao-proposta-nota">{cartao.nota}</p>}
    </div>
  );
}

/** A recusa do servidor (ou a falha de rede) ao retirar a contraproposta, dentro do cartão. */
export function ErroDoRetirar({ erro }: { erro: string | null }) {
  if (!erro) return null;
  return (
    <p role="alert" className="mt-2 text-center text-xs text-red-700" data-testid="conversa-retirar-erro">
      {erro}
    </p>
  );
}

export function FichaSobreConversa({ ficha, onVoltar }: { ficha: FichaDaConversa; onVoltar: () => void }) {
  return (
    <div className="flex-1 overflow-y-auto bg-surface-2 p-4" data-testid="conversa-ficha">
      <button type="button" onClick={onVoltar} className="inline-flex min-h-11 items-center text-sm font-semibold text-forest" data-testid="conversa-ficha-voltar">
        ← Voltar à conversa
      </button>
      <h2 className="mt-1 font-title text-xl font-semibold text-ink">Sobre esta conversa</h2>
      <p className="mt-1 text-sm text-muted">{TEXTO_FICHA_MESMA}</p>
      <section className="mt-4 rounded-xl bg-white p-4" data-testid="conversa-ficha-imovel">
        <h3 className="font-semibold text-ink">O imóvel</h3>
        <p className="mt-1 text-sm text-muted">
          {ficha.imovel.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </p>
      </section>
      <section className="mt-3 rounded-xl bg-white p-4" data-testid="conversa-ficha-passos">
        <h3 className="font-semibold text-ink">Os passos</h3>
        <dl className="mt-1">
          {ficha.passos.map((p) => (
            <div key={p.rotulo} className="flex justify-between gap-3 border-b border-sage-200 py-2 text-sm last:border-b-0" data-passo={p.rotulo}>
              <dt className="text-muted">{p.rotulo}</dt>
              <dd className="font-semibold text-ink">{p.estado}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="mt-3 rounded-xl bg-white p-4" data-testid="conversa-ficha-combinado">
        <h3 className="font-semibold text-ink">O combinado até aqui</h3>
        {ficha.combinado.length > 0 ? (
          <p className="mt-1 text-sm text-ink">
            {ficha.combinado.map((l) => (
              <span key={l} className="block">
                {l}
              </span>
            ))}
          </p>
        ) : (
          <p className="mt-1 text-sm text-muted">Ainda não há nada combinado pelos cartões.</p>
        )}
        <p className="mt-2 text-xs text-muted">{TEXTO_FICHA_SO_CARTOES}</p>
      </section>
    </div>
  );
}
