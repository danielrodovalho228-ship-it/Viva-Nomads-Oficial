"use client";

import { useEffect, useRef, useState } from "react";
import type { SecaoImovel } from "@/lib/imovel-pagina";
import { aPessoaRolou, type Deixada } from "@/lib/imovel/abas-conferencia";
import { cn } from "@/lib/utils";

/**
 * Abas âncora da página do imóvel (ordem d943f893): presas logo abaixo do cabeçalho
 * ao rolar, a aba da seção visível fica marcada e o toque leva até a seção. No
 * celular as abas rolam na horizontal e a ativa se mantém à vista.
 * E795: fundo opaco — o texto que rola por baixo não aparece através da barra.
 * E1342: presas à altura do cabeçalho preso do modo em que se está (--topo-fixo: 72 px no site, 48 px no app) — antes,
 * 72 px fixos deixavam no app uma faixa de 24 px por onde o conteúdo passava cortado.
 */
export function NavSecoes({ secoes }: { secoes: SecaoImovel[] }) {
  const [ativa, setAtiva] = useState(secoes[0]?.id);
  const lista = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const els = secoes.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e);
    if (els.length === 0) return;
    // A seção "ativa" é a última cujo topo já passou da faixa logo abaixo das abas.
    const atualizar = () => {
      const limite = 150;
      let atual = els[0].id;
      for (const el of els) if (el.getBoundingClientRect().top - limite <= 0) atual = el.id;
      // Última seção curta: no fim da página ela nunca chega ao topo — marca quando já está à vista.
      const ultima = els[els.length - 1];
      const r = ultima.getBoundingClientRect();
      const noFim = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (noFim || (r.top < window.innerHeight * 0.5 && r.bottom > 0)) atual = ultima.id;
      setAtiva(atual);
    };
    atualizar();
    window.addEventListener("scroll", atualizar, { passive: true });
    return () => window.removeEventListener("scroll", atualizar);
  }, [secoes]);

  // Mantém a aba ativa visível na faixa rolável do celular.
  useEffect(() => {
    const el = lista.current?.querySelector<HTMLElement>(`[data-secao="${ativa}"]`);
    const caixa = lista.current;
    if (!el || !caixa) return;
    const esq = el.offsetLeft - 16;
    if (esq < caixa.scrollLeft || el.offsetLeft + el.offsetWidth > caixa.scrollLeft + caixa.clientWidth)
      caixa.scrollTo({ left: Math.max(0, esq), behavior: "smooth" });
  }, [ativa]);

  const caixaNav = useRef<HTMLElement>(null);
  const trava = useRef<number | undefined>(undefined);
  /** E1402: onde a aba deixou a página (a rolagem é instantânea: partida e alvo são o mesmo ponto), para saber se a pessoa rolou depois. */
  const deixada = useRef<Deixada | null>(null);

  // E1402: a conferência do E781 não luta com a rolagem de quem usa a página — roda, toque ou teclado da pessoa cancelam
  // as conferências que faltam (o toque numa aba volta a armá-las no clique).
  function pararConferencia() {
    window.clearTimeout(trava.current);
    trava.current = undefined;
  }
  useEffect(() => {
    const opcoes = { passive: true } as const;
    window.addEventListener("wheel", pararConferencia, opcoes);
    window.addEventListener("touchstart", pararConferencia, opcoes);
    window.addEventListener("keydown", pararConferencia);
    return () => {
      window.removeEventListener("wheel", pararConferencia);
      window.removeEventListener("touchstart", pararConferencia);
      window.removeEventListener("keydown", pararConferencia);
      pararConferencia();
    };
  }, []);

  // E781: o toque na aba rola ATÉ a seção por código (não só pelo salto nativo do #hash, que no celular podia não sair do
  // lugar, ou parar antes quando a página ainda carregava e mudava de altura), com a compensação do cabeçalho e das abas
  // presos; e confere de novo depois, corrigindo se o topo da seção foi empurrado. A aba só fica marcada com a página já lá.
  // E1402: a conferência para assim que a pessoa rola (não a puxa de volta à seção tocada).
  function irPara(e: React.MouseEvent, id: string) {
    const el = document.getElementById(id);
    if (!el) return; // sem a seção, deixa o salto nativo agir
    e.preventDefault();
    setAtiva(id);
    const ir = () => {
      const alvo = document.getElementById(id);
      if (!alvo) return;
      const nav = caixaNav.current?.getBoundingClientRect();
      const margem = (nav ? nav.bottom : 120) + 8;
      const delta = alvo.getBoundingClientRect().top - margem;
      // E1402 (Pista 3): rolagem INSTANTÂNEA. Com o html scroll-smooth, "auto" virava um deslize do navegador que seguia
      // até a seção por cima de qualquer outra rolagem feita no meio (código, arrasto da barra, botão do meio). Sem
      // deslize, a página fica num ponto só, e qualquer rolagem que a tire de lá é de outra origem e não é desfeita.
      if (Math.abs(delta) > 2) window.scrollTo({ top: window.scrollY + delta, behavior: "instant" });
      deixada.current = { de: window.scrollY, alvo: window.scrollY };
    };
    ir();
    history.replaceState(null, "", `#${id}`);
    window.clearTimeout(trava.current);
    let n = 0;
    const conferir = () => {
      // E1402: a página já não está onde a aba a deixou — a pessoa rolou; não a puxa de volta.
      if (aPessoaRolou({ deixada: deixada.current, agora: window.scrollY })) return pararConferencia();
      ir();
      if (++n < 4) trava.current = window.setTimeout(conferir, 350);
    };
    trava.current = window.setTimeout(conferir, 350);
  }

  return (
    <nav
      ref={caixaNav}
      aria-label="Seções do anúncio"
      data-testid="nav-secoes"
      className="sticky top-(--topo-fixo) z-20 -mx-4 mt-6 border-b border-line bg-white sm:-mx-8 lg:mx-0 print:hidden"
    >
      <div ref={lista} className="flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] sm:px-8 lg:px-0 [&::-webkit-scrollbar]:hidden">
        {secoes.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            data-secao={s.id}
            aria-current={ativa === s.id ? "true" : undefined}
            onClick={(e) => irPara(e, s.id)}
            className={cn(
              "shrink-0 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold transition-colors",
              ativa === s.id ? "border-forest text-forest" : "border-transparent text-muted hover:text-ink"
            )}
          >
            {s.rotulo}
          </a>
        ))}
      </div>
    </nav>
  );
}
