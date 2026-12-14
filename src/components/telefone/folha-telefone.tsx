"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2 } from "lucide-react";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { confirmarCodigoTelefone, enviarCodigoTelefone, estadoFolhaTelefone } from "@/lib/data/telefone-actions";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import { CODIGO_SIMULADO, ERRO_CODIGO, limparCodigo, mascaraCelular, segundosParaReenviar } from "@/lib/telefone/telefone";
import {
  CHAVE_EM_BREVE_VISTO,
  CHAVE_ENSAIO_LAB,
  decidirFolhaTelefone,
  relogioReenvio,
  textosFolhaTelefone,
  type ContextoFolhaTelefone,
} from "@/lib/telefone/folha";

type Aberta = { tipo: "codigo" | "em-breve"; telefone: string; simulado: boolean };

/** O número guardado ("+5534991234567") no formato do campo do celular ("(34) 99123-4567"). */
const paraCampo = (t: string) => mascaraCelular(t.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, ""));

/**
 * E1486 peça 7 (mockup mockups-perfil-degraus-telefone.html, ecrãs 2 e 3): a folha do telefone dentro do fluxo.
 * `pedir()` decide e, se for preciso, abre a folha; resolve `true` quando o fluxo pode seguir e `false` se a pessoa a
 * fechou. Sem leitura, sem número ou já verificado: segue direto, sem folha.
 */
export function useFolhaTelefone(contexto: ContextoFolhaTelefone) {
  const [aberta, setAberta] = useState<Aberta | null>(null);
  const resolver = useRef<((seguir: boolean) => void) | null>(null);

  const pedir = useCallback(async (): Promise<boolean> => {
    const e = await estadoFolhaTelefone().catch(() => null);
    let visto = false;
    let ensaioLab: string | null = null;
    try {
      visto = window.localStorage.getItem(CHAVE_EM_BREVE_VISTO) === "1";
      ensaioLab = window.localStorage.getItem(CHAVE_ENSAIO_LAB);
    } catch {
      /* navegador sem armazenamento: o "em breve" pode voltar a aparecer */
    }
    const tipo = decidirFolhaTelefone({ estado: e, telefone: e?.telefone ?? null, emBreveJaVisto: visto, ensaioLab });
    if (tipo === "nenhuma" || !e?.telefone) return true;
    return new Promise<boolean>((res) => {
      resolver.current = res;
      setAberta({ tipo, telefone: e.telefone!, simulado: e.simulado });
    });
  }, []);

  const terminar = useCallback((seguir: boolean) => {
    const r = resolver.current;
    resolver.current = null;
    setAberta(null);
    r?.(seguir);
  }, []);

  // A folha sobe por cima do passo da candidatura: num portal, fora do empilhamento da página (o passo tem o seu z).
  const folha = aberta ? createPortal(<FolhaTelefone contexto={contexto} aberta={aberta} terminar={terminar} />, document.body) : null;
  return { pedir, folha };
}

function FolhaTelefone({ contexto, aberta, terminar }: { contexto: ContextoFolhaTelefone; aberta: Aberta; terminar: (seguir: boolean) => void }) {
  const [numero, setNumero] = useState(() => paraCampo(aberta.telefone));
  const textos = textosFolhaTelefone(contexto, numero);

  if (aberta.tipo === "em-breve") {
    const visto = () => {
      try {
        window.localStorage.setItem(CHAVE_EM_BREVE_VISTO, "1");
      } catch {
        /* sem armazenamento */
      }
    };
    return (
      <BottomSheet
        open
        onClose={() => {
          visto();
          terminar(false);
        }}
        title={textos.emBreve.titulo}
        testId="folha-telefone"
      >
        <div data-testid="folha-telefone-em-breve">
          <p className="text-sm text-muted">{textos.emBreve.texto}</p>
          <Button
            type="button"
            className="mt-4 w-full"
            onClick={() => {
              visto();
              terminar(true);
            }}
            data-testid="folha-telefone-continuar"
          >
            {textos.emBreve.continuar}
          </Button>
          <p className="mt-3 text-xs text-muted">{textos.emBreve.nota}</p>
        </div>
      </BottomSheet>
    );
  }
  return <FolhaCodigo textos={textos.codigo} numero={numero} setNumero={setNumero} simulado={aberta.simulado} terminar={terminar} />;
}

