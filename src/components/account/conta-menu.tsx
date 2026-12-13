"use client";

import Link from "next/link";
import { ArrowLeftRight, Bell, ChevronRight, CircleHelp, CreditCard, Eye, FileText, Handshake, LayoutDashboard, LogOut, Shield, ShieldCheck, Star, UserRound, Users } from "lucide-react";
import { atalhosDaConta } from "@/lib/conta/atalhos-da-conta";
import { useContaDaCasca } from "./conta-da-casca";
import { useAvisos } from "@/components/painel/sino-avisos";
import { rotuloContagem } from "@/lib/notifications/sino";
import type { ItemConta } from "@/config/abas-painel";
import { cn } from "@/lib/utils";
import { SECOES_MENU_CONTA, type ItemSecao } from "@/lib/conta/secoes";
import { useSair } from "./use-sair";
import { FechamentoConta } from "./casca-conta";
import { TopoMinhaConta } from "./topo-minha-conta";
import { ITEM_COMO_ME_VEEM, ITEM_IDENTIDADE } from "@/lib/conta/minha-conta";

const ICONES_SECAO: Record<ItemSecao["icone"], React.ComponentType<{ className?: string }>> = {
  UserRound,
  Star,
  Users,
  FileText,
  Shield,
  ShieldCheck,
  Bell,
  CreditCard,
  CircleHelp,
};

type Grupo = { titulo: string | null; id?: string; itens: Item[] };
type Item = { href?: string; onClick?: () => void; label: string; descricao?: string; icon: React.ComponentType<{ className?: string }>; tom?: "perigo"; selo?: boolean };

/** E1404: os atalhos que só o avatar do topo tinha (sem a barra do topo no celular, moram aqui). */
const ATALHO: Record<string, { icon: Item["icon"]; descricao: string }> = {
  "modo-morador": { icon: ArrowLeftRight, descricao: "Ver a Viva como quem procura onde morar." },
  "modo-proprietario": { icon: ArrowLeftRight, descricao: "Ver os seus anúncios, interessados e contratos." },
  parceiro: { icon: Handshake, descricao: "O seu painel de parceiro: pedidos, agenda e ganhos." },
  ajuda: { icon: CircleHelp, descricao: "Central de ajuda, termos e privacidade." },
  admin: { icon: LayoutDashboard, descricao: "A área da equipe." },
};

function paraItem(i: ItemConta, onAcao?: (acao: NonNullable<ItemConta["acao"]>) => void): Item {
  const a = ATALHO[i.id] ?? { icon: ChevronRight, descricao: "" };
  const acao = i.acao;
  return acao && onAcao ? { onClick: () => onAcao(acao), label: i.rotulo, descricao: a.descricao, icon: a.icon } : { href: i.href, label: i.rotulo, descricao: a.descricao, icon: a.icon };
}

/** E1404: o número de avisos não lidos (o do antigo sino do topo), também na linha Notificações. */
function SeloNotificacoes() {
  const rotulo = rotuloContagem(useAvisos().naoLidas);
  if (!rotulo) return null;
  return (
    <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-champagne px-1 text-[11px] font-semibold leading-none tabular-nums text-forest" aria-label={`${rotulo} não lidas`} data-testid="conta-notificacoes-contagem">
      {rotulo}
    </span>
  );
}

/**
 * A Conta no CELULAR (site e app; A1, mockups perfil-01..08): o grupo "Conta" com as oito seções — cada uma abre a sua
 * tela com "‹ Conta" — e Sair. NAV-A (24/10): só a pessoa; o trabalho fica na barra verde (e na barra de abas).
 */
