"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AbreFecha } from "@/components/ui/abre-fecha";
import { Button } from "@/components/ui/button";
import { deslocamentoAcimaDaBarra, escolhaNaoSalva } from "@/lib/anuncio/motivo-aparelho";
import { MAX_MOTIVOS, OPCOES_MOTIVO, PREFIRO_NAO_DIZER, TEXTO_CONSENTIMENTO_SAUDE, rotuloDosMotivos } from "@/lib/anuncio/perto-motivo";

const ROTULOS = ["Motivo principal", "Segundo motivo (opcional)", "Terceiro motivo (opcional)"] as const;
const CAMPO = "mt-1 h-11 w-full rounded-lg border border-sage-200 bg-white px-3 text-sm text-ink disabled:text-muted";

/**
 * E1454 fatia 3 (quadros "Perto por motivo"): a linha "Motivo da estadia: …" no topo do "O que tem por perto". Tocar abre
 * até 3 escolhas por ordem de importância (a 1.ª com "Prefiro não dizer"). Com sessão, a troca grava no perfil e vale nos
 * outros anúncios; sem sessão, fica neste aparelho. Saúde só se guarda com a autorização marcada (começa desmarcada).
 */
export function MotivoDoPerto({
  motivos,
  saudeConsentida,
  logado,
  aparelho = true,
  onGuardar,
}: {
  motivos: readonly string[] | null;
  saudeConsentida: boolean;
  logado: boolean;
  /** Sem sessão: o navegador guarda a escolha? (defeito do Zeus, 14/12: a promessa só quando é verdade). */
  aparelho?: boolean;
  onGuardar: (motivos: string[], consentimentoSaude: boolean) => Promise<{ ok: boolean; erro?: string; soNestaVisita?: boolean }>;
}) {
  const base = useId();
  const inicial = Array.from({ length: MAX_MOTIVOS }, (_, n) => motivos?.[n] ?? "");
  const [escolhas, setEscolhas] = useState<string[]>(inicial);
  const [consentimento, setConsentimento] = useState(saudeConsentida);
  const [erro, setErro] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [soNestaVisita, setSoNestaVisita] = useState(false);

  // Z-070 (prova do Zeus, 14/12): com saúde, a autorização aparece e empurra o "Salvar o motivo" para baixo das barras
  // fixas do celular (aviso, preço, abas); o toque caía na barra — sem mensagem, nada salvo. Quando o painel muda, o
  // botão sobe para a zona livre acima da barra fixa (e das abas, sem barra).
  const botao = useRef<HTMLDivElement>(null);
  const naoSalva = escolhaNaoSalva(escolhas, motivos);
  useEffect(() => {
    const el = botao.current;
    if (!el || !naoSalva) return;
    const r = el.getBoundingClientRect();
    const barra = document.querySelector('[data-testid="barra-fixa-imovel"]')?.getBoundingClientRect().top ?? null;
    const subir = deslocamentoAcimaDaBarra({ topo: r.top, fundo: r.bottom }, window.innerHeight, barra);
    if (subir > 0) window.scrollBy({ top: subir, behavior: "instant" as ScrollBehavior });
  }, [escolhas, naoSalva, consentimento, erro]);

  const rotulo = rotuloDosMotivos(motivos);
  const titulo = rotulo ? `Motivo da estadia: ${rotulo}` : "Qual é o motivo da estadia?";
  const resumo = logado
    ? "Tocar para trocar. A troca muda o bloco e vale no perfil."
    : aparelho
      ? "Tocar para trocar. A troca muda o bloco e fica neste aparelho."
      : "Tocar para trocar. Este navegador não deixa guardar a escolha: a troca vale só nesta visita.";
  const temSaude = escolhas.includes("tratamento_medico");

  const escolher = (n: number, valor: string) => {
    setGuardado(false);
    setErro(null);
    setEscolhas((atual) => {
      const nova = [...atual];
      nova[n] = valor;
      // Sem o motivo principal, os outros não contam.
      if (n === 0 && !valor) return nova.map(() => "");
      return nova;
    });
  };

  const guardar = async () => {
    setGuardando(true);
    setErro(null);
    const lista = escolhas.filter(Boolean);
    const r = await onGuardar(lista, temSaude && consentimento).catch(() => ({ ok: false, erro: "Não foi possível salvar agora. Tente de novo." }));
    setGuardando(false);
    if (!r.ok) setErro(r.erro ?? "Não foi possível salvar agora. Tente de novo.");
    else {
      setSoNestaVisita("soNestaVisita" in r && r.soNestaVisita === true);
      setGuardado(true);
    }
  };

  return (
    <div className="mt-3 rounded-xl bg-sage-100 px-3" data-testid="motivo-do-perto">
      <AbreFecha titulo={titulo} resumo={resumo} testidBotao="motivo-do-perto-botao">
        <div className="grid gap-3 pb-1">
          {ROTULOS.map((r, n) => (
            <label key={r} htmlFor={`${base}-${n}`} className="block text-sm font-medium text-ink">
              {r}
              <select
                id={`${base}-${n}`}
                data-testid={`motivo-escolha-${n + 1}`}
                value={escolhas[n]}
                disabled={n > 0 && !escolhas[0]}
                onChange={(e) => escolher(n, e.target.value)}
                className={CAMPO}
              >
                <option value="">{n === 0 ? PREFIRO_NAO_DIZER : "Nenhum"}</option>
                {OPCOES_MOTIVO.map((o) => (
                  <option key={o.valor} value={o.valor} disabled={escolhas.some((e, k) => k !== n && e === o.valor)}>
                    {o.rotulo}
                  </option>
                ))}
              </select>
            </label>
          ))}
          {temSaude && (
            <label className="flex items-start gap-3 text-sm text-ink">
              <input
                type="checkbox"
                data-testid="motivo-consentimento-saude"
                checked={consentimento}
                onChange={(e) => {
                  setGuardado(false);
                  setConsentimento(e.target.checked);
                }}
                className="mt-1 h-5 w-5 shrink-0 accent-forest"
              />
              <span>{TEXTO_CONSENTIMENTO_SAUDE}</span>
            </label>
          )}
          <p className="text-xs text-muted">O proprietário só vê o motivo se você o enviar num pedido, e só nesse pedido.</p>
          {erro && (
            <p role="alert" className="text-sm text-red-700" data-testid="motivo-erro">
              {erro}
            </p>
          )}
          {guardado && !erro && (
            <p role="status" className="text-sm text-forest" data-testid="motivo-guardado">
              {soNestaVisita ? "O bloco já está na ordem nova, só nesta visita: este navegador não deixa guardar a escolha." : "Motivo salvo. O bloco já está na ordem nova."}
            </p>
          )}
          {naoSalva && !erro && (
            <p role="status" className="text-sm text-muted" data-testid="motivo-nao-salvo">
              Escolha ainda não salva.
            </p>
          )}
          <div ref={botao}>
            <Button type="button" variant="secondary" size="sm" onClick={guardar} disabled={guardando} data-testid="motivo-guardar">
              {guardando ? "Salvando…" : "Salvar o motivo"}
            </Button>
          </div>
        </div>
      </AbreFecha>
    </div>
  );
}
