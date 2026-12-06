import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { Button, ButtonLink } from "@/components/ui/button";
import type { EstadoTopo, PassoTopo } from "@/lib/cadastro-v2/moldura";
import { ETAPAS, TOTAL_ETAPAS, rotaDoPrototipo, type Estado, type RascunhoEnsaio } from "@/lib/prototipos/cadastro/fixtures";
import { RODAPE } from "@/lib/prototipos/cadastro/textos";
import { PreviaAnuncio } from "./previa-anuncio";
import { VerPrevia } from "./ver-previa";
import { ParaPublicarFalta } from "./para-publicar-falta";
import { RascunhoVivo } from "./rascunho-vivo";
import { TopoPassos } from "./topo-passos";
import { RodapeCadastro } from "./rodape-cadastro";

/** Os 10 passos da barra do topo no protótipo: âmbar onde há pendência; ✓ nos que ficaram para trás (fora do vazio). */
function passosDoTopo(n: number, estado: Estado, pendencias: Record<number, string[]>): PassoTopo[] {
  return ETAPAS.map((e) => {
    const faltam = pendencias[e.n] ?? [];
    const st: EstadoTopo = e.n === n ? "atual" : faltam.length > 0 ? "falta" : estado !== "vazio" && e.n < n ? "feito" : "a-fazer";
    return { n: e.n, nome: e.nome, estado: st, faltam };
  });
}

/**
 * Cadastro v2 (E1328) — A MOLDURA, igual para os 10 passos (coordenador, 04/12, secção 2):
 * • no topo, uma barra compacta "3 de 10 · Endereço", com as etapas que têm pendências marcadas (W-2);
 * • no computador, duas colunas: o formulário à esquerda; à direita, a prévia do anúncio ao vivo, fixa;
 * • no telemóvel, uma coluna, com "Ver prévia" a abrir a prévia numa folha;
 * • no fundo, um rodapé fixo com "Voltar", "Continuar" e "Guardado há 2 s".
 * Uma pergunta por bloco, com rótulo real e, no máximo, uma linha de ajuda.
 */
export function Moldura(p: {
  n: number;
  estado: Estado;
  r: RascunhoEnsaio;
  pendencias: Record<number, string[]>;
  pergunta: string;
  ajuda?: string | null;
  /** Passo 5: "Comodidades · 1 de 3" por cima da pergunta. */
  subtitulo?: string | null;
  /** O "Continuar" (no Passo 5, a próxima parte). null = não há (Passo 10: o "Publicar" vive na revisão). */
  continuar: string | null;
  voltar: string | null;
  /** W-2: só o Endereço bloqueia o "Continuar" (as etapas seguintes precisam dele). */
  bloqueado?: boolean;
  /** Passo 10: o primário do rodapé é "Publicar anúncio", desligado, com o motivo escrito ao lado. */
  primarioFinal?: { rotulo: string; motivo: string | null } | null;
  children: ReactNode;
}) {
  const minhas = p.pendencias[p.n] ?? [];
  return (
    <RascunhoVivo inicial={p.r}>
    <div className="relative min-h-screen bg-surface-2" data-testid="v2-moldura" data-etapa={p.n} data-estado={p.estado}>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-8">
          <Logo href={null} />
          <Link href="/dashboard/imoveis" className="inline-flex min-h-11 items-center text-sm font-semibold text-ink">
            Sair
          </Link>
        </div>
      </header>

      <TopoPassos n={p.n} passos={passosDoTopo(p.n, p.estado, p.pendencias)} href={(k) => rotaDoPrototipo(k, p.estado)} />

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
        <main className="min-w-0" data-testid="v2-formulario">
          {p.subtitulo && <p className="text-sm font-semibold text-forest">{p.subtitulo}</p>}
          <h1 className="mt-1 text-2xl font-semibold text-ink">{p.pergunta}</h1>
          {p.ajuda && <p className="mt-2 text-sm text-muted">{p.ajuda}</p>}
          <div className="mt-6">{p.children}</div>
          {minhas.length > 0 && p.n !== 10 && <ParaPublicarFalta itens={minhas} />}
          <div className="mt-6 lg:hidden">
            <VerPrevia>
              <PreviaAnuncio />
            </VerPrevia>
          </div>
        </main>
        <aside className="hidden lg:block" aria-label="Prévia do anúncio ao vivo">
          <div className="sticky top-6">
            <PreviaAnuncio />
          </div>
        </aside>
      </div>

      <RodapeCadastro
        n={p.n}
        total={TOTAL_ETAPAS}
        voltar={p.voltar ? { href: p.voltar } : null}
        guardado={p.estado !== "vazio" ? RODAPE.guardado : null}
        motivo={p.primarioFinal?.motivo ?? null}
        primario={
          p.primarioFinal ? (
            <Button type="button" size="lg" disabled data-testid="v2-publicar">
              {p.primarioFinal.rotulo}
            </Button>
          ) : p.continuar && p.bloqueado ? (
            <Button type="button" size="lg" disabled className="sm:min-w-40" data-testid="v2-continuar">
              {RODAPE.continuar} <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          ) : p.continuar ? (
            <ButtonLink href={p.continuar} size="lg" className="sm:min-w-40" data-testid="v2-continuar">
              {RODAPE.continuar} <ArrowRight className="h-4 w-4" aria-hidden />
            </ButtonLink>
          ) : null
        }
      />
    </div>
    </RascunhoVivo>
  );
}