export function ContaMenu() {
  const sair = useSair();
  const casca = useContaDaCasca();
  const atalhos = casca ? atalhosDaConta(casca.itens).map((i) => paraItem(i, casca.onAcao)) : [];

  // A1: o grupo "Conta" são as oito seções (a mesma lista do menu lateral do computador, lib/conta/secoes).
  const grupos: Grupo[] = [
    {
      titulo: "Conta",
      // E493: sem a Ajuda (a porta dela é o "Ajuda" do menu da Conta, no avatar).
      itens: [
        ...SECOES_MENU_CONTA.map((s) => ({ href: s.href, label: s.rotuloMenu ?? s.rotulo, descricao: s.descricao, icon: ICONES_SECAO[s.icone], selo: s.id === "notificacoes" })),
        // Minha conta F1 (tela 1): a porta de "Como os outros me veem" (a prévia do que os outros abrem).
        { href: ITEM_COMO_ME_VEEM.href, label: ITEM_COMO_ME_VEEM.rotulo, descricao: ITEM_COMO_ME_VEEM.descricao, icon: Eye },
        // Minha conta F2 (tela 3): a porta de "Identidade e confiança".
        { href: ITEM_IDENTIDADE.href, label: ITEM_IDENTIDADE.rotulo, descricao: ITEM_IDENTIDADE.descricao, icon: ShieldCheck },
      ],
    },
    // E1404: o que vivia no menu do avatar (troca de modo, Parceiro, Ajuda, Painel admin), antes do Sair.
    { titulo: null, id: "atalhos", itens: atalhos },
    {
      // NAV-A: a Conta é só a PESSOA. Avisos (sino do topo), Verificação, Ferramentas, Indicações, Painel Admin e Equipe
      // moram na barra verde de trabalho; Termos e Privacidade, na Ajuda. Sair fecha a lista.
      titulo: null,
      itens: [{ onClick: sair, label: "Sair", descricao: "Encerrar a sessão neste aparelho.", icon: LogOut, tom: "perigo" }],
    },
  ];

  return (
    <div className="w-full space-y-4" data-testid="conta-menu">
      {/* A1: no celular (site e app) a Conta abre neste menu; cada seção é uma tela com "‹ Conta". */}
      <h1 className="font-title text-[28px] font-semibold leading-tight text-ink" data-testid="conta-h1">
        Conta
      </h1>
      {/* Minha conta F1 (tela 1): o cartão de quem é, antes da lista. */}
      <TopoMinhaConta />
      {grupos
        .filter((g) => g.itens.length > 0)
        .map((g, i) => (
          <section key={i} aria-label={g.id === "atalhos" ? "Atalhos" : (g.titulo ?? "Mais")} data-testid="conta-grupo" data-grupo={g.id ?? g.titulo ?? "mais"}>
          {/* E238: o grupo "Conta" não repete o título da tela logo abaixo dele ("Conta" uma vez só); o nome fica no
              aria-label da seção para o leitor de tela. */}
          {g.titulo && g.titulo !== "Conta" && <h2 className="mb-2 font-title text-base font-semibold text-ink">{g.titulo}</h2>}
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
            {g.itens.map((it) => {
              const Icon = it.icon;
              const conteudo = (
                <>
                  <span
                    className={cn(
                      "grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-white"
                    )}
                  >
                    <Icon className={cn("h-5 w-5", it.tom === "perigo" ? "text-red-600" : "text-forest")} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-sm font-semibold", it.tom === "perigo" ? "text-red-700" : "text-ink")}>
                      {it.label}
                    </span>
                    {/* Varredura 31/10: a 390 a descrição cortava ("O que disseram de você depois de cada …"); vai em até 2 linhas. */}
                    {it.descricao && <span className="line-clamp-2 text-xs text-muted" data-testid="conta-item-descricao">{it.descricao}</span>}
                  </span>
                  {it.selo && <SeloNotificacoes />}
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
                </>
              );
              const cls = "flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left";
              return (
                <li key={it.label}>
                  {it.href ? (
                    <Link href={it.href} className={cls}>
                      {conteudo}
                    </Link>
                  ) : (
                    <button type="button" onClick={it.onClick} className={cls}>
                      {conteudo}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          </section>
        ))}
      <FechamentoConta />
    </div>
  );
}
