"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Panel } from "@/components/dashboard/primitives";
import { Button, ButtonLink } from "@/components/ui/button";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import {
  excluirPedido,
  pausarPedido,
  type VidaDoPedido,
} from "@/lib/data/pedidos-actions";
import { diasDesde } from "@/lib/pedidos/pedidos";
import {
  TEXTO_EDITAR_AVISA,
  TEXTO_EXPIRADO,
  TEXTO_GERIR_PEDIDO,
  TEXTO_PEDIR_DE_NOVO,
  TEXTO_SEM_RESPOSTA_CONTINUA,
  TEXTO_SEM_RESPOSTA_FAZER,
  publicadoCurto,
  resumoDoPedido,
  textoRespostas,
  type PedidoParaResumo,
} from "@/lib/pedidos/vida-pedido";

const SELO: Record<VidaDoPedido["fase"], string> = {
  ativo: "Ativo",
  sem_resposta: "Ativo",
  pausado: "Pausado por si",
  expirado: "Fechado pela Viva",
  concluido: "Concluído",
  fechado: "Fechado",
};

function quando(criadoEm: string, hojeISO: string): string {
  const d = diasDesde(criadoEm, hojeISO);
  return d === 0
    ? "Publicado hoje."
    : d === 1
      ? "Publicado ontem."
      : `Publicado há ${d} dias.`;
}

