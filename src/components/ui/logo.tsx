import Link from "@/components/ui/link";
import { cn } from "@/lib/utils";

/**
 * Logótipo Viva Nomads. LG-1 (definição guardada do Daniel, relayada pelo Gerente em 18/12/2026): o logótipo oficial é
 * SÓ o nome «Viva Nomads», com espaço, intacto e igual em todo o site. Nunca leva símbolo, nunca é redesenhado e nunca
 * aparece colado como «VivaNomads». Antes, o símbolo «N» (vn-mark) vinha à frente do nome colado.
 * `align-top`: sem o símbolo de 32 px, o nome é mais baixo que a linha de texto; num bloco de texto (as telas simples de /auth),
 * a linha de base empurrava-o 2 px para baixo dos 56 px do topo (E1383, t2369). Num contentor flex, não muda nada.
 * Cores de sempre: «Viva» azul e «Nomads» verde (na versão `light`, para fundo escuro, branco e verde claro).
 */
export function Logo({
  href = "/",
  light = false,
  className,
  rotulo = "Viva Nomads — página inicial",
  prefetch,
  testId,
}: {
  /** null = só a marca, sem link (CADASTRO-MOLDURA: no assistente o logo não tira ninguém do fluxo). */
  href?: string | null;
  light?: boolean;
  className?: string;
  /** Nome acessível do link (sempre contendo «Viva Nomads», o texto visível). */
  rotulo?: string;
  /** E1025: `false` no painel — a página inicial é a saída dele e não é pré-carregada a cada tela. Sem valor, o padrão do Next. */
  prefetch?: boolean;
  /** E1484: o testid de quem usa o logo (ex.: "mu-logo" na faixa do menu único). */
  testId?: string;
}) {
  if (href === null)
    return (
      <span className={cn("inline-flex items-center gap-2 align-top", className)} aria-label="Viva Nomads" role="img" data-logo data-testid={testId}>
        <Wordmark light={light} />
      </span>
    );
  return (
    // O nome acessível CONTÉM o texto visível («Viva Nomads»): axe label-content-name-mismatch (t251).
    <Link href={href} prefetch={prefetch} className={cn("inline-flex items-center gap-2 align-top", className)} aria-label={rotulo} data-logo data-testid={testId}>
      <Wordmark light={light} />
    </Link>
  );
}

function Wordmark({ light }: { light?: boolean }) {
  return (
    <span className="font-title text-[1.2rem] font-semibold tracking-tight leading-none" data-logo-nome>
      {/* Auditoria anti-IA (item 2): só tokens do tema. Fundo escuro: branco e green-300. Fundo claro: o azul oficial e o verde de
          contraste (o verde da marca tem só 2,4:1 sobre branco; este passa de 4,5:1), com token próprio e a mesma cor de antes. */}
      <span className={light ? "text-white" : "text-marca-azul"}>Viva</span>{" "}<span className={light ? "text-green-300" : "text-marca-verde-sobre-claro"}>Nomads</span>
    </span>
  );
}
