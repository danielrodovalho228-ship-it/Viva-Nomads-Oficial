"use client";

import { useEffect, useRef, useState } from "react";
import { ABAS_POR_PAPEL, papelDaBarra } from "@/lib/nav-mobile";
import { FAIXA, type ContadorMenu, type MenuUnico } from "@/lib/menu-unico/menu-unico";
import { BarraMenuUnico, FaixaMenuUnico, PainelMenuUnico, type Tela } from "@/components/menu-unico/pecas";
import { SeletorDeModoDoMenu } from "@/components/menu-unico/seletor-de-modo";

export interface PessoaDaCasca {
  nome: string;
  iniciais: string;
  papeis: string;
  modo: "owner" | "tenant";
  parceiroAprovado: boolean;
}

/**
 * E1427 — o PROTÓTIPO do menu único no laboratório, montado com as MESMAS peças da casca real (components/menu-unico/
 * pecas.tsx): faixa curta em cima, o painel pela direita e a barra de baixo com as 5 abas de trabalho do papel da tela
 * aberta. Aqui um destino troca só a tela de ensaio (sem sair da rota); as capturas dele são a referência aprovada.
 */
export function CascaMenuUnico({
  pessoa,
  menu,
  contagens,
  telaInicial,
  abertoInicial,
  grupoInicial,
}: {
  pessoa: PessoaDaCasca | null;
  menu: MenuUnico | null;
  contagens: Record<ContadorMenu, number>;
  telaInicial: Tela;
  abertoInicial: boolean;
  grupoInicial: string | null;
}) {
  const [tela, setTela] = useState<Tela>(telaInicial);
  const [aberto, setAberto] = useState(abertoInicial);
  const [grupo, setGrupo] = useState<string | null>(grupoInicial);
  const fechar = useRef<HTMLButtonElement>(null);
  const abrir = useRef<HTMLButtonElement>(null);

  const jaAbriu = useRef(false);
  useEffect(() => {
    // Fechado (X, Esc, véu ou folha): o foco volta ao ≡ que abriu o menu.
    if (!aberto) {
      if (jaAbriu.current) abrir.current?.focus();
      return;
    }
    jaAbriu.current = true;
    fechar.current?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAberto(false);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [aberto]);

  const ir = (t: Tela) => {
    setTela(t);
    setAberto(false);
  };
  const caminho = tela.href.split("#")[0].split("?")[0];
  const papel = pessoa ? papelDaBarra({ admin: false, modo: pessoa.modo, parceiroAprovado: pessoa.parceiroAprovado, pathname: caminho }) : null;
  const barra = papel ? ABAS_POR_PAPEL[papel] : [];
  const numero = (k?: string) => (k && k in contagens ? contagens[k as ContadorMenu] : 0);
  const quem = pessoa ? { nome: pessoa.nome, papeis: pessoa.papeis } : null;
  const trocarModo = (papel: string) => {
    const u = new URL(window.location.href);
    u.searchParams.set("modo", papel);
    u.searchParams.set("menu", "aberto");
    window.location.assign(u.toString());
  };

  return (
    <div className="flex min-h-dvh flex-col bg-surface" data-testid="mu-casca" data-papel-barra={papel ?? ""}>
      <FaixaMenuUnico pessoa={quem} titulo={tela.rotulo} avisos={contagens.avisos} perfil={FAIXA.foto} aberto={aberto} onAbrir={() => setAberto(true)} irPara={ir} abrirRef={abrir} />

      <main className="mx-auto w-full max-w-3xl flex-1 p-4 lg:p-8" data-testid="mu-conteudo" data-tela={tela.href}>
        <h1 className="font-title text-2xl font-semibold text-ink">{tela.rotulo}</h1>
        <div className="mt-4 rounded-xl border border-line bg-white p-4">
          <p className="text-sm text-muted">Aqui abre a tela “{tela.rotulo}”. O menu está sempre a um toque, no ≡ em cima, à direita.</p>
        </div>
      </main>

      {barra.length > 0 && (
        <BarraMenuUnico
          className="sticky bottom-0 z-20 lg:hidden"
          rotulo="Barra de baixo"
          irPara={ir}
          abas={barra.map((t) => ({
            href: t.href,
            rotulo: t.label,
            icone: t.icon,
            // A aba acende pelo endereço inteiro (as do avaliador são âncoras da mesma página) ou pelas subabas dela.
            atual: t.href === tela.href || (!t.href.includes("#") && (t.href === caminho || (t.ativoEm ?? []).some((a) => caminho === a.split("?")[0] || caminho.startsWith(a.split("?")[0] + "/")))),
            contagem: numero(t.badge),
          }))}
        />
      )}

      {/* E1487 variante A: com o modo dado (?modo=), o seletor REAL por baixo do cartão; tocar outro papel abre o protótipo nesse modo. */}
      <PainelMenuUnico
        pessoa={quem}
        menu={menu}
        aberto={aberto}
        grupo={grupo}
        alternarGrupo={setGrupo}
        fechar={() => setAberto(false)}
        fecharRef={fechar}
        numero={numero}
        irPara={ir}
        seletor={menu?.seletor && <SeletorDeModoDoMenu seletor={menu.seletor} trocar={trocarModo} aoAnunciar={() => setAberto(false)} />}
      />
    </div>
  );
}
