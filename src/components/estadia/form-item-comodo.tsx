"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { enviarFotoConferencia, registrarItemConferencia } from "@/lib/data/conferencia-actions";
import { DESCRICAO_MAX, type TipoConferencia } from "@/lib/conferencia";
import { ESTADOS_ITEM, type EstadoItem } from "@/lib/estadia/roteiro-conferencia";
import { semQuedaDeRede } from "@/lib/erro-de-rede";

const SELETOR_ARQUIVO =
  "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-sage-200 bg-white px-4 text-sm font-medium text-ink hover:bg-sage-100 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-forest";

/**
 * Check-in, tela 3: registra um item no cômodo (o nome do cômodo vem do roteiro, fixo). O estado é um dos seis achados;
 * a foto é opcional, como no formulário de sempre. Grava pela mesma ação do servidor (as travas de sempre valem).
 */
export function FormItemComodo({ contratoId, tipo, comodo }: { contratoId: string; tipo: TipoConferencia; comodo: string }) {
  const router = useRouter();
  const [descricao, setDescricao] = useState("");
  const [estado, setEstado] = useState<EstadoItem | null>(null);
  const [foto, setFoto] = useState<File | null>(null);
  const [chaveFoto, setChaveFoto] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);

  async function registrar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setSalvo(false);
    if (!estado) return setErro("Escolha o estado do item.");
    setOcupado(true);
    try {
      let fotoPath: string | null = null;
      if (foto) {
        const fd = new FormData();
        fd.set("contratoId", contratoId);
        fd.set("arquivo", foto);
        const up = await semQuedaDeRede(enviarFotoConferencia(fd));
        if (!up.ok) return setErro(("error" in up && up.error) || "Não foi possível enviar a foto.");
        fotoPath = ("path" in up && up.path) || null;
      }
      const r = await semQuedaDeRede(registrarItemConferencia({ contratoId, tipo, comodo, descricao, fotoPath, estado }));
      if (!r.ok) return setErro(("error" in r && r.error) || "Não foi possível salvar o item.");
      setDescricao("");
      setEstado(null);
      setFoto(null);
      setChaveFoto((k) => k + 1);
      setSalvo(true);
      router.refresh();
    } finally {
      setOcupado(false);
    }
  }

  return (
    <form onSubmit={registrar} className="grid gap-3" data-testid="comodo-form">
      <label className="grid gap-1 text-sm font-semibold text-ink">
        O que você vê
        <textarea
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          maxLength={DESCRICAO_MAX}
          rows={2}
          placeholder="Ex.: sofá de 3 lugares, tecido sem manchas"
          className="rounded-lg border border-line p-3 text-sm font-normal"
          data-testid="comodo-descricao"
        />
      </label>
      <fieldset>
        <legend className="text-sm font-semibold text-ink">Estado</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {ESTADOS_ITEM.map((e) => (
            <Chip key={e.valor} ativo={estado === e.valor} onClick={() => setEstado(e.valor)} className="h-11 px-3" data-testid={`comodo-estado-${e.valor}`}>
              {e.rotulo}
            </Chip>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <label className={SELETOR_ARQUIVO}>
          <Camera className="h-4 w-4" aria-hidden /> {foto ? "Trocar foto" : "Escolher foto"}
          <input type="file" key={chaveFoto} accept="image/jpeg,image/png,image/webp" onChange={(e) => setFoto(e.target.files?.[0] ?? null)} aria-label="Foto do item" className="sr-only" data-testid="comodo-foto" />
        </label>
        <p className="min-w-0 break-all text-xs text-muted">{foto ? `Foto escolhida: ${foto.name}` : "Nenhuma foto escolhida (opcional)"}</p>
      </div>
      {erro && (
        <p className="text-sm text-red-700" role="alert">
          {erro}
        </p>
      )}
      {salvo && (
        <p className="text-sm text-forest" role="status">
          Item guardado.
        </p>
      )}
      <Button type="submit" variant="secondary" size="md" disabled={ocupado} data-testid="comodo-registrar">
        {ocupado ? "Guardando…" : "Registrar item"}
      </Button>
    </form>
  );
}
