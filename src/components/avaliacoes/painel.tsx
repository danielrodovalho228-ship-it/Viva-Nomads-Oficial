import Link from "next/link";
import { Clock, Home, Lock, Star } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/dashboard/primitives";
import { AvaliacoesRecebidasLista } from "@/components/avaliacoes/recebidas-lista";
import { hrefAvaliarEstadia } from "@/lib/avaliacoes";
import type { AvaliacaoRecebidaComRevisao } from "@/lib/data/avaliacoes-recebidas";
import type { AvaliacaoFeita } from "@/lib/data/avaliacoes-painel";
import type { AbaAvaliacoes } from "@/lib/conta/avaliacoes-recebidas";
import { ABAS_PAINEL, dataLonga, rotuloAba, rotuloFaltam, rotuloStatusFeita, TEXTO_SIGILO, type AbaPainel, type ParaAvaliar } from "@/lib/conta/painel-avaliacoes";
import { estrelasDaNota } from "@/lib/conta/tela-avaliacoes";
import { cn } from "@/lib/utils";
import { FILEIRA_ABAS } from "@/components/ui/abas-fileira";

const ROTA = "/dashboard/avaliacoes";

function Estrelas({ nota }: { nota: number }) {
  const cheias = estrelasDaNota(nota);
  return (
    <span className="flex gap-1 text-amber-500" role="img" aria-label={`Nota ${nota} de 5`} data-cheias={cheias}>
      {[0, 1, 2, 3, 4].map((i) => (
        <Star key={i} className={cn("h-5 w-5", i < cheias ? "fill-current" : "text-line")} aria-hidden />
      ))}
    </span>
  );
}

/**
 * E679 — o painel Avaliações unificado (mockup avaliacoes-painel): só a parte visual; a página busca os dados.
 * E1494 (14/12): as recebidas moram só na aba Recebidas — a aba "Para avaliar" não tem mais a região "Recebidas
 * recentes" — e cada aba tem o seu texto de vazio.
 */
export function PainelAvaliacoes({
  aba,
  filtro,
  busca,
  recebidas,
  feitas,
  paraAvaliar,
}: {
  aba: AbaPainel;
  filtro: AbaAvaliacoes;
  busca: string;
  recebidas: { userId: string; avaliacoes: AvaliacaoRecebidaComRevisao[] };
  feitas: AvaliacaoFeita[];
  paraAvaliar: ParaAvaliar[];
}) {
  return (
    // E898: o painel mora na casca da Conta (CascaConta ativo="avaliacoes", na página): o título, o voltar ("‹ Conta" no
    // celular), o menu lateral e a largura vêm de lá, como nas seções irmãs. Aqui só o conteúdo.
    <div className="w-full" data-testid="avaliacoes-painel">
      {/* E782: abas como as outras telas do painel (sublinhado, como Favoritos): o título da seção NÃO repete o da aba ativa. */}
      <nav className={cn("mt-4", FILEIRA_ABAS)} data-testid="painel-abas" aria-label="Avaliações">
        {ABAS_PAINEL.map((a) => (
          <Link
            key={a.valor}
            href={`${ROTA}?aba=${a.valor}`}
            aria-current={aba === a.valor ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex min-h-11 items-center whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition-colors sm:text-base",
              aba === a.valor ? "border-forest text-forest" : "border-transparent text-muted hover:text-ink"
            )}
            data-testid={`painel-aba-${a.valor}`}
          >
            {rotuloAba(a.valor, paraAvaliar.length)}
          </Link>
        ))}
      </nav>

      {aba === "para-avaliar" && (
        <div className="mt-6" data-testid="painel-para-avaliar" aria-label="Para avaliar" role="region">
          {paraAvaliar.length === 0 ? (
            <div className="mt-3">
              <EmptyState
                ilustracao="checklist"
                title="Nada para avaliar agora"
                text="Quando uma estadia termina, você tem 14 dias para avaliar a outra parte."
                action={
                  <ButtonLink href="/dashboard/locacoes" variant="secondary" size="sm">
                    Ver minhas estadias
                  </ButtonLink>
                }
              />
            </div>
          ) : (
            <ul className="mt-3 grid gap-3">
              {paraAvaliar.map((p) => (
                <li key={p.contratoId} className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 rounded-xl bg-white p-4 border border-line sm:grid-cols-[auto_1fr_auto] sm:items-center sm:gap-x-5" data-testid="painel-cartao-avaliar">
                  <span aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-sage-100 text-forest sm:h-20 sm:w-20">
                    <Home className="h-8 w-8" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-lg font-semibold text-ink">
                      {p.papel === "dono" ? "Avalie o morador" : "Avalie sua estadia"} <span className="font-normal">— {p.titulo}</span>
                    </p>
                    {p.encerradoEm && <p className="mt-1 text-sm text-muted">Contrato encerrado em {dataLonga(p.encerradoEm)}</p>}
                    <span className="mt-2 inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-900" data-testid="painel-prazo">
                      <Clock className="h-4 w-4" aria-hidden /> {rotuloFaltam(p.dias)}
                    </span>
                  </div>
                  <ButtonLink href={hrefAvaliarEstadia(p.contratoId, p.papel)} variant="outline" size="lg" className="col-span-2 sm:col-span-1" data-testid="painel-avaliar-agora">
                    Avaliar agora
                  </ButtonLink>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-4 flex items-center gap-3 rounded-xl bg-sage-100 px-4 py-3 text-sm text-ink" data-testid="painel-sigilo">
            <Lock className="h-5 w-5 shrink-0 text-forest" aria-hidden /> {TEXTO_SIGILO}
          </p>
        </div>
      )}

      {aba === "recebidas" && (
        <div className="mt-6">
          <AvaliacoesRecebidasLista res={recebidas} filtro={filtro} busca={busca} />
        </div>
      )}

      {aba === "feitas" && (
        <div className="mt-6" data-testid="painel-feitas" aria-label="Feitas" role="region">
          {feitas.length === 0 ? (
            <div className="mt-3">
              <EmptyState ilustracao="confirmado" title="Você ainda não avaliou ninguém" text="As avaliações que você enviar aparecem aqui, com o estado de cada uma."
                action={
                  <ButtonLink href={`${ROTA}?aba=para-avaliar`} variant="secondary" size="sm">
                    Ver o que falta avaliar
                  </ButtonLink>
                }
              />
            </div>
          ) : (
            <ul className="mt-3 grid gap-3">
              {feitas.map((f) => (
                <li key={f.id} className="rounded-xl bg-white p-4 border border-line" data-testid="painel-feita">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-lg font-semibold text-ink">{f.papelAutor === "proprietario" ? "Você avaliou o morador" : "Você avaliou o proprietário"}</p>
                    <Estrelas nota={f.nota} />
                  </div>
                  {f.imovelTitulo && <p className="text-sm text-muted">{f.imovelTitulo}</p>}
                  {f.comentario && <p className="mt-2 text-base text-ink">{f.comentario}</p>}
                  <p className="mt-2 text-sm font-medium text-forest" data-testid="painel-feita-estado">
                    {rotuloStatusFeita(f.status)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