function FolhaCodigo({
  textos,
  numero,
  setNumero,
  simulado,
  terminar,
}: {
  textos: ReturnType<typeof textosFolhaTelefone>["codigo"];
  numero: string;
  setNumero: (n: string) => void;
  simulado: boolean;
  terminar: (seguir: boolean) => void;
}) {
  const [codigo, setCodigo] = useState("");
  const [enviadoEm, setEnviadoEm] = useState<number | null>(null);
  const [agora, setAgora] = useState(() => Date.now());
  const [trocando, setTrocando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const enviouAoAbrir = useRef(false);

  const enviar = useCallback(
    async (n: string) => {
      setErro(null);
      setOcupado(true);
      const r = await semQuedaDeRede(enviarCodigoTelefone(n));
      setOcupado(false);
      if (!r.ok) return setErro(r.error);
      setEnviadoEm(Date.now());
      setAgora(Date.now());
      setCodigo("");
      setTrocando(false);
    },
    []
  );

  // O mockup abre com o código já enviado para o número da conta.
  useEffect(() => {
    if (enviouAoAbrir.current) return;
    enviouAoAbrir.current = true;
    void enviar(numero);
  }, [enviar, numero]);

  useEffect(() => {
    if (enviadoEm == null) return;
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [enviadoEm]);

  const faltam = segundosParaReenviar(enviadoEm, agora);

  async function confirmar() {
    setErro(null);
    if (codigo.length !== 6) return setErro(ERRO_CODIGO);
    setOcupado(true);
    const r = await semQuedaDeRede(confirmarCodigoTelefone(numero, codigo));
    setOcupado(false);
    if (!r.ok) return setErro(r.error);
    terminar(true);
  }

  return (
    <BottomSheet open onClose={() => terminar(false)} title={textos.titulo} testId="folha-telefone">
      <div data-testid="folha-telefone-codigo">
        <p className="text-sm text-muted">{textos.texto}</p>
        {trocando ? (
          <div className="mt-4">
            <label htmlFor="folha-telefone-numero" className="mb-2 block text-sm font-medium text-ink">
              Celular
            </label>
            <input
              id="folha-telefone-numero"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="(34) 99999-0000"
              value={numero}
              onChange={(e) => setNumero(mascaraCelular(e.target.value))}
              className="input"
            />
            <Button type="button" variant="secondary" className="mt-3" onClick={() => enviar(numero)} disabled={ocupado}>
              Enviar código
            </Button>
          </div>
        ) : (
          <>
            <label htmlFor="folha-telefone-codigo" className="sr-only">
              Código de 6 dígitos
            </label>
            <input
              id="folha-telefone-codigo"
              placeholder="000000"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={codigo}
              onChange={(e) => setCodigo(limparCodigo(e.target.value))}
              className="input mt-4 text-center font-mono text-lg tracking-[0.3em]"
              data-testid="folha-telefone-campo"
            />
            {simulado && <p className="mt-2 text-xs text-muted">Laboratório: o código simulado é {CODIGO_SIMULADO}.</p>}
            <Button type="button" className="mt-4 w-full" onClick={confirmar} disabled={ocupado || codigo.length !== 6} data-testid="folha-telefone-confirmar">
              {ocupado ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden /> : null}
              {textos.confirmar}
            </Button>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <button
                type="button"
                className="font-semibold text-forest disabled:text-muted"
                disabled={ocupado || faltam > 0}
                onClick={() => enviar(numero)}
                data-testid="folha-telefone-reenviar"
              >
                {relogioReenvio(faltam)}
              </button>
              <button type="button" className="font-semibold text-forest" onClick={() => setTrocando(true)}>
                {textos.trocar}
              </button>
            </div>
          </>
        )}
        {erro && (
          <p role="alert" className="mt-3 text-sm text-red-700" data-testid="folha-telefone-erro">
            {erro}
          </p>
        )}
      </div>
    </BottomSheet>
  );
}
