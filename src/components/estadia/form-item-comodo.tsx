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
export function FormItemComodo({
  contratoId,
  tipo,
  comodo,
  fotosEntrada = [],
  podeReparo = false,
}: {
  contratoId: string;
  tipo: TipoConferencia;
  comodo: string;
  /** Tela 4: na saída, as fotos deste cômodo na entrada, ao lado da foto de saída durante a captura. */
  fotosEntrada?: { url: string; descricao: string }[];
  /** Prompt 38: só o dono, só na saída (o servidor confere de novo). */
  podeReparo?: boolean;
}) {
  const router = useRouter();
  const [descricao, setDescricao] = useState("");
  const [estado, setEstado] = useState<EstadoItem | null>(null);
  const [foto, setFoto] = useState<File | null>(null);
  const [chaveFoto, setChaveFoto] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);
  const [reparo, setReparo] = useState(false);
  const [previa, setPrevia] = useState<string | null>(null);
  const saida = tipo === "saida";

  // A foto escolhida e a prévia dela, para ficar ao lado da foto de entrada (o endereço local anterior é solto).
  function trocarFoto(f: File | null) {
    setFoto(f);
    setPrevia((antiga) => {
      if (antiga) URL.revokeObjectURL(antiga);
      return f && saida ? URL.createObjectURL(f) : null;
    });
  }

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
      const r = await semQuedaDeRede(registrarItemConferencia({ contratoId, tipo, comodo, descricao, fotoPath, estado, precisaReparo: podeReparo && reparo }));
      if (!r.ok) return setErro(("error" in r && r.error) || "Não foi possível salvar o item.");
      setDescricao("");
      setEstado(null);
      setReparo(false);
      trocarFoto(null);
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
      {saida && (
        <div className="grid grid-cols-2 gap-3" data-testid="comodo-lado-a-lado">
          <figure className="min-w-0">
            <figcaption className="text-xs font-semibold text-muted">Na entrada</figcaption>
            {fotosEntrada.length > 0 ? (
              <div className="mt-1 grid gap-2" data-testid="comodo-foto-entrada">
                {fotosEntrada.map((f) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={f.url} src={f.url} alt={`Na entrada: ${f.descricao}`} draggable={false} className="aspect-[4/3] w-full select-none rounded-lg object-cover" />
                ))}
              </div>
            ) : (
              <p className="mt-1 rounded-lg border border-dashed border-line p-3 text-xs text-muted">Sem foto deste cômodo na entrada.</p>
            )}
          </figure>
          <figure className="min-w-0">
            <figcaption className="text-xs font-semibold text-muted">Agora, na saída</figcaption>
            {previa ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previa} alt="A foto de saída escolhida" className="mt-1 aspect-[4/3] w-full rounded-lg object-cover" data-testid="comodo-foto-saida" />
            ) : (
              <p className="mt-1 rounded-lg border border-dashed border-line p-3 text-xs text-muted">Escolha a foto de saída do mesmo ângulo.</p>
            )}
          </figure>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <label className={SELETOR_ARQUIVO}>
          <Camera className="h-4 w-4" aria-hidden /> {foto ? "Trocar foto" : "Escolher foto"}
          <input type="file" key={chaveFoto} accept="image/jpeg,image/png,image/webp" onChange={(e) => trocarFoto(e.target.files?.[0] ?? null)} aria-label="Foto do item" className="sr-only" data-testid="comodo-foto" />
        </label>
        <p className="min-w-0 break-all text-xs text-muted">{foto ? `Foto escolhida: ${foto.name}` : "Nenhuma foto escolhida (opcional)"}</p>
      </div>
      {podeReparo && (
        <label className="flex min-h-11 items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={reparo} onChange={(e) => setReparo(e.target.checked)} className="h-5 w-5" data-testid="comodo-reparo" />
          Precisa de reparo
        </label>
      )}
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
