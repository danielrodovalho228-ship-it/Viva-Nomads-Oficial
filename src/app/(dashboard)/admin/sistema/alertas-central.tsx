"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { fecharAlertaCentral } from "@/lib/data/alertas-central-actions";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import { MOTIVO_MAX } from "@/lib/central/registo-acoes";
import { TEXTO_ALERTAS_NOTA, validarResolucao } from "@/lib/central/alertas-central";

export interface AlertaParaTela {
  id: number;
  titulo: string;
  detalhe: string | null;
  abertoHa: string;
}

/**
 * Central, fatia 4a (mockup, tela 8): os alertas abertos. Fechar pede a resolução escrita; sem ela, a tela não manda e o
 * servidor e o banco (0403) recusam de novo. Quem não fecha (o observador da QA) vê a lista sem o formulário.
 */
export function AlertasCentral({ alertas, podeFechar }: { alertas: AlertaParaTela[]; podeFechar: boolean }) {
  const [feito, setFeito] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      {feito && (
        <p role="status" data-testid="alerta-feito" className="text-sm text-ink">
          {feito}
        </p>
      )}
      {alertas.length === 0 ? (
        <p data-testid="saude-sem-alertas" className="rounded-lg border border-line bg-white p-3 text-sm text-forest">
          Nenhum alerta aberto.
        </p>
      ) : (
        <ul className="space-y-3">
          {alertas.map((a) => (
            <li key={a.id} data-testid="alerta-aberto" data-alerta-id={a.id} className="rounded-lg border border-line bg-white p-3">
              <b data-testid="alerta-titulo" className="block text-[15px] font-semibold text-ink">{a.titulo}</b>
              <span className="block text-xs text-muted">Aberto {a.abertoHa}</span>
              {a.detalhe ? <p className="mt-1 text-sm text-ink">{a.detalhe}</p> : null}
              {podeFechar ? <FecharAlerta alerta={a} aoFechar={() => setFeito(`Fechado: ${a.titulo}. A resolução ficou no registo de acções.`)} /> : null}
            </li>
          ))}
        </ul>
      )}
      <p data-testid="saude-alertas-nota" className="text-[13px] leading-relaxed text-muted">
        {TEXTO_ALERTAS_NOTA}
      </p>
    </div>
  );
}

function FecharAlerta({ alerta, aoFechar }: { alerta: AlertaParaTela; aoFechar: () => void }) {
  const [pendente, iniciar] = useTransition();
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const router = useRouter();
  const fechar = () => {
    const v = validarResolucao(texto);
    if (!v.ok) return setErro(v.erro);
    iniciar(async () => {
      const r = await semQuedaDeRede(fecharAlertaCentral(alerta.id, v.resolucao));
      if (!r.ok) return setErro(r.erro);
      setErro(null);
      aoFechar();
      router.refresh();
    });
  };
  return (
    <div className="mt-2 space-y-2">
      <label htmlFor={`resolucao-alerta-${alerta.id}`} className="block text-xs font-semibold text-ink">
        A resolução (fica no registo de acções)
      </label>
      <textarea
        id={`resolucao-alerta-${alerta.id}`}
        data-testid="alerta-resolucao"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        maxLength={MOTIVO_MAX}
        rows={2}
        className="w-full rounded-lg border border-line bg-white px-3 py-2 text-base text-ink"
      />
      <Button size="sm" variant="secondary" disabled={pendente} onClick={fechar} data-testid="alerta-fechar">
        Fechar com a resolução
      </Button>
      {erro && (
        <p role="alert" data-testid="alerta-erro" className="text-xs text-red-700">
          {erro}
        </p>
      )}
    </div>
  );
}
