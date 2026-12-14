"use client";

import { useEffect, useState } from "react";
import { Panel } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { FRASES_NAO_FUI_EU, avisoDepoisDoNaoFuiEu, fecharAsOutras, listaDepoisDoNaoFuiEu } from "@/lib/seguranca/aparelho-novo";
import { fecharSessao, minhasSessoes } from "@/lib/data/sessoes-actions";
import { MSG_FECHAR_FALHOU, TEXTOS_SESSOES, linhaDaSessao, ordenarSessoes, type SessaoDaConta } from "@/lib/seguranca/sessoes";

/**
 * Segurança F1b — Conta › Segurança › Sessões e aparelhos. Cada sessão aberta: o aparelho, quando entrou e a última
 * atividade. Este aparelho vem primeiro, marcado, sem botões (para ele há o Sair). Nas outras: "Fechar" e "Não fui eu"
 * (fecha e pede para trocar a senha, com o link para a seção).
 */
export function SessoesAparelhos() {
  const [lista, setLista] = useState<SessaoDaConta[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    minhasSessoes()
      .then((r) => {
        if (!vivo) return;
        if (r.ok) setLista(ordenarSessoes(r.sessoes));
        else setFalhou(true);
      })
      .catch(() => vivo && setFalhou(true));
    return () => {
      vivo = false;
    };
  }, []);

  async function fechar(id: string, naoFuiEu: boolean) {
    setOcupado(id);
    setErro(null);
    setAviso(null);
    const r = await fecharSessao({ id, naoFuiEu }).catch(() => ({ ok: false as const, erro: MSG_FECHAR_FALHOU }));
    setOcupado(null);
    if (!r.ok) {
      setErro(r.erro);
      return;
    }
    // Segurança F2c: o "Não fui eu" fecha também as outras sessões (este aparelho fica), como o do alerta.
    // Só se promete o que se confirmou: a lista só esvazia e o aviso só diz "fechamos as outras" se o signOut deu certo.
    if (naoFuiEu) {
      const sb = createClient();
      const outrasFechadas = sb ? await fecharAsOutras((o) => sb.auth.signOut(o)) : false;
      setLista((l) => (l ? listaDepoisDoNaoFuiEu(l, id, outrasFechadas) : l));
      setAviso(`${FRASES_NAO_FUI_EU.essaSessao} ${avisoDepoisDoNaoFuiEu({ outrasFechadas, trava: r.trava })}`);
    } else {
      setLista((l) => (l ? l.filter((x) => x.id !== id) : l));
      setAviso(TEXTOS_SESSOES.fechada);
    }
  }

  const outras = lista?.filter((x) => !x.atual).length ?? 0;

  return (
    <Panel id="sessoes" title={TEXTOS_SESSOES.titulo} className="mt-6" data-testid="sessoes-aparelhos" aria-busy={!lista && !falhou}>
      <p className="text-sm text-muted">{TEXTOS_SESSOES.explicacao}</p>
      {falhou && <p className="mt-3 text-sm text-ink">{TEXTOS_SESSOES.falhou}</p>}
      {lista && (
        <ul className="mt-4 divide-y divide-line">
          {lista.map((x) => {
            const l = linhaDaSessao(x);
            return (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-3" data-testid={`sessao-${x.id}`}>
                <span className="min-w-0">
                  <span className="block text-base font-semibold text-ink">
                    {l.titulo}
                    {l.marca && <span className="ml-2 rounded-full bg-sage-100 px-2 py-1 text-xs font-semibold text-forest">{l.marca}</span>}
                  </span>
                  <span className="block text-sm text-muted">{l.detalhe}</span>
                </span>
                {!x.atual && (
                  <span className="flex gap-2">
                    <Button variant="secondary" size="sm" disabled={ocupado === x.id} onClick={() => void fechar(x.id, false)} data-testid={`sessao-fechar-${x.id}`}>
                      {TEXTOS_SESSOES.fechar}
                    </Button>
                    <Button variant="ghost" size="sm" disabled={ocupado === x.id} onClick={() => void fechar(x.id, true)} data-testid={`sessao-nao-fui-eu-${x.id}`}>
                      {TEXTOS_SESSOES.naoFuiEu}
                    </Button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {lista && outras === 0 && <p className="mt-2 text-sm text-ink" data-testid="sessoes-so-este">{TEXTOS_SESSOES.vazio}</p>}
      {lista && outras > 0 && <p className="mt-2 text-sm text-muted">{TEXTOS_SESSOES.limite}</p>}
      {aviso && (
        <p role="status" className="mt-3 text-sm text-ink" data-testid="sessoes-aviso">
          {aviso}{" "}
          <a href="#trocar-senha" className="font-semibold underline underline-offset-4">
            Trocar a senha
          </a>
        </p>
      )}
      {erro && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {erro}
        </p>
      )}
    </Panel>
  );
}
