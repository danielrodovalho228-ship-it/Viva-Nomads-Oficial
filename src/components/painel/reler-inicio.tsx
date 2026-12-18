"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { CHAVE_RELEITURA_INICIO, ESPERA_RELEITURA_INICIO_MS, TEXTO_RELENDO_INICIO, decisaoDaReleitura } from "@/lib/painel/sem-leitura";

/**
 * O que esta carga faz: reler (linha calma) ou avisar (faixa). E1425 (Dúvida 3 do #4755): a aba que não grava a marca
 * da releitura vai direto ao aviso — sem a marca, cada carga voltaria a reler, de 1,5 em 1,5 s, sem nunca avisar.
 */
function decisaoDestaCarga(): "relendo" | "aviso" {
  return decisaoDaReleitura(() => window.sessionStorage, Date.now());
}

const semAssinatura = () => () => {};

/**
 * E1093: o Início com leitura falhada relê-se sozinho uma vez (router.refresh: uma carga nova do servidor, sem perder a
 * rolagem nem o estado da casca). A regra (uma vez a cada 10 s por aba) mora em deveRelerOInicio.
 * E1425: enquanto essa releitura vai a caminho, a linha é a calma ("A atualizar…"), não a faixa de erro — na ronda de
 * prova, a faixa piscava 1,5 s e o painel chegava completo. Se a releitura já foi pedida e a falha continua, a faixa de
 * erro aparece e fica. Quem monta passa uma `key` por carga, para cada carga decidir de novo. O servidor e a hidratação
 * pintam a linha calma (a decisão lê o armazenamento da aba, que só o navegador tem).
 */
export function AvisoSemLeituraInicio({ texto }: { texto: string }) {
  const router = useRouter();
  const [decisao] = useState(() => (typeof window === "undefined" ? "relendo" : decisaoDestaCarga()));
  const estado = useSyncExternalStore(semAssinatura, () => decisao, () => "relendo" as const);
  useEffect(() => {
    if (decisao !== "relendo") return;
    try {
      window.sessionStorage.setItem(CHAVE_RELEITURA_INICIO, String(Date.now()));
    } catch {
      // E1425 (Dúvida 3 do #4755): a marca não se gravou — não agenda (a carga seguinte voltaria a reler, sem fim).
      return;
    }
    const t = window.setTimeout(() => router.refresh(), ESPERA_RELEITURA_INICIO_MS);
    return () => window.clearTimeout(t);
  }, [decisao, router]);
  if (estado === "aviso") {
    return (
      <p role="alert" data-testid="inicio-sem-leitura" className="mb-4 rounded-xl border border-line bg-white px-4 py-3 text-sm text-amber-800">
        {texto}
      </p>
    );
  }
  return (
    <p role="status" data-testid="inicio-relendo" className="mb-4 px-1 text-sm text-muted">
      {TEXTO_RELENDO_INICIO}
    </p>
  );
}
