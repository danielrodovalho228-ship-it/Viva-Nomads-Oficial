"use client";

/*
  E1261 PR 3 — a disputa dos descontos, no cartão do contrato, para as duas partes (ESPEC-E1261 v21, 6 e 10.2; lote 28,
  textos 1 a 7; secção 10.4, o estado arquivado). Os três botões do estado em disputa; a proposta aberta, por quem lê; propor,
  aceitar, recusar e propor outro valor (num só passo), registar o resultado com o documento; o estado depois do fim; e o
  dossiê pela rota própria. Os textos são todos do coordenador; nenhum atribui à Viva o mérito da disputa (F8).
*/
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { SeletorArquivo } from "@/components/ui/seletor-arquivo";
import { aceitarAcordoDaCaucao, proporAcordoDaCaucao, registrarResultadoDaCaucao } from "@/lib/data/disputa-caucao-actions";
import { MSG_DOSSIE_FALHOU, TEXTO_DOSSIE_EM_PREPARACAO, rotuloDaVersaoDoDossie } from "@/lib/caucao/dossie";
import { TEXTO_VIVA_NAO_DECIDE } from "@/lib/caucao/prazos";
import {
  BOTAO_ENVIAR_PROPOSTA,
  BOTAO_REGISTRAR_RESULTADO,
  BOTOES_DA_DISPUTA,
  BOTOES_DA_PROPOSTA,
  CAMPO_DA_PROPOSTA,
  CAMPO_DO_DOCUMENTO_DO_RESULTADO,
  CAMPO_DO_VALOR_DO_RESULTADO,
  PERGUNTA_DO_RESULTADO,
  ROTULOS_DO_RESULTADO,
  ROTULO_REGISTRAR_DEVOLUCAO,
  TITULO_ENCERRADA_POR_ACORDO,
  TITULO_ESTADO_ARQUIVADO,
  acoesDaDisputa,
  textoAjudaDaProposta,
  textoConfirmarAceite,
  textoConfirmarProposta,
  textoConfirmarRecusa,
  textoConfirmarResultado,
  textoEncerradaPeloResultado,
  textoEncerradaPorAcordo,
  textoEstadoArquivado,
  textoPropostaPropria,
  textoPropostaRecebida,
  tituloEncerradaPeloResultado,
  type DisputaView,
} from "@/lib/caucao/disputa";

// PROPOSTA DE TEXTO: o botão que fecha a confirmação sem gravar, e o link do documento do resultado (o coordenador não os escreveu).
export const ROTULO_VOLTAR = "Voltar";
export const ROTULO_VER_DOCUMENTO = "Ver o documento";
const campo = "mt-1 w-full rounded-lg border border-sage-200 bg-white px-2 py-2 text-sm text-ink outline-none focus:border-sage";
type Modo = null | "propor" | "recusar" | "resultado";
type Confirmar = null | { texto: string; rotulo: string; fazer: () => Promise<{ ok: boolean; texto?: string; error?: string }> };

