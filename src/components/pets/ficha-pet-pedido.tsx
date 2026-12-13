"use client";

import { useState } from "react";
import { PawPrint, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fichaPetsDoPedido, type FichaPetDoPedido } from "@/lib/data/pets-pedido";
import { rotuloFichaPetsPedido, TEXTO_FICHA_PEDIDO_INDISPONIVEL } from "@/lib/pedidos/pets-do-pedido";
import { TEXTO_VALIDADE_PARA_O_DONO } from "@/lib/anuncio/ficha-pet-vacina";

/**
 * Minha conta F4c (E1464) — no cartão do pedido, para o DONO: "Ver a ficha do pet" abre a ficha dos pets que o morador
 * escolheu (a linha com o peso, o estado da vacina, as fotos e a carteira). Os dados vêm só de fichaPetsDoPedido
 * (pedido do mural do dono, links de 10 minutos); sem acesso ou sem ficha, diz que não está disponível.
 */
export function FichaPetPedido({ pedidoId, quantidade }: { pedidoId: string; quantidade: number }) {
  const [aberta, setAberta] = useState(false);
  const [pets, setPets] = useState<FichaPetDoPedido[] | null>(null);
  const [carregando, setCarregando] = useState(false);
  const rotulo = rotuloFichaPetsPedido(quantidade);
  if (!rotulo) return null;

  async function abrir() {
    setAberta(true);
    setCarregando(true);
    // Links de 10 minutos: busca de novo a cada abertura.
    const r = await fichaPetsDoPedido(pedidoId).catch(() => ({ pets: [] }));
    setPets(r.pets);
    setCarregando(false);
  }

  return (
    <div className="mt-3" data-testid="ficha-pet-pedido">
      <Button type="button" size="sm" variant="secondary" onClick={aberta ? () => setAberta(false) : abrir} aria-expanded={aberta} data-testid="ver-ficha-pet-pedido">
        <PawPrint className="h-4 w-4" aria-hidden /> {aberta ? "Fechar a ficha do pet" : rotulo}
      </Button>
      {aberta && (
        <div className="mt-3 rounded-xl border border-sage-200 bg-white p-3 text-sm" data-testid="ficha-pet-pedido-painel">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="font-semibold text-ink">Ficha do pet</p>
            <button type="button" onClick={() => setAberta(false)} aria-label="Fechar a ficha do pet" className="rounded-lg p-1 text-muted hover:bg-sage-100">
              <X className="h-4 w-4" />
            </button>
          </div>
          {carregando ? (
            <p className="text-muted">Carregando…</p>
          ) : !pets || pets.length === 0 ? (
            <p className="text-muted" data-testid="ficha-pet-pedido-indisponivel">{TEXTO_FICHA_PEDIDO_INDISPONIVEL}</p>
          ) : (
            <ul className="space-y-4">
              {pets.map((p) => (
                <li key={p.nome} data-testid="ficha-pet-pedido-item">
                  <p className="font-medium text-ink">{p.nome}</p>
                  <p className="text-[13px] text-muted">{p.linha}</p>
                  <p className="mt-1 text-[13px]" data-testid="ficha-pet-pedido-vacinacao" data-estado={p.vacinacao.chave}>
                    <span className={p.vacinacao.ok ? "font-medium text-forest" : "font-medium text-ink"}>{p.vacinacao.rotulo}</span>
                    <span className="text-muted"> · {p.vacinacao.detalhe}</span>
                  </p>
                  {(p.vacinacao.chave === "valida" || p.vacinacao.chave === "a_vencer" || p.vacinacao.chave === "vencida") && (
                    <p className="text-xs text-muted">{TEXTO_VALIDADE_PARA_O_DONO}</p>
                  )}
                  <dl className="mt-2 grid grid-cols-1 gap-1 text-[13px]">
                    <div>
                      <dt className="inline text-muted">Raça: </dt>
                      <dd className="inline text-ink">{p.raca || "não informada"}</dd>
                    </div>
                    <div>
                      <dt className="inline text-muted">Comportamento e observações: </dt>
                      <dd className="inline break-words text-ink">{p.observacoes || "nenhuma"}</dd>
                    </div>
                  </dl>
                  {p.fotos.length > 0 && (
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {p.fotos.map((u, i) => (
                        <a key={u} href={u} target="_blank" rel="noopener noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={u} alt={`Foto ${i + 1} de ${p.nome}`} className="aspect-square w-full rounded-lg object-cover" />
                        </a>
                      ))}
                    </div>
                  )}
                  <p className="mt-2 text-[13px]">
                    {p.carteira ? (
                      <a href={p.carteira} target="_blank" rel="noopener noreferrer" className="font-medium text-forest underline" data-testid="ficha-pet-pedido-carteira">
                        Abrir carteira de vacina
                      </a>
                    ) : (
                      <span className="text-muted">Carteira de vacina não enviada.</span>
                    )}
                  </p>
                </li>
              ))}
              <li className="text-xs text-muted">Os links das fotos valem por 10 minutos. Para ver de novo, abra a ficha outra vez.</li>
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
