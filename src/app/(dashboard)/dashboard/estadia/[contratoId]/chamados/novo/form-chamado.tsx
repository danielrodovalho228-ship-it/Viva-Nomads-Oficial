"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Panel } from "@/components/dashboard/primitives";
import { Button, ButtonLink } from "@/components/ui/button";
import { abrirChamadoDaEstadia } from "@/lib/data/chamados-estadia-actions";
import {
  AVISO_EMERGENCIA_CHAMADO,
  CATEGORIAS_CHAMADO,
  DESCRICAO_MAX,
  FOTOS_POR_CHAMADO,
  HREF_CHAMADOS,
  MSG_CONTATO_NO_CHAMADO,
  QUEM_PAGA_CHAMADO,
  URGENCIAS_CHAMADO,
  numeroDoChamado,
  prazoDaUrgencia,
  validarChamado,
  type UrgenciaChamado,
} from "@/lib/chamados-estadia/regras";
import { cn } from "@/lib/utils";

type Campo = "categoria" | "urgencia" | "descricao" | "fotos";
const opcao =
  "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-sage-200 px-4 py-3 text-sm text-ink has-[:checked]:border-forest has-[:checked]:bg-forest/5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-forest";

/**
 * E1470 F1: o formulário do chamado. Primeiro o aviso de emergência (emergência não é chamado), depois categoria,
 * urgência (com o prazo da primeira resposta dito na tela), descrição e até 4 fotos; quem paga fica dito antes do envio.
 * As fotos sobem depois da abertura, pela rota do servidor, já com o id da ordem.
 */
