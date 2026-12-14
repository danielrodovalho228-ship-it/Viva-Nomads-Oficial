"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { InterruptorSomMensagem } from "@/components/painel/som-mensagem";
import { COR_DO_FIM, LETRA_DO_FIM } from "@/components/menu-unico/tela-do-fim";
import { cn } from "@/lib/utils";
import { getCanais, setCanais } from "@/lib/data/canais-actions";
import { getCategoriasDesligadas, setCategoriasDesligadas } from "@/lib/data/notif-categorias-actions";
import { getAlertasEquipe, setAlertasEquipe } from "@/lib/data/pedidos-actions";
import type { CategoriaComInterruptor } from "@/config/matriz-notificacoes";
import { CANAIS_AVISO, CONVITE_CELULAR_WHATSAPP, HORARIO_SILENCIO, TIPOS_AVISO, categoriasDesligadasDe, tiposDeDesligadas, type CanaisAviso, type PreferenciasIniciais } from "@/lib/conta/tela-notificacoes";

type Tipos = Record<CategoriaComInterruptor, boolean>;

/**
 * A6 — Conta › Notificações (mockup perfil-06): o cartão dos tipos de aviso (Novas mensagens, Lembretes da estadia,
 * Novidades e dicas, Sugestões e novidades) e o cartão "Canais" (push, WhatsApp, e-mail) e um só "Guardar" no fim (menu, tela 11). Decisões e segurança
 * sempre chegam (sem interruptor). Gravar a preferência não liga envio: WhatsApp e push seguem atrás das chaves.
 */
