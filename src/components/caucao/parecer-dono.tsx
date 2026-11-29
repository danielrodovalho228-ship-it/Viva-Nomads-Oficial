"use client";

/*
  E1261 PR 1 — o parecer da saída, no cartão do contrato do dono (ESPEC-E1261 v11, secções 3, 10.2 e 10.3; lote 21).
  Só aparece no regime dos itens (a leitura do servidor decide). Com a conferência de saída aberta, a linha do lote 21 no
  lugar do botão (R13); fechada, "Dar o parecer" abre a tela de ação: "Sim, sem desconto" (com a confirmação) ou "Há
  desconto", item a item, cada um a partir de um item que o dono registou na conferência de saída, com a foto de entrada
  escolhida, o tipo, o valor e o comprovante.
  Os rótulos, aprovados no lote 27 do coordenador (28/11): os dos campos ("Item da conferência de saída", "Foto de
  entrada", "Tipo", "Valor", "Escolha"), "Confirmar" (só na janela do "Sim, sem desconto"), "Incluir outro desconto",
  "Enviar o comprovante (orçamento ou nota)", "Trocar o comprovante", os três tipos e o botão final "Enviar o parecer
  ({n} desconto(s), {pleiteado})".
*/
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { CampoReais } from "@/components/ui/campo-reais";
import { SeletorArquivo } from "@/components/ui/seletor-arquivo";
import { darParecerDaCaucao, enviarComprovanteDoDesconto } from "@/lib/data/parecer-caucao-actions";
import {
  LINHA_DESGASTE,
  PERGUNTA_PARECER,
  RESPOSTAS_PARECER,
  TEXTO_ITEM_SEM_FOTO,
  TIPOS_DO_DESCONTO,
  linhaParecerAbreEm,
  oQueOCartaoDoParecerMostra,
  textoAguardandoParecerDono,
  textoBotaoEnviarParecer,
  textoConfirmarSemDesconto,
  type ParecerView,
} from "@/lib/caucao/parecer";

const input = "mt-1 w-full rounded-lg border border-sage-200 bg-white px-2 py-2 text-sm text-ink outline-none focus:border-sage";
type Linha = { itemSaidaId: string; itemEntradaId: string; categoria: string; valor: number | null; comprovante: string | null; enviando: boolean };
const linhaVazia = (): Linha => ({ itemSaidaId: "", itemEntradaId: "", categoria: "dano", valor: null, comprovante: null, enviando: false });