export function FormChamado({ contratoId }: { contratoId: string }) {
  const [categoria, setCategoria] = useState("");
  const [urgencia, setUrgencia] = useState<UrgenciaChamado | "">("");
  const [descricao, setDescricao] = useState("");
  // Cada foto leva a sua prévia (URL local), criada ao juntar e solta ao tirar ou ao sair da tela.
  const [fotos, setFotos] = useState<{ file: File; url: string }[]>([]);
  const vivas = useRef<string[]>([]);
  const [erro, setErro] = useState<{ campo?: Campo; texto: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [pronto, setPronto] = useState<{ numero: string | null; aviso: string; fotosFalharam: number } | null>(null);
  const entrada = useRef<HTMLInputElement>(null);

  useEffect(() => () => vivas.current.forEach((u) => URL.revokeObjectURL(u)), []);

  function juntarFotos(lista: FileList | null) {
    if (!lista) return;
    const vagas = FOTOS_POR_CHAMADO - fotos.length;
    const escolhidas = Array.from(lista);
    if (escolhidas.length > vagas) setErro({ campo: "fotos", texto: `Até ${FOTOS_POR_CHAMADO} fotos por chamado.` });
    else setErro(null);
    const novas = escolhidas.slice(0, Math.max(0, vagas)).map((file) => ({ file, url: URL.createObjectURL(file) }));
    vivas.current.push(...novas.map((n) => n.url));
    setFotos([...fotos, ...novas]);
    if (entrada.current) entrada.current.value = "";
  }

  function tirarFoto(i: number) {
    URL.revokeObjectURL(fotos[i].url);
    setFotos(fotos.filter((_, j) => j !== i));
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const v = validarChamado({ categoria, urgencia, descricao, fotos: fotos.length });
    if (!v.ok) return setErro({ campo: v.campo, texto: v.erro });
    setErro(null);
    setEnviando(true);
    const r = await abrirChamadoDaEstadia({ contratoId, categoria, urgencia, descricao, fotos: fotos.length }).catch(() => ({
      ok: false as const,
      error: "Sem conexão. Tente de novo.",
    }));
    if (!r.ok) {
      setEnviando(false);
      return setErro({ campo: "campo" in r ? r.campo : undefined, texto: r.error });
    }
    let falharam = 0;
    if (r.ordemId) {
      for (const f of fotos) {
        const fd = new FormData();
        fd.set("ordemId", r.ordemId);
        fd.set("file", f.file);
        const ok = await fetch("/api/chamados/foto", { method: "POST", body: fd }).then((x) => x.ok).catch(() => false);
        if (!ok) falharam += 1;
      }
    } else falharam = fotos.length;
    setEnviando(false);
    setPronto({ numero: r.numero, aviso: r.aviso, fotosFalharam: falharam });
  }

  if (pronto) {
    return (
      <Panel data-testid="chamado-aberto" role="status">
        <p className="font-title text-lg font-semibold text-ink">Chamado aberto</p>
        {numeroDoChamado(pronto.numero) && (
          <p className="mt-1 text-sm font-semibold text-muted" data-testid="chamado-numero">
            {numeroDoChamado(pronto.numero)}
          </p>
        )}
        <p className="mt-2 text-sm text-ink">{pronto.aviso}</p>
        {pronto.fotosFalharam > 0 && (
          <p className="mt-2 text-sm text-amber-900" data-testid="chamado-fotos-falharam">
            {pronto.fotosFalharam === 1 ? "Uma foto não subiu." : `${pronto.fotosFalharam} fotos não subiram.`} O chamado está aberto; mande a foto pela conversa do chamado.
          </p>
        )}
        <ButtonLink href={HREF_CHAMADOS(contratoId)} variant="secondary" size="sm" className="mt-3" data-testid="chamado-ver-meus">
          Ver meus chamados
        </ButtonLink>
      </Panel>
    );
  }

  const erroDe = (c: Campo) =>
    erro?.campo === c ? (
      <p role="alert" className="mt-2 text-sm text-red-600" data-testid={`chamado-erro-${c}`}>
        {erro.texto}
      </p>
    ) : null;

  return (
    <form onSubmit={enviar} className="space-y-4" data-testid="form-chamado" noValidate>
      <div role="note" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900" data-testid="chamado-aviso-emergencia">
        {AVISO_EMERGENCIA_CHAMADO}{" "}
        <Link href="/ajuda" className="font-semibold underline">
          Central de ajuda
        </Link>
      </div>

      <Panel>
        <fieldset data-testid="chamado-categorias">
          <legend className="mb-2 text-sm font-semibold text-ink">O que é o problema?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {CATEGORIAS_CHAMADO.map((c) => (
              <label key={c.id} className={opcao} data-testid={`chamado-categoria-${c.id}`}>
                <input type="radio" name="categoria" value={c.id} checked={categoria === c.id} onChange={() => setCategoria(c.id)} className="h-4 w-4 accent-forest" />
                {c.rotulo}
              </label>
            ))}
          </div>
          {erroDe("categoria")}
        </fieldset>
      </Panel>

      <Panel>
        <fieldset data-testid="chamado-urgencias">
          <legend className="mb-2 text-sm font-semibold text-ink">É urgente?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {URGENCIAS_CHAMADO.map((u) => (
              <label key={u.id} className={cn(opcao, "items-start")} data-testid={`chamado-urgencia-${u.id}`}>
                <input type="radio" name="urgencia" value={u.id} checked={urgencia === u.id} onChange={() => setUrgencia(u.id)} className="mt-1 h-4 w-4 accent-forest" />
                <span>
                  <span className="block font-semibold">{u.rotulo}</span>
                  <span className="block text-xs text-muted">{prazoDaUrgencia(u.id)}</span>
                </span>
              </label>
            ))}
          </div>
          {erroDe("urgencia")}
        </fieldset>
      </Panel>

      <Panel>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-ink">Conte o que está acontecendo</span>
          <textarea
            rows={4}
            maxLength={DESCRICAO_MAX}
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            data-testid="chamado-descricao"
            aria-invalid={erro?.campo === "descricao"}
            className="w-full rounded-xl border border-sage-200 px-4 py-3 text-sm outline-none focus:border-sage"
          />
        </label>
        <p className="mt-1 text-xs text-muted">{MSG_CONTATO_NO_CHAMADO}</p>
        {erroDe("descricao")}

        <div className="mt-4" data-testid="chamado-fotos">
          <span className="mb-1 block text-sm font-semibold text-ink">Fotos (opcional, até {FOTOS_POR_CHAMADO})</span>
          {fotos.length > 0 && (
            <ul className="mb-2 flex flex-wrap gap-2" data-testid="chamado-previas">
              {fotos.map((f, i) => (
                <li key={f.url} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={f.url} alt={`Foto ${i + 1}`} className="h-20 w-20 rounded-lg bg-surface-2 object-cover" />
                  <Button type="button" size="sm" variant="tertiary" onClick={() => tirarFoto(i)} aria-label={`Tirar a foto ${i + 1}`}>
                    Tirar
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {fotos.length < FOTOS_POR_CHAMADO && (
            <input
              ref={entrada}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => juntarFotos(e.target.files)}
              data-testid="chamado-fotos-entrada"
              className="block text-sm text-ink"
            />
          )}
          {erroDe("fotos")}
        </div>
      </Panel>

      <Panel title="Quem paga" data-testid="chamado-quem-paga">
        <ul className="list-disc space-y-1 pl-5 text-sm text-ink">
          {QUEM_PAGA_CHAMADO.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </Panel>

      {erro && !erro.campo && (
        <p role="alert" className="text-sm text-red-600" data-testid="chamado-erro">
          {erro.texto}
        </p>
      )}
      <Button type="submit" disabled={enviando} data-testid="chamado-enviar">
        {enviando ? "Abrindo…" : "Abrir chamado"}
      </Button>
    </form>
  );
}