export function TelaNotificacoes({ inicial = null }: { inicial?: PreferenciasIniciais | null }) {
  // E549: a página lê as preferências no servidor — os interruptores já nascem ligados/desligados. Antes, os 7 ficavam
  // no trilho de carregamento (oval vazio) enquanto as três leituras do navegador não voltavam.
  const [tipos, setTipos] = useState<Tipos | null>(inicial ? tiposDeDesligadas(inicial.desligadas) : null);
  const [canais, setCanaisUi] = useState<CanaisAviso | null>(inicial?.canais ?? null);
  // E703: sem celular cadastrado o WhatsApp fica desligado e indisponível, com o convite a cadastrar o número.
  const [temCelular, setTemCelular] = useState<boolean>(inicial?.canais?.temCelular !== false);
  const [equipe, setEquipe] = useState<boolean | null>(inicial?.equipe ?? null);
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  // Achados 52/53: sem ler as preferências gravadas, a tela não abre com valores padrão (todos ligados) — salvar isso
  // religaria o que a pessoa desligou, inclusive "Sugestões e novidades". Mostra o aviso com "Tentar de novo".
  const [falhou, setFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    // Com o estado vindo da página, o navegador só relê em "Tentar de novo".
    if (inicial && tentativa === 0) return;
    let vivo = true;
    Promise.all([getCategoriasDesligadas(), getCanais(), getAlertasEquipe().catch(() => null)])
      .then(([desl, c, eq]) => {
        if (!vivo) return;
        setFalhou(false);
        setTipos(tiposDeDesligadas(desl));
        setCanaisUi(c);
        setTemCelular(c.temCelular !== false);
        setEquipe(eq);
      })
      .catch(() => vivo && setFalhou(true));
    return () => {
      vivo = false;
    };
  }, [tentativa, inicial]);

  async function salvar() {
    if (!tipos || !canais) return;
    setSalvando(true);
    setMsg(null);
    const [a, b] = await Promise.all([
      setCategoriasDesligadas(categoriasDesligadasDe(tipos)).catch(() => ({ ok: false })),
      setCanais(canais).catch(() => ({ ok: false })),
    ]);
    setSalvando(false);
    setMsg(a.ok && b.ok ? { ok: true, texto: "Preferências salvas." } : { ok: false, texto: "Não foi possível salvar. Tente de novo." });
  }

  async function alternarEquipe(v: boolean) {
    const antes = equipe;
    setEquipe(v);
    const r = await setAlertasEquipe(v).catch(() => ({ ok: false }));
    if (!r.ok) setEquipe(antes);
  }

  if (falhou && (!tipos || !canais))
    return (
      <p role="alert" className="rounded-xl bg-white p-4 text-sm text-red-700" data-testid="tela-notificacoes-falha">
        Não foi possível carregar suas preferências de aviso agora. Nada foi alterado.{" "}
        <button type="button" className="font-semibold text-forest underline underline-offset-2" onClick={() => setTentativa((n) => n + 1)} data-testid="tela-notificacoes-tentar">
          Tentar de novo
        </button>
      </p>
    );
  // Estabilidade (02/11): carregando, a MESMA tela (títulos e textos são fixos) com um trilho neutro no lugar de cada
  // interruptor — nunca um estado ligado/desligado ainda não lido. Antes, dois blocos de 224 px viravam cartões de
  // ~420 px e empurravam "Avisos recentes" (salto de layout 0,13 no celular).
  const carregando = !tipos || !canais;
  const trilho = <span className="block h-6 w-11 shrink-0 rounded-full bg-surface-2" aria-hidden data-testid="notif-trilho-carregando" />;

  return (
    <div className="grid gap-4" aria-busy={carregando || undefined} data-testid={carregando ? "tela-notificacoes-carregando" : "tela-notificacoes"}>
      {/* Menu, tela 11 (mockup menu-destinos-celular): os canais primeiro, depois os temas, o silêncio e um só Guardar. */}
      <section className="rounded-xl border border-line bg-white px-4 pt-3 sm:px-6" aria-labelledby="notif-canais-titulo">
        <h2 id="notif-canais-titulo" className={cn("font-semibold", COR_DO_FIM.tinta, LETRA_DO_FIM.cartao)}>
          Canais
        </h2>
        <ul className="divide-y divide-divisor">
          {CANAIS_AVISO.map((c) => (
            <Linha key={c.canal} titulo={c.titulo} texto={c.texto} extra={c.canal === "whatsapp" && !temCelular ? (
                <span className={cn("mt-1 block", COR_DO_FIM.apoio, LETRA_DO_FIM.apoio)} data-testid="notif-whatsapp-convite">
                  {CONVITE_CELULAR_WHATSAPP.texto}{" "}
                  <Link href={CONVITE_CELULAR_WHATSAPP.href} className="font-semibold text-forest underline">
                    {CONVITE_CELULAR_WHATSAPP.rotulo}
                  </Link>
                </span>
              ) : undefined}>
              {canais ? <Switch checked={canais[c.canal] && !(c.canal === "whatsapp" && !temCelular)} disabled={c.canal === "whatsapp" && !temCelular} onChange={(v) => setCanaisUi({ ...canais, [c.canal]: v })} label={c.titulo} testId={`notif-canal-${c.canal}`} /> : trilho}
            </Linha>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-line bg-white px-4 sm:px-6" aria-label="Tipos de aviso">
        <ul className="divide-y divide-divisor">
          {TIPOS_AVISO.map((t) => (
            <Linha key={t.categoria} titulo={t.titulo} texto={t.texto}>
              {tipos ? <Switch checked={tipos[t.categoria]} onChange={(v) => setTipos({ ...tipos, [t.categoria]: v })} label={t.titulo} testId={`notif-tipo-${t.categoria}`} /> : trilho}
            </Linha>
          ))}
        </ul>
      </section>
      <p className={cn("px-1", COR_DO_FIM.apoio, LETRA_DO_FIM.texto)}>Decisões que dependem de você e avisos de segurança chegam sempre.</p>

      {/* Minha conta F3 (mockup minha-conta, tela 5): o horário de silêncio, da regra única — informação, sem interruptor. */}
      <section className="rounded-xl border border-line bg-white px-4 py-3 sm:px-6" aria-labelledby="notif-silencio-titulo" data-testid="notif-silencio">
        <h2 id="notif-silencio-titulo" className={cn("font-semibold", COR_DO_FIM.tinta, LETRA_DO_FIM.cartao)}>
          {HORARIO_SILENCIO.titulo}
        </h2>
        <p className={cn("mt-1", COR_DO_FIM.apoio, LETRA_DO_FIM.texto)}>{HORARIO_SILENCIO.texto}</p>
        <p className={cn("mt-1", COR_DO_FIM.apoio, LETRA_DO_FIM.texto)}>{HORARIO_SILENCIO.nota}</p>
      </section>

      {/* Um só Guardar, no fim, como no mockup: grava os canais e os temas de uma vez. */}
      <div className="grid gap-2">
        <Button type="button" variant="fim" className="w-full" onClick={salvar} disabled={salvando || carregando} data-testid="notif-salvar">
          {salvando && <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden />} Guardar
        </Button>
        {msg && (
          <p role="status" className={msg.ok ? "text-center text-sm text-forest" : "text-center text-sm text-red-700"} data-testid="notif-salvar-msg">
            {msg.texto}
          </p>
        )}
      </div>

      {/* E445 item 6: o som de mensagem nova é deste aparelho (grava na hora, fora do Guardar). */}
      <section className="rounded-xl border border-line bg-white px-4 sm:px-6" aria-label="Neste aparelho" data-testid="notif-neste-aparelho">
        <ul>
          <Linha titulo="Som de mensagem nova" texto="Um toque discreto quando chega mensagem com o site aberto. Vale para este aparelho.">
            <InterruptorSomMensagem />
          </Linha>
        </ul>
      </section>

      {equipe !== null && (
        <section className="rounded-xl border border-line bg-white px-4 sm:px-6" aria-label="Equipe">
          <ul>
            <Linha titulo="Receber alertas da equipe" texto="Documento na fila, chamado novo e parceiro aguardando aprovação.">
              <Switch checked={equipe} onChange={(v) => void alternarEquipe(v)} label="Receber alertas da equipe" testId="notif-equipe" />
            </Linha>
          </ul>
        </section>
      )}
    </div>
  );
}

function Linha({ titulo, texto, extra, children }: { titulo: string; texto: string; extra?: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex min-h-12 items-center justify-between gap-4 py-3">
      <span className="min-w-0">
        <span className={cn("block font-semibold", COR_DO_FIM.tinta, LETRA_DO_FIM.rotulo)}>{titulo}</span>
        <span className={cn("block", COR_DO_FIM.apoio, LETRA_DO_FIM.apoio)}>{texto}</span>
        {extra}
      </span>
      {children}
    </li>
  );
}