export function ParecerDaCaucaoDono({ parecer }: { parecer: ParecerView }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [resposta, setResposta] = useState<"sem" | "com" | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [linhas, setLinhas] = useState<Linha[]>([linhaVazia()]);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const mostra = oQueOCartaoDoParecerMostra(parecer);
  if (mostra === "nada") return null;
  const estado = textoAguardandoParecerDono({ parecerAte: parecer.parecerAte, caucao: parecer.caucao });
  const pleiteado = Math.round(linhas.reduce((s, l) => s + (l.valor ?? 0), 0) * 100) / 100;
  const mudar = (i: number, m: Partial<Linha>) => setLinhas((ls) => ls.map((l, k) => (k === i ? { ...l, ...m } : l)));

  async function enviarComprovante(i: number, arquivo: File | undefined) {
    if (!arquivo) return;
    setErro(null);
    mudar(i, { enviando: true });
    const fd = new FormData();
    fd.set("contratoId", parecer.contratoId);
    fd.set("arquivo", arquivo);
    try {
      const r = await enviarComprovanteDoDesconto(fd);
      mudar(i, { enviando: false, comprovante: r.ok ? r.path : null });
      if (!r.ok) setErro(r.error);
    } catch {
      mudar(i, { enviando: false, comprovante: null });
      // Lote 27, recusa 13 (aprovada): o envio que caiu (a rede ou o servidor).
      setErro("Não foi possível enviar o arquivo. Confira o tamanho e tente de novo.");
    }
  }
  async function enviar(semDesconto: boolean) {
    setErro(null);
    setOcupado(true);
    try {
      const r = await darParecerDaCaucao({
        contratoId: parecer.contratoId,
        semDesconto,
        itens: semDesconto ? [] : linhas.map((l) => ({ itemSaidaId: l.itemSaidaId, itemEntradaId: l.itemEntradaId || null, categoria: l.categoria, valor: l.valor ?? 0, comprovante: l.comprovante })),
      });
      if (!r.ok) return setErro(r.error);
      router.refresh();
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="mt-3 rounded-xl border border-sage-200 bg-white p-3" data-testid="parecer-caucao">
      <p className="text-sm font-semibold text-ink">{estado.titulo}</p>
      <p className="mt-1 text-xs text-muted">{estado.corpo}</p>
      {mostra === "linha" && parecer.abreEm && (
        <p className="mt-2 text-xs text-ink" data-testid="parecer-linha-abre-em">
          {linhaParecerAbreEm({ abreEm: new Date(parecer.abreEm), parecerAte: parecer.parecerAte })}
        </p>
      )}
      {mostra === "botao" && !aberto && (
        <Button variant="outline" size="sm" className="mt-2" onClick={() => setAberto(true)} data-testid="parecer-dar">
          {estado.botao}
        </Button>
      )}
      {mostra === "botao" && aberto && (
        <div className="mt-3" data-testid="parecer-formulario">
          <p className="text-sm text-ink">{PERGUNTA_PARECER}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant={resposta === "sem" ? "primary" : "outline"} size="sm" onClick={() => (setResposta("sem"), setConfirmando(true))} data-testid="parecer-sem-desconto">
              {RESPOSTAS_PARECER[0]}
            </Button>
            <Button variant={resposta === "com" ? "primary" : "outline"} size="sm" onClick={() => (setResposta("com"), setConfirmando(false))} data-testid="parecer-com-desconto">
              {RESPOSTAS_PARECER[1]}
            </Button>
          </div>
          {resposta === "sem" && confirmando && (
            <div className="mt-3 rounded-lg bg-sage-100 p-3" data-testid="parecer-confirmar-sem-desconto">
              <p className="text-sm text-ink">{textoConfirmarSemDesconto({ caucao: parecer.caucao })}</p>
              <Button size="sm" className="mt-2" disabled={ocupado} onClick={() => enviar(true)} data-testid="parecer-confirmar">
                Confirmar
              </Button>
            </div>
          )}
          {resposta === "com" && (
            <div className="mt-3 space-y-3">
              {linhas.map((l, i) => (
                <div key={i} className="rounded-lg border border-sage-200 p-3" data-testid="parecer-item">
                  <label className="block text-xs text-muted">
                    Item da conferência de saída
                    <select className={input} value={l.itemSaidaId} onChange={(e) => mudar(i, { itemSaidaId: e.target.value })}>
                      <option value="">Escolha</option>
                      {parecer.itensSaida.map((s) => (
                        <option key={s.id} value={s.id} disabled={!s.fotoUrl}>
                          {s.comodo}: {s.descricao}
                          {!s.fotoUrl ? ` (${TEXTO_ITEM_SEM_FOTO})` : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="mt-2 block text-xs text-muted">
                    Foto de entrada
                    <select className={input} value={l.itemEntradaId} onChange={(e) => mudar(i, { itemEntradaId: e.target.value })}>
                      <option value="">Escolha</option>
                      {parecer.itensEntrada.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.comodo}: {e.descricao}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="mt-2 block text-xs text-muted">
                    Tipo
                    <select className={input} value={l.categoria} onChange={(e) => mudar(i, { categoria: e.target.value })}>
                      {TIPOS_DO_DESCONTO.map((t) => (
                        <option key={t.valor} value={t.valor}>
                          {t.rotulo}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="mt-1 text-[11px] text-muted">{LINHA_DESGASTE}</p>
                  <label className="mt-2 block text-xs text-muted">
                    Valor
                    <CampoReais semPrefixo centavos value={l.valor} onChange={(v) => mudar(i, { valor: v })} className={input} />
                  </label>
                  <div className="mt-2">
                    <SeletorArquivo rotulo={l.comprovante ? "Trocar o comprovante" : "Enviar o comprovante (orçamento ou nota)"} accept="application/pdf,image/jpeg,image/png,image/webp" disabled={l.enviando} onChange={(e) => enviarComprovante(i, e.target.files?.[0])} testid="parecer-comprovante" />
                  </div>
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setLinhas((ls) => [...ls, linhaVazia()])}>
                  Incluir outro desconto
                </Button>
                <Button size="sm" disabled={ocupado || linhas.some((l) => l.enviando)} onClick={() => enviar(false)} data-testid="parecer-enviar">
                  {textoBotaoEnviarParecer({ n: linhas.length, pleiteado })}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
      {erro && <p className="mt-2 text-xs text-red-700">{erro}</p>}
    </div>
  );
}