export function DisputaDaCaucao({ view }: { view: DisputaView }) {
  const router = useRouter();
  const raiz = useRef<HTMLDivElement>(null);
  const [modo, setModo] = useState<Modo>(null);
  const [valor, setValor] = useState("");
  const [saida, setSaida] = useState<"vistoriador" | "juizado">("vistoriador");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [confirmar, setConfirmar] = useState<Confirmar>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<string | null>(null);
  const [preparando, setPreparando] = useState(false);
  const pode = acoesDaDisputa(view);
  const outro = view.papel === "dono" ? "morador" : "dono";
  const numero = Number(String(valor).replace(",", "."));

  async function executar(c: NonNullable<Confirmar>) {
    setErro(null);
    setOcupado(true);
    try {
      const r = await c.fazer();
      if (!r.ok) return setErro(r.error ?? null);
      setFeito(r.texto ?? null);
      setConfirmar(null);
      setModo(null);
      router.refresh();
    } finally {
      setOcupado(false);
    }
  }
  function pedirProposta(recusar: boolean) {
    setErro(null);
    const p = view.proposta;
    setConfirmar(
      recusar && p
        ? { texto: textoConfirmarRecusa({ valor: p.valor }), rotulo: BOTAO_ENVIAR_PROPOSTA, fazer: () => proporAcordoDaCaucao({ contratoId: view.contratoId, valor: numero, recusar: p.id }) }
        : { texto: textoConfirmarProposta({ valor: numero }), rotulo: BOTAO_ENVIAR_PROPOSTA, fazer: () => proporAcordoDaCaucao({ contratoId: view.contratoId, valor: numero }) },
    );
  }
  function pedirResultado() {
    setErro(null);
    const fd = new FormData();
    fd.set("contratoId", view.contratoId);
    fd.set("saida", saida);
    fd.set("valor", String(numero));
    if (arquivo) fd.set("arquivo", arquivo);
    setConfirmar({ texto: textoConfirmarResultado({ saida, valor: numero }), rotulo: BOTAO_REGISTRAR_RESULTADO, fazer: () => registrarResultadoDaCaucao(fd) });
  }
  async function baixarDossie() {
    setErro(null);
    setPreparando(true);
    try {
      const r = await fetch(`/api/contrato/${view.contratoId}/dossie`);
      if (!r.ok) return setErro(MSG_DOSSIE_FALHOU);
      const blob = await r.blob();
      const nome = /filename="([^"]+)"/.exec(r.headers.get("content-disposition") ?? "")?.[1] ?? "dossie.pdf";
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = nome;
      a.click();
      URL.revokeObjectURL(a.href);
      router.refresh();
    } catch {
      setErro(MSG_DOSSIE_FALHOU);
    } finally {
      setPreparando(false);
    }
  }
  const irParaDevolucao = () => raiz.current?.closest("li, article, section")?.querySelector('[data-testid="devolucao-caucao"]')?.scrollIntoView({ behavior: "smooth", block: "center" });

  const formularioDoValor = (recusar: boolean) => (
    <div className="mt-2 rounded-lg bg-sage-100 p-3">
      <label className="block text-xs text-muted">
        {CAMPO_DA_PROPOSTA}
        <input className={campo} inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} data-testid="disputa-valor" />
      </label>
      <p className="mt-1 text-xs text-muted">{textoAjudaDaProposta({ piso: view.piso, caucao: view.caucao, devolvido: view.devolvido })}</p>
      <Button size="sm" className="mt-2" disabled={ocupado || !valor} onClick={() => pedirProposta(recusar)} data-testid="disputa-enviar">
        {BOTAO_ENVIAR_PROPOSTA}
      </Button>
    </div>
  );

  return (
    <div ref={raiz} className="mt-3 rounded-xl border border-sage-200 bg-white p-3" data-testid="disputa-caucao">
      {view.estado === "arquivada" && view.arquivadaEm && (
        <div data-testid="disputa-arquivada">
          <p className="text-sm font-semibold text-ink">{TITULO_ESTADO_ARQUIVADO}</p>
          <p className="text-xs text-muted">{textoEstadoArquivado({ data: view.arquivadaEm })}</p>
        </div>
      )}
      {(view.estado === "acordo" || view.estado === "resultado") && view.fim && (
        <div data-testid="disputa-encerrada">
          <p className="text-sm font-semibold text-ink">{view.fim.saida === "acordo" ? TITULO_ENCERRADA_POR_ACORDO : tituloEncerradaPeloResultado({ saida: view.fim.saida })}</p>
          {view.devolverAte && (
            <p className="text-xs text-muted">
              {view.fim.saida === "acordo"
                ? textoEncerradaPorAcordo({ data: view.fim.em, valor: view.fim.valor, devolvido: view.devolvido, falta: view.falta ?? 0, devolverAte: view.devolverAte })
                : textoEncerradaPeloResultado({ data: view.fim.em, papel: view.fim.papel, valor: view.fim.valor, devolvido: view.devolvido, falta: view.falta ?? 0, devolverAte: view.devolverAte })}
            </p>
          )}
          {view.fim.saida !== "acordo" && view.documentoUrl && (
            <a href={view.documentoUrl} target="_blank" rel="noreferrer" className="text-xs text-sage underline" data-testid="disputa-documento">
              {ROTULO_VER_DOCUMENTO}
            </a>
          )}
          {pode.registrarDevolucao && (
            <Button size="sm" variant="outline" className="mt-2" onClick={irParaDevolucao} data-testid="disputa-registrar-devolucao">
              {ROTULO_REGISTRAR_DEVOLUCAO}
            </Button>
          )}
        </div>
      )}
      {(view.estado === "aberta" || view.estado === "arquivada") && <p className="mt-1 text-xs text-muted">{TEXTO_VIVA_NAO_DECIDE}</p>}
      {view.proposta && (view.estado === "aberta" || view.estado === "arquivada") && (
        <div className="mt-2" data-testid="disputa-proposta">
          <p className="text-sm text-ink">
            {view.proposta.papel === view.papel
              ? textoPropostaPropria({ valor: view.proposta.valor, data: view.proposta.criadaEm, espera: outro })
              : textoPropostaRecebida({ de: view.proposta.papel, valor: view.proposta.valor, data: view.proposta.criadaEm })}
          </p>
          {pode.responder && !confirmar && (
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" disabled={ocupado} onClick={() => setConfirmar({ texto: textoConfirmarAceite({ valor: view.proposta!.valor }), rotulo: BOTOES_DA_PROPOSTA[0], fazer: () => aceitarAcordoDaCaucao({ contratoId: view.contratoId, propostaId: view.proposta!.id }) })} data-testid="disputa-aceitar">
                {BOTOES_DA_PROPOSTA[0]}
              </Button>
              <Button size="sm" variant="outline" disabled={ocupado} onClick={() => (setFeito(null), setModo("recusar"))} data-testid="disputa-recusar">
                {BOTOES_DA_PROPOSTA[1]}
              </Button>
            </div>
          )}
          {modo === "recusar" && !confirmar && formularioDoValor(true)}
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={preparando} onClick={baixarDossie} data-testid="disputa-dossie">
          {preparando ? TEXTO_DOSSIE_EM_PREPARACAO : BOTOES_DA_DISPUTA[0]}
        </Button>
        {pode.propor && (
          <Button size="sm" variant="outline" disabled={ocupado} onClick={() => (setFeito(null), setModo("propor"))} data-testid="disputa-propor">
            {BOTOES_DA_DISPUTA[1]}
          </Button>
        )}
        {pode.resultado && (
          <Button size="sm" variant="outline" disabled={ocupado} onClick={() => (setFeito(null), setModo("resultado"))} data-testid="disputa-resultado">
            {BOTOES_DA_DISPUTA[2]}
          </Button>
        )}
      </div>
      {view.dossie && <p className="mt-1 text-xs text-muted">{rotuloDaVersaoDoDossie({ geradoEm: view.dossie.geradoEm, versao: view.dossie.versao })}</p>}
      {modo === "propor" && !confirmar && formularioDoValor(false)}
      {modo === "resultado" && !confirmar && (
        <div className="mt-2 rounded-lg bg-sage-100 p-3">
          <p className="text-xs text-muted">{PERGUNTA_DO_RESULTADO}</p>
          <div className="mt-1 flex gap-3">
            {(["vistoriador", "juizado"] as const).map((s) => (
              <label key={s} className="flex items-center gap-1 text-sm text-ink">
                <input type="radio" name={`saida-${view.contratoId}`} checked={saida === s} onChange={() => setSaida(s)} data-testid={`disputa-saida-${s}`} />
                {ROTULOS_DO_RESULTADO[s]}
              </label>
            ))}
          </div>
          <label className="mt-2 block text-xs text-muted">
            {CAMPO_DO_VALOR_DO_RESULTADO}
            <input className={campo} inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} data-testid="disputa-valor" />
          </label>
          <label className="mt-2 block text-xs text-muted">
            {CAMPO_DO_DOCUMENTO_DO_RESULTADO}
            <SeletorArquivo className="mt-1" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} testid="disputa-arquivo" />
          </label>
          <Button size="sm" className="mt-2" disabled={ocupado || !valor} onClick={pedirResultado} data-testid="disputa-enviar">
            {BOTAO_REGISTRAR_RESULTADO}
          </Button>
        </div>
      )}
      {confirmar && (
        <div className="mt-2 rounded-lg bg-sage-100 p-3">
          <p className="text-sm text-ink">{confirmar.texto}</p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" disabled={ocupado} onClick={() => executar(confirmar)} data-testid="disputa-confirmar">
              {confirmar.rotulo}
            </Button>
            <Button size="sm" variant="outline" disabled={ocupado} onClick={() => setConfirmar(null)} data-testid="disputa-voltar">
              {ROTULO_VOLTAR}
            </Button>
          </div>
        </div>
      )}
      {feito && (
        <p className="mt-2 text-sm text-ink" data-testid="disputa-feito">
          {feito}
        </p>
      )}
      {erro && <p className="mt-2 text-xs text-red-700">{erro}</p>}
    </div>
  );
}
