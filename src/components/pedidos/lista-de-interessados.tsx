"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import { entrarNaListaDeInteressados } from "@/lib/data/interessados-actions";
import {
  textoAvisoDaCidade,
  TEXTO_LISTA_PARA_ISTO,
  TEXTO_LISTA_PRAZO,
  TEXTO_LISTA_TITULO,
} from "@/lib/pedidos/interessados";

/**
 * E1418 F3 (tela 8): entrar na lista de interessados da cidade sem anúncios. O e-mail é só para o aviso da primeira
 * casa. Entre homónimas o estado é escolhido pela pessoa (nada vem marcado); com uma UF só, ela vai junto.
 */
export function ListaDeInteressados({
  cidade,
  ufs,
}: {
  cidade: string;
  ufs: string[];
}) {
  const [email, setEmail] = useState("");
  const [uf, setUf] = useState(ufs.length === 1 ? ufs[0] : "");
  const [estado, setEstado] = useState<{
    tipo: "ok" | "erro";
    texto: string;
  } | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    const r = await semQuedaDeRede(
      entrarNaListaDeInteressados({ email, cidade, uf }),
    );
    setEnviando(false);
    setEstado(
      r.ok
        ? { tipo: "ok", texto: r.mensagem }
        : { tipo: "erro", texto: r.error },
    );
  }

  if (estado?.tipo === "ok") {
    return (
      <div
        className="mt-6 max-w-xl rounded-xl border border-sage-200 bg-sage-100 p-4 text-sm text-forest"
        role="status"
        data-testid="interessados-dentro"
      >
        {estado.texto}
      </div>
    );
  }

  return (
    <form
      onSubmit={enviar}
      className="mt-6 max-w-xl rounded-xl border border-line bg-white p-4"
      data-testid="interessados-form"
    >
      <h2 className="font-title text-lg font-semibold text-ink">
        {TEXTO_LISTA_TITULO}
      </h2>
      <p className="mt-1 text-sm text-muted">{textoAvisoDaCidade(cidade)}</p>
      <p className="mt-1 text-sm text-muted">{TEXTO_LISTA_PARA_ISTO}</p>
      {/* §38 (18/12): o prazo de 12 meses, dito a quem entra. PROPOSTA DE TEXTO para o Daniel. */}
      <p className="mt-1 text-sm text-muted">{TEXTO_LISTA_PRAZO}</p>
      {ufs.length > 1 && (
        <label className="mt-3 block text-sm">
          <span className="font-medium text-ink">Estado</span>
          <select
            value={uf}
            onChange={(e) => setUf(e.target.value)}
            required
            className="mt-1 h-11 w-full rounded-lg border border-line bg-white px-3 text-sm outline-none focus:border-sage"
            data-testid="interessados-uf"
          >
            <option value="">Escolha o estado</option>
            {ufs.map((u) => (
              <option key={u} value={u}>
                {cidade} · {u}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="mt-3 block text-sm">
        <span className="font-medium text-ink">O seu e-mail</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value.slice(0, 254))}
          required
          autoComplete="email"
          className="mt-1 h-11 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-sage"
          data-testid="interessados-email"
        />
      </label>
      {estado?.tipo === "erro" && (
        <p
          className="mt-2 text-sm text-red-700"
          role="alert"
          data-testid="interessados-erro"
        >
          {estado.texto}
        </p>
      )}
      <Button
        type="submit"
        className="mt-3"
        disabled={enviando}
        data-testid="interessados-entrar"
      >
        {enviando ? "Guardando…" : "Entrar na lista"}
      </Button>
    </form>
  );
}
