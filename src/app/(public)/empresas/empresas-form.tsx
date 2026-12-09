"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import { Button } from "@/components/ui/button";
import { TEXTO_PRAZO_EMPRESAS } from "@/config/prazos-canais";

/** Formulário de contato corporativo (B2B) → e-mail ao admin. */
export function EmpresasForm() {
  const [nome, setNome] = useState("");
  const [empresa, setEmpresa] = useState("");
  const [email, setEmail] = useState("");
  const [volumeAno, setVolumeAno] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErro(null);
    try {
      const res = await fetch("/api/empresas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, empresa, email, volumeAno, mensagem }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setErro(data.error ?? "Não foi possível enviar agora. Tente novamente.");
        return;
      }
      setOk(true);
    } catch {
      setErro("Não foi possível enviar agora. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  if (ok) {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-sage-200 bg-sage-100 p-6">
        {/* E1374 fornada 2: o desenho da família (o envelope com o visto), no lugar do visto de linha. */}
        <IlustracaoViva nome="confirmado" className="h-15 w-20 shrink-0" />
        <div>
          <p className="font-title font-semibold text-ink">Recebemos seu contato.</p>
          {/* E876: depois de enviar, o prazo do canal empresas (fonte única, o mesmo do bloco e da FAQ). */}
          <p className="mt-1 text-sm text-muted" data-testid="empresas-form-prazo">
            {TEXTO_PRAZO_EMPRESAS} Obrigado pelo interesse.
          </p>
        </div>
      </div>
    );
  }

  const inputCls =
    "w-full rounded-xl border border-sage-200 px-4 py-3 text-sm outline-none focus:border-sage";

  return (
    <form onSubmit={enviar} className="grid gap-4 rounded-xl border border-sage-200 bg-white p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-ink">Nome</span>
          <input required name="nome" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} className={inputCls} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-ink">Empresa</span>
          <input required name="empresa" autoComplete="organization" value={empresa} onChange={(e) => setEmpresa(e.target.value)} className={inputCls} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-ink">E-mail corporativo</span>
          <input required type="email" name="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-ink">Estadias por ano (estimativa)</span>
          <input name="estadiasPorAno" autoComplete="off" inputMode="numeric" value={volumeAno} onChange={(e) => setVolumeAno(e.target.value)} placeholder="ex.: 20" className={inputCls} />
        </label>
      </div>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-ink">Mensagem (opcional)</span>
        <textarea
          name="mensagem"
          autoComplete="off"
          rows={3}
          value={mensagem}
          onChange={(e) => setMensagem(e.target.value)}
          placeholder="Conte um pouco da sua necessidade de mobilidade corporativa."
          className={inputCls}
        />
      </label>
      {erro && <p className="text-sm text-red-600">{erro}</p>}
      <div>
        <Button type="submit" variant="gold" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" /> : null}
          {loading ? "Enviando…" : "Fale com a gente"}
        </Button>
      </div>
    </form>
  );
}
