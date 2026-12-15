"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { CampoCidade } from "@/components/busca/campo-cidade";
import { localDaBusca } from "@/lib/busca/cidades-da-busca";
import { BuscaPropria } from "@/lib/busca-propria";

/**
 * Busca principal da home (ordem bab1b2aa): UM campo só — "Para onde você vai?".
 * Período, pessoas e orçamento ficam na folha "Buscar" da /buscar.
 * E1397 (à FF): digita, aparece a cidade ("Uberlândia, MG"), toca e a /buscar abre com a cidade aplicada.
 */
export function BuscaPrincipal() {
  const router = useRouter();
  const [local, setLocal] = useState("");

  const ir = (texto: string) => {
    const q = localDaBusca(texto);
    router.push(q ? `/buscar?${new URLSearchParams({ local: q }).toString()}` : "/buscar");
  };
  function buscar(e: React.FormEvent) {
    e.preventDefault();
    ir(local);
  }

  return (
    <form onSubmit={buscar} role="search" data-testid="busca-principal" className="w-full text-left">
      {/* E1489: a página tem busca própria — a faixa do topo fica sem a sua. */}
      <BuscaPropria />
      <label htmlFor="busca-principal-local" className="mb-2 block px-4 font-title text-base font-semibold text-white sm:text-lg">
        Para onde você vai?
      </label>
      {/* Barra de busca em pill com ícone (Prompt 40): campo + botão redondo de buscar. */}
      <div className="flex items-center gap-2 rounded-full border border-line bg-white py-2 pl-4 pr-2 has-[input:focus-visible]:outline has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-blue-500" data-testid="barra-busca-home">
        <Search className="h-5 w-5 shrink-0 text-ink" aria-hidden />
        <div className="min-w-0 flex-1">
          <CampoCidade
            id="busca-principal-local"
            value={local}
            onChange={setLocal}
            onEscolher={ir}
            placeholder="Digite a cidade"
            semIcone
            className="h-12"
            // Varredura pública 02/11: o campo ocupa a altura inteira da barra (48 px), não só a linha do texto (24 px).
            inputClassName="foco-na-barra h-12 w-full"
          />
        </div>
        <button
          type="submit"
          aria-label="Buscar imóveis"
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-forest text-white transition-colors hover:bg-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2"
        >
          <Search className="h-5 w-5" aria-hidden />
        </button>
      </div>
    </form>
  );
}