export function MeuPedidoClient({
  id,
  vida,
  hojeISO,
}: {
  id: string;
  vida: VidaDoPedido;
  hojeISO: string;
}) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [confirmarEncerrar, setConfirmarEncerrar] = useState(false);
  const p = vida.pedido;
  const r = resumoDoPedido(p as unknown as PedidoParaResumo);
  const fase = vida.fase;

  async function rodar(
    fn: () => Promise<{ ok: boolean; error?: string }>,
    depois?: string,
  ) {
    setOcupado(true);
    setErro(null);
    const res = await semQuedaDeRede(fn());
    setOcupado(false);
    if (!res.ok)
      return setErro(res.error ?? "Não foi possível agora. Tente de novo.");
    if (depois) router.push(depois);
    else router.refresh();
  }

  const titulo =
    fase === "sem_resposta"
      ? "Ainda sem respostas"
      : fase === "expirado"
        ? "Este pedido expirou"
        : "O meu pedido";
  const subtitulo =
    fase === "sem_resposta"
      ? `${String(p.cidade)} · publicado há ${diasDesde(String(p.criado_em), hojeISO)} dias.`
      : fase === "expirado"
        ? `${String(p.cidade)} · a validade do pedido passou.`
        : quando(String(p.criado_em), hojeISO);
  const aberto =
    fase === "ativo" || fase === "sem_resposta" || fase === "pausado";

  return (
    // E1418 conformidade (mockup …-desktop.html, d2): no computador, duas colunas — à esquerda o título, as respostas e
    // «Gerir o pedido»; à direita o pedido e as ações. No celular as colunas desfazem-se (contents) e a ordem é a da
    // tela 7: título, resumo, respostas, ações.
    <div
      data-testid="pedido-detalhe"
      data-fase={fase}
      className="flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-8"
    >
      <div className="contents lg:block">
      {/* E1418 conformidade, peça 3 (telas 7, 11 e 12): um só «← Voltar», o da moldura do painel. */}
      <div className="order-1">
      <h1
        className="font-title text-2xl font-semibold text-ink sm:text-[28px]"
        data-titulo-pagina
      >
        {titulo}
      </h1>
      <p className="mt-1 text-sm text-muted">{subtitulo}</p>
      <p
        className="mt-3 inline-flex rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-ink"
        data-testid="meu-pedido-selo"
      >
        {SELO[fase]}
        {aberto && fase !== "pausado"
          ? ` · ${vida.respostas} ${vida.respostas === 1 ? "resposta" : "respostas"}`
          : ""}
      </p>
      </div>

      {fase === "sem_resposta" && (
        <Panel className="order-1 mt-4" data-testid="meu-pedido-travao">
          <h2 className="text-sm font-semibold text-ink">
            O que costuma travar
          </h2>
          <p className="mt-1 text-sm text-ink">{vida.travao}</p>
          <h2 className="mt-4 text-sm font-semibold text-ink">
            O que pode fazer
          </h2>
          <p className="mt-1 text-sm text-ink">{TEXTO_SEM_RESPOSTA_FAZER}</p>
        </Panel>
      )}
      {fase === "expirado" && (
        <Panel className="order-1 mt-4" data-testid="meu-pedido-expirado">
          <h2 className="text-sm font-semibold text-ink">O que aconteceu</h2>
          <p className="mt-1 text-sm text-ink">{TEXTO_EXPIRADO}</p>
        </Panel>
      )}


      {fase !== "expirado" && (
        <Panel className="order-3 mt-4" data-testid="meu-pedido-respostas">
          <h2 className="text-sm font-semibold text-ink">Respostas</h2>
          <p className="mt-1 text-sm text-ink">
            {textoRespostas(vida.respostas)}
          </p>
          {vida.respostas > 0 && (
            <ButtonLink
              href={`/dashboard/pedidos#pedido-${id}`}
              variant="secondary"
              className="mt-3 w-full"
            >
              Ver as respostas
            </ButtonLink>
          )}
        </Panel>
      )}

      {aberto && (
        <Panel className="mt-4 hidden lg:block" data-testid="meu-pedido-gerir">
          <h2 className="text-sm font-semibold text-ink">Gerir o pedido</h2>
          <p className="mt-1 text-sm text-ink">{TEXTO_GERIR_PEDIDO}</p>
        </Panel>
      )}

      {fase === "expirado" && (
        <div className="order-4 mt-4 space-y-3" data-testid="meu-pedido-de-novo">
          <div className="flex flex-col gap-3">
            <ButtonLink
              href={`/dashboard/pedidos/novo?de=${id}&rever=1`}
              className="w-full"
              data-testid="meu-pedido-pedir-de-novo"
            >
              Pedir de novo com os mesmos dados
            </ButtonLink>
            <ButtonLink
              href={`/dashboard/pedidos/novo?de=${id}`}
              variant="secondary"
              className="w-full"
              data-testid="meu-pedido-ajustar-datas"
            >
              Ajustar as datas primeiro
            </ButtonLink>
          </div>
          <p className="text-xs text-muted">{TEXTO_PEDIR_DE_NOVO}</p>
        </div>
      )}
      </div>

      <div className="contents lg:block" data-testid="meu-pedido-lateral">
      <Panel className="order-2 mt-4 lg:mt-0" data-testid="meu-pedido-resumo-cartao">
        {/* E1418 conformidade, peça 3: o resumo em linhas rótulo · valor (.vals .row do mockup). */}
        <dl className="divide-y divide-line text-sm" data-testid="meu-pedido-resumo">
          {(
            [
              ["Cidade", r.cidade],
              ["Período", r.periodo],
              ["Até quanto", r.ate],
              ["Quem vai", r.quemVai],
            ] as const
          ).map(([rotulo, valor]) => (
            <div key={rotulo} className="flex items-baseline justify-between gap-3 py-2">
              <dt className="shrink-0 text-muted">{rotulo}</dt>
              <dd className="min-w-0 text-right font-semibold text-ink">{valor}</dd>
            </div>
          ))}
          <div className="hidden items-baseline justify-between gap-3 py-2 lg:flex">
            <dt className="shrink-0 text-muted">Publicado</dt>
            <dd className="min-w-0 text-right font-semibold text-ink">
              {publicadoCurto(String(p.criado_em), hojeISO)}
            </dd>
          </div>
        </dl>
      </Panel>

      {erro && (
        <p
          role="alert"
          className="order-4 mt-4 text-sm text-red-600"
          data-testid="meu-pedido-erro"
        >
          {erro}
        </p>
      )}

      {aberto && (
        <div className="order-4 mt-4 space-y-3" data-testid="meu-pedido-acoes">
          {/* E1418 conformidade, peça 3: os botões a toda a largura, um por linha; na tela 11 «Editar» é o primário.
              O «Encerrar» fica como texto vermelho: é a regra do sistema de botões (o destrutivo nunca é caixa). */}
          <div className="flex flex-col gap-3">
            <ButtonLink
              href={`/dashboard/pedidos/novo?editar=${id}`}
              variant={fase === "sem_resposta" ? "primary" : "secondary"}
              className="w-full"
              data-testid="meu-pedido-editar"
            >
              Editar o pedido
            </ButtonLink>
            {fase === "sem_resposta" && (
              <ButtonLink
                href={`/buscar?${new URLSearchParams({ local: String(p.cidade) }).toString()}`}
                variant="secondary"
                className="w-full"
              >
                Ver as casas que existem
              </ButtonLink>
            )}
            {fase === "pausado" ? (
              <Button
                variant="secondary"
                disabled={ocupado}
                onClick={() => void rodar(() => pausarPedido(id, false))}
                className="w-full"
                data-testid="meu-pedido-reativar"
              >
                Reativar o pedido
              </Button>
            ) : (
              <Button
                variant="secondary"
                disabled={ocupado}
                onClick={() => void rodar(() => pausarPedido(id, true))}
                className="w-full"
                data-testid="meu-pedido-pausar"
              >
                Pausar o pedido
              </Button>
            )}
            <Button
              variant="destructive"
              disabled={ocupado}
              onClick={() => setConfirmarEncerrar(true)}
              data-testid="meu-pedido-encerrar"
            >
              Encerrar o pedido
            </Button>
          </div>
          {confirmarEncerrar && (
            <div
              className="rounded-xl border border-line bg-white p-3 text-sm"
              data-testid="meu-pedido-encerrar-confirmar"
            >
              <p className="text-ink">
                Encerrar tira o pedido do mural. As conversas que ele abriu
                ficam em Mensagens.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={ocupado}
                  onClick={() =>
                    void rodar(() => excluirPedido(id), "/dashboard/pedidos")
                  }
                >
                  Encerrar
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={ocupado}
                  onClick={() => setConfirmarEncerrar(false)}
                >
                  Voltar
                </Button>
              </div>
            </div>
          )}
          <p className="text-xs text-muted lg:hidden">
            {fase === "sem_resposta"
              ? TEXTO_SEM_RESPOSTA_CONTINUA
              : TEXTO_EDITAR_AVISA}
          </p>
        </div>
      )}
      </div>
    </div>
  );
}
