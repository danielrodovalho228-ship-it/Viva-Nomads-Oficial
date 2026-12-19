"use client";

import { CampoData } from "@/components/ui/campo-data";
import { AnularRegistro } from "@/components/anulacao/anular-registro";
import { CampoReais } from "@/components/ui/campo-reais";
import { SeletorArquivo } from "@/components/ui/seletor-arquivo";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Download, FileText, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBRL } from "@/lib/utils";
import { dataBR } from "@/lib/fiscal/documento";
import { textoLinhaRecibo } from "@/lib/documentos-linha";
import type { AcertoView, DocumentoView, ReciboView } from "@/lib/data/documentos-actions";
import { registrarDevolucaoCaucao, responderDevolucaoCaucao } from "@/lib/data/documentos-actions";
import { anexarComprovanteDaDevolucao } from "@/lib/data/devolucao-caucao-actions";
import { documentoDoMeio, horaAnunciada, linhaDoDonoNaDisputa, rotuloDoAcerto, MOTIVO_MAXIMO } from "@/lib/caucao/devolucao-maquina";
import { confirmarPagamento, type PagamentoView } from "@/lib/data/contratos-actions";
import { statusHumano } from "@/lib/status-humano";
import { textoComponentes } from "@/lib/pagamento-componentes";
import { textoDoSeloAnulado, type AnuladoAntesDaConfirmacao } from "@/lib/anulados-antes-da-confirmacao";
import {
  BOTAO_NAO_RECEBI,
  CAMPO_DA_DATA,
  CAMPO_DO_MEIO,
  TITULO_DO_REGISTO,
  TITULO_ENCERRADA_SEM_DEVOLUCAO,
  abertoDepoisDaEspera,
  botaoDoRegisto,
  linhaDaDevolucaoParcial,
  linhaDaLista,
  linhaDoTotalDevolvido,
  linhasDoEstado,
  mostraFormulario,
  rotuloDoValorAgora,
  textoConfirmarRegisto,
  textoDaConta,
  textoEncerradaSemDevolucao,
  type DevolucaoNosItensView,
} from "@/lib/caucao/devolucao-itens";
import { LINHA_DA_FRONTEIRA } from "@/lib/caucao/resposta";
import { TITULO_DOS_ITENS_DO_DESCONTO, SEM_ITENS_COM_FOTO, LEITURA_DA_VISTORIA_FALHOU, linhaDaSomaDosItens, type ItemDaSaida } from "@/lib/caucao/acerto-itens-e1248";
import { ROTULO_VOLTAR } from "@/components/caucao/disputa-caucao";

/**
 * E1261 PR 4 (10.11, lote 30): no regime dos itens, os estados com devolução e a lista das devoluções, nas duas telas (V5,
 * V6, D21). O "falta devolver" só no dono (linhasDoEstado).
 */
function EstadoDaDevolucaoNosItens({ view }: { view: DevolucaoNosItensView }) {
  const linhas = linhasDoEstado(view);
  if (!linhas.length && !view.lista.length) return null;
  return (
    <div className="mt-3 text-xs text-muted" data-testid="devolucao-itens-estado">
      {linhas.map((l) => (
        <p key={l} data-testid="devolucao-itens-linha">{l}</p>
      ))}
      {view.lista.length > 0 && (
        <div className="mt-2" data-testid="devolucao-itens-lista">
          {view.lista.map((d) => (
            <p key={d.k}>{linhaDaLista(d)}</p>
          ))}
          <p className="font-medium text-ink">{linhaDoTotalDevolvido({ total: view.devolvido, caucao: view.caucao })}</p>
        </div>
      )}
    </div>
  );
}

/**
 * E1261 PR 4 (lote 39; ORDEM-DUET 1449): a caução fechou no zero — o cartão encerrado sem devolução, nos dois papéis, no
 * lugar da frase "{valor} devolvidos em {data}" (nunca "R$ 0,00 devolvidos"). O resto do cartão não muda.
 */
function EncerradaSemDevolucao({ origem, acerto }: { origem: NonNullable<DevolucaoNosItensView["semDevolucao"]>; acerto: AcertoView | null }) {
  return (
    <div className="mt-3" data-testid="devolucao-caucao">
      <div data-testid="devolucao-encerrada-sem-devolucao">
        <p className="text-xs font-medium text-ink">{TITULO_ENCERRADA_SEM_DEVOLUCAO}</p>
        <p className="mt-1 text-xs text-muted">{textoEncerradaSemDevolucao(origem)}</p>
      </div>
      {acerto && <LinkDoComprovante acerto={acerto} />}
    </div>
  );
}

/** E1261 PR 4 (10.11, lote 30, 1): o formulário do dono no regime dos itens — sem valor escrito; o valor é o devido agora. */
function RegistoNosItens({ contratoId, view, hojeISO }: { contratoId: string; view: DevolucaoNosItensView; hojeISO: string }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [data, setData] = useState(hojeISO);
  const [meio, setMeio] = useState("pix");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  if (!mostraFormulario(view)) return null;
  if (!aberto) {
    return (
      <Button variant="outline" size="sm" className="mt-2" onClick={() => setAberto(true)} data-testid="devolucao-itens-abrir">
        {TITULO_DO_REGISTO}
      </Button>
    );
  }
  return (
    <div className="mt-3 rounded-xl border border-sage-200 bg-white p-3" data-testid="devolucao-itens-form">
      <p className="text-sm font-medium text-ink">{TITULO_DO_REGISTO}</p>
      <p className="mt-1 text-sm text-ink" data-testid="devolucao-itens-valor">{rotuloDoValorAgora({ falta: view.falta })}</p>
      <p className="mt-1 text-xs text-muted" data-testid="devolucao-itens-conta">{textoDaConta(view)}</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <label className="text-xs text-muted">
          {CAMPO_DA_DATA}
          <CampoData value={data} onChange={(e) => setData(e.target.value)} className={input} />
        </label>
        <label className="text-xs text-muted">
          {CAMPO_DO_MEIO}
          <select value={meio} onChange={(e) => setMeio(e.target.value)} className={input} data-testid="devolucao-itens-meio">
            <option value="pix">Pix</option>
            <option value="transferencia">Transferência</option>
            <option value="dinheiro">Dinheiro</option>
            <option value="outro">Outro</option>
          </select>
        </label>
      </div>
      {!confirmar ? (
        <Button variant="gold" size="sm" className="mt-3" disabled={salvando} onClick={() => setConfirmar(true)} data-testid="devolucao-itens-registrar">
          {botaoDoRegisto({ falta: view.falta })}
        </Button>
      ) : (
        <div className="mt-3 rounded-lg bg-sage-100 p-3">
          <p className="text-sm text-ink" data-testid="devolucao-itens-pergunta">{textoConfirmarRegisto({ falta: view.falta, data, meio })}</p>
          <div className="mt-2 flex gap-2">
            <Button
              size="sm"
              disabled={salvando}
              data-testid="devolucao-itens-confirmar"
              onClick={async () => {
                setSalvando(true);
                setErro(null);
                // O valor é o devido agora: o servidor calcula-o e ignora o número que a tela mandar (D14).
                const r = await registrarDevolucaoCaucao({ contratoId, valorDevolvido: view.falta, dataDevolucao: data, meio }).catch(() => ({ ok: false as const, error: "Falha de conexão." }));
                setSalvando(false);
                if (!r.ok) return setErro(r.error);
                setAberto(false);
                setConfirmar(false);
                router.refresh();
              }}
            >
              {botaoDoRegisto({ falta: view.falta })}
            </Button>
            <Button size="sm" variant="outline" disabled={salvando} onClick={() => setConfirmar(false)} data-testid="devolucao-itens-voltar">
              {ROTULO_VOLTAR}
            </Button>
          </div>
        </div>
      )}
      {erro && <p className="mt-2 text-xs text-red-600">{erro}</p>}
    </div>
  );
}

/**
 * Documentos do contrato e devolução da caução — mesmas peças em "Contratos &
 * blocos" (proprietário) e "Minhas locações" (inquilino). Nada aqui movimenta
 * dinheiro: a plataforma registra, a outra parte confirma, e o PDF sai.
 */

const input = "mt-1 w-full rounded-lg border border-sage-200 bg-white px-2 py-2 text-sm text-ink outline-none focus:border-sage";

/** Estados vazios: a leitura dos documentos e da caução falhou — nunca dizer "nenhum documento" nem caução 0. */
export const MSG_DOCUMENTOS_NAO_CARREGARAM = "Não foi possível carregar os documentos e a caução deste contrato agora. Recarregue a página para tentar de novo.";

export function AvisoDocumentosFalhou() {
  return (
    <p role="alert" className="mt-4 border-t border-sage-200 pt-3 text-sm text-amber-900" data-testid="documentos-falhou">
      {MSG_DOCUMENTOS_NAO_CARREGARAM}
    </p>
  );
}

export function ListaDocumentos({ documentos, recibos = [], anular = false }: { documentos: DocumentoView[]; recibos?: ReciboView[]; /** E1229: o dono pede a anulação de um registro já confirmado. */ anular?: boolean }) {
  if (documentos.length === 0 && recibos.length === 0) return null;
  return (
    <div className="mt-4 border-t border-sage-200 pt-3" data-testid="documentos-contrato">
      <p className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase text-muted">
        <FileText className="h-3.5 w-3.5" /> Documentos
      </p>
      {recibos.length > 0 && (
        <ul className="mb-2 space-y-2" data-testid="recibos-pagamentos">
          {recibos.map((r) => (
            <li key={r.pagamentoId} className="flex flex-wrap items-center justify-between gap-2 text-sm" data-testid="recibo-pagamento" data-emitido={r.documentoId ? "sim" : "nao"}>
              <span className="min-w-0 text-ink">
                {/* E1067 + E1233 (ORDENS-DUET 1194 e 1208): número · bloco · TOTAL · período; o texto do documento fica no PDF. */}
                {textoLinhaRecibo(r)}
                {r.anulada && <SeloAnulado motivo={r.motivoAnulacao} />}
              </span>
              {/* E1243: o pedido aberto à Central fica à vista (e não se pede outra vez) até o chamado ser resolvido. PROPOSTA DE TEXTO. */}
              {anular && r.pedidoAnulacao && !r.anulada && (
                <span className="text-xs text-muted" data-testid="pedido-anulacao">
                  Anulação pedida à Central: chamado {r.pedidoAnulacao}, em análise.
                </span>
              )}
              {anular && !r.anulada && !r.pedidoAnulacao && <AnularRegistro pagamentoId={r.pagamentoId} confirmado />}
              {r.documentoId ? (
                <a href={`/api/documentos/${r.documentoId}`} className="inline-flex items-center gap-1 text-xs font-medium text-forest underline" data-testid="baixar-recibo">
                  <Download className="h-3.5 w-3.5" /> Baixar recibo (PDF)
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <ul className="space-y-2">
        {documentos.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="min-w-0 text-ink">
              {d.rotulo} <span className="text-muted">· {d.numero} · {formatBRL(d.valor)}</span>
              {d.anulada && <SeloAnulado motivo={d.motivoAnulacao} />}
              {d.periodoInicio && (
                <span className="block text-xs text-muted">
                  {dataBR(d.periodoInicio)} a {dataBR(d.periodoFim)}
                </span>
              )}
            </span>
            <a href={`/api/documentos/${d.id}`} className="inline-flex items-center gap-1 text-xs font-medium text-forest underline">
              <Download className="h-3.5 w-3.5" /> Baixar PDF
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * "Anulado: registro em duplicidade" — o documento existiu, o PDF continua acessível, mas não vale mais. E1250: aparece
 * pela DECISÃO (a data); sem motivo, só "Anulado". O texto é o da função única (textoDoSeloAnulado).
 */
function SeloAnulado({ motivo }: { motivo: string | null }) {
  return (
    <span className="ml-2 rounded-full bg-red-50 px-2 py-1 text-xs font-semibold text-red-700" data-testid="selo-anulado">
      {textoDoSeloAnulado(motivo)}
    </span>
  );
}

/** E1248 (ORDEM-1326): o rótulo do estado sai da regra pura — com a disputa aberta, sem o sufixo. */
const rotulo = (a: AcertoView) => rotuloDoAcerto({ status: a.status, disputaAberta: a.disputaAberta, via: a.confirmacaoVia });

/** E1248 (2.7): o dono anexa o comprovante da devolução (opcional no registro, pedido na disputa). */
function AnexarComprovante({ acerto, troca = false }: { acerto: AcertoView; /** ORDEM-DUET 1359: antes da contestação, o dono troca o arquivo. */ troca?: boolean }) {
  const router = useRouter();
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const doc = documentoDoMeio(acerto.meio);
  return (
    <div className="mt-2 rounded-lg border border-sage-200 bg-white p-2" data-testid="devolucao-anexar">
      {troca ? (
        <p className="text-xs text-muted">
          {/* E1248 (ORDEM-DUET 1359, ajuste 2) — PROPOSTA DE TEXTO */}
          Até o morador responder, você pode trocar o arquivo. Depois de uma contestação, ele fica fixo.
        </p>
      ) : acerto.comprovantePedidoAte ? (
        <p className="text-xs text-amber-800">
          {/* Texto aprovado (ORDEM-DUET 1359) */}
          A equipe precisa do {doc}. Anexe até {horaAnunciada(new Date(acerto.comprovantePedidoAte))}.
        </p>
      ) : (
        <p className="text-xs text-muted">
          {/* Texto aprovado (ORDEM-DUET 1359) */}
          Se quiser, anexe o {doc} (PDF ou foto). Só você, o morador e a equipe da Viva o veem.
        </p>
      )}
      <SeletorArquivo className="mt-2" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} testid="devolucao-anexar-arquivo" />
      {erro && <p className="mt-1 text-xs text-red-600">{erro}</p>}
      <Button
        size="sm"
        variant="outline"
        className="mt-2"
        disabled={!arquivo || enviando}
        onClick={async () => {
          if (!arquivo) return;
          setEnviando(true);
          setErro(null);
          const fd = new FormData();
          fd.set("acertoId", acerto.id);
          fd.set("arquivo", arquivo);
          const r = await anexarComprovanteDaDevolucao(fd).catch(() => ({ ok: false as const, error: "Falha de conexão." }));
          setEnviando(false);
          if (!r.ok) return setErro(r.error);
          router.refresh();
        }}
      >
        {enviando ? "Anexando…" : troca ? "Trocar o comprovante" : "Anexar o comprovante"}
      </Button>
    </div>
  );
}

/** O link do comprovante já anexado (para quem o pode ler). */
function LinkDoComprovante({ acerto }: { acerto: AcertoView }) {
  if (!acerto.temComprovante) return null;
  return acerto.comprovanteUrl ? (
    <a href={acerto.comprovanteUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs font-medium text-forest underline" data-testid="devolucao-comprovante">
      Ver o comprovante
    </a>
  ) : (
    <p className="mt-1 text-xs text-muted" data-testid="devolucao-comprovante">Comprovante anexado.</p>
  );
}

/** Proprietário: registra quanto devolveu da caução (depois do fim da locação). */
export function DevolucaoCaucaoDono({
  contratoId,
  encerrado,
  caucaoConfirmada,
  acerto,
  hojeISO,
  itens = null,
  itensDaSaida = [],
}: {
  contratoId: string;
  encerrado: boolean;
  caucaoConfirmada: number;
  acerto: AcertoView | null;
  hojeISO: string;
  /** E1261 PR 4: a devolução no regime dos itens (com a chave). Ausente: o regime antigo, com o formulário de hoje. */
  itens?: DevolucaoNosItensView | null;
  /** §39(3): os itens da vistoria de saída, a que cada desconto aponta (null: a leitura falhou). */
  itensDaSaida?: ItemDaSaida[] | null;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [valor, setValor] = useState(String(caucaoConfirmada));
  const [data, setData] = useState(hojeISO);
  const [meio, setMeio] = useState("pix");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [descontos, setDescontos] = useState<Record<string, number | null>>({});

  if (itens?.semDevolucao) return <EncerradaSemDevolucao origem={itens.semDevolucao} acerto={acerto} />;
  // E1248 (decisão 6; 2-A): com a disputa aberta, o dono lê só "contestada pelo morador" e a linha nova; anexa o
  // comprovante; não registra outra devolução até a decisão da Central.
  if (acerto && (acerto.status !== "desconto_contestado" || acerto.disputaAberta)) {
    const aberta = acerto.status === "aguardando_confirmacao" || acerto.disputaAberta;
    return (
      <div className="mt-3" data-testid="devolucao-caucao">
        <p className="text-xs text-muted">
          Caução: devolvidos {formatBRL(acerto.valorDevolvido)} de {formatBRL(acerto.caucaoTotal)} em {dataBR(acerto.dataDevolucao)} — {rotulo(acerto) || statusHumano(acerto.status)}.
        </p>
        {acerto.disputaAberta && <p className="mt-1 text-xs text-amber-800" data-testid="devolucao-disputa">{linhaDoDonoNaDisputa()}</p>}
        {itens && abertoDepoisDaEspera(itens) != null && <p className="mt-1 text-xs text-muted" data-testid="devolucao-parcial">{linhaDaDevolucaoParcial({ aberto: abertoDepoisDaEspera(itens)! })}</p>}
        {itens && <EstadoDaDevolucaoNosItens view={itens} />}
        <LinkDoComprovante acerto={acerto} />
        {aberta && !acerto.temComprovante && <AnexarComprovante acerto={acerto} />}
        {acerto.status === "aguardando_confirmacao" && acerto.temComprovante && <AnexarComprovante acerto={acerto} troca />}
      </div>
    );
  }
  if (!encerrado || caucaoConfirmada <= 0) return null;
  // E1261 PR 4: no regime dos itens, o estado, a lista e o formulário sem valor escrito (o devido agora).
  if (itens) {
    return (
      <div className="mt-3" data-testid="devolucao-caucao">
        {acerto?.status === "desconto_contestado" && <p className="mb-2 text-xs text-amber-800">Devolução anterior: {rotulo(acerto)}.</p>}
        <EstadoDaDevolucaoNosItens view={itens} />
        <RegistoNosItens contratoId={contratoId} view={itens} hojeISO={hojeISO} />
      </div>
    );
  }
  if (!aberto) {
    return (
      <div className="mt-3" data-testid="devolucao-caucao">
        {acerto?.status === "desconto_contestado" && <p className="mb-2 text-xs text-amber-800">Devolução anterior: {rotulo(acerto)}.</p>}
        <Button variant="outline" size="sm" onClick={() => setAberto(true)}>
          Registrar devolução da caução
        </Button>
      </div>
    );
  }
  return (
    <div className="mt-3 rounded-xl border border-sage-200 bg-white p-3" data-testid="devolucao-caucao">
      <p className="mb-2 flex items-center gap-2 text-xs font-medium text-ink">
        <ShieldCheck className="h-3.5 w-3.5 text-sage" /> Devolução da caução — você devolve direto ao morador; a plataforma só registra
      </p>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="text-xs text-muted">
          Valor devolvido (caução: {formatBRL(caucaoConfirmada)})
          <CampoReais semPrefixo centavos value={valor === "" ? null : Number(valor)} onChange={(v) => setValor(v == null ? "" : String(v))} className={input} />
        </label>
        <label className="text-xs text-muted">
          Data
          <CampoData value={data} onChange={(e) => setData(e.target.value)} className={input} />
        </label>
        <label className="text-xs text-muted">
          Como
          <select value={meio} onChange={(e) => setMeio(e.target.value)} className={input}>
            <option value="pix">Pix</option>
            <option value="transferencia">Transferência</option>
            <option value="dinheiro">Dinheiro</option>
            <option value="outro">Outro</option>
          </select>
        </label>
      </div>
      {Number(valor) < caucaoConfirmada && <p className="mt-2 text-[11px] text-amber-800">Com desconto, explique os motivos ao morador (com fotos da vistoria) pela conversa antes de registrar.</p>}
      {/* §39(3): cada valor descontado aponta para um item da vistoria de saída (com foto); sem item, não há desconto. */}
      {valor !== "" && Number(valor) < caucaoConfirmada && (
        <div className="mt-2 rounded-lg border border-sage-200 p-2" data-testid="devolucao-itens-desconto">
          <p className="text-xs font-medium text-ink">{TITULO_DOS_ITENS_DO_DESCONTO}</p>
          {itensDaSaida == null ? (
            <p className="mt-1 text-[11px] text-red-600">{LEITURA_DA_VISTORIA_FALHOU}</p>
          ) : itensDaSaida.filter((i) => i.temFoto).length === 0 ? (
            <p className="mt-1 text-[11px] text-amber-800">{SEM_ITENS_COM_FOTO}</p>
          ) : (
            <>
              {itensDaSaida
                .filter((i) => i.temFoto)
                .map((i) => (
                  <label key={i.id} className="mt-1 grid grid-cols-[1fr_8rem] items-center gap-2 text-xs text-muted" data-testid="devolucao-item-desconto">
                    <span>
                      {i.comodo} — {i.descricao}
                    </span>
                    <CampoReais semPrefixo centavos value={descontos[i.id] ?? null} onChange={(v) => setDescontos((d) => ({ ...d, [i.id]: v }))} className={input} />
                  </label>
                ))}
              <p className="mt-1 text-[11px] text-muted" data-testid="devolucao-itens-soma">
                {linhaDaSomaDosItens({ caucaoTotal: caucaoConfirmada, valor: Number(valor), itens: Object.values(descontos) })}
              </p>
            </>
          )}
        </div>
      )}
      {erro && <p className="mt-2 text-xs text-red-600">{erro}</p>}
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="ghost" size="sm" disabled={salvando} onClick={() => setAberto(false)}>
          Cancelar
        </Button>
        <Button
          variant="gold"
          size="sm"
          disabled={salvando}
          onClick={async () => {
            setSalvando(true);
            setErro(null);
            const comDesconto = Number(valor) < caucaoConfirmada;
            const itensDoDesconto = comDesconto ? Object.entries(descontos).filter(([, v]) => v != null && v > 0).map(([itemId, v]) => ({ itemId, valor: Number(v) })) : [];
            const r = await registrarDevolucaoCaucao({ contratoId, valorDevolvido: Number(valor), dataDevolucao: data, meio, itens: itensDoDesconto }).catch(() => ({ ok: false as const, error: "Falha de conexão." }));
            setSalvando(false);
            if (!r.ok) return setErro(r.error);
            setAberto(false);
            router.refresh();
          }}
        >
          {salvando ? "Registrando…" : "Registrar devolução"}
        </Button>
      </div>
    </div>
  );
}

/** Inquilino: confirma (ou contesta) a devolução registrada pelo proprietário. */
export function DevolucaoCaucaoInquilino({ acerto, itens = null }: { acerto: AcertoView | null; itens?: DevolucaoNosItensView | null }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [contestando, setContestando] = useState(false);
  const [motivo, setMotivo] = useState("");
  if (itens?.semDevolucao) return <EncerradaSemDevolucao origem={itens.semDevolucao} acerto={acerto} />;
  if (!acerto) return itens ? <EstadoDaDevolucaoNosItens view={itens} /> : null;
  if (acerto.status !== "aguardando_confirmacao") {
    return (
      <div className="mt-3" data-testid="devolucao-caucao">
        <p className="text-xs text-muted">
          Caução: {formatBRL(acerto.valorDevolvido)} de {formatBRL(acerto.caucaoTotal)} — {rotulo(acerto) || statusHumano(acerto.status)}.
        </p>
        <LinkDoComprovante acerto={acerto} />
        {itens && <EstadoDaDevolucaoNosItens view={itens} />}
      </div>
    );
  }
  const responder = async (r: "confirmar" | "contestar") => {
    setOcupado(true);
    setErro(null);
    const res = await responderDevolucaoCaucao(acerto.id, r, motivo).catch(() => ({ ok: false as const, error: "Falha de conexão." }));
    setOcupado(false);
    if (!res.ok) return setErro(res.error);
    router.refresh();
  };
  return (
    <div className="mt-3 rounded-xl border border-champagne bg-champagne/10 p-3 text-sm" data-testid="devolucao-caucao">
      <p className="text-ink">
        O proprietário registrou a devolução de <strong>{formatBRL(acerto.valorDevolvido)}</strong> da caução de {formatBRL(acerto.caucaoTotal)}, em {dataBR(acerto.dataDevolucao)}. Você recebeu?
      </p>
      {acerto.prazoRespostaAte && (
        <p className="mt-1 text-xs text-muted" data-testid="devolucao-prazo">
          {/* Texto aprovado (ORDEM-DUET 1359): a hora sai do mesmo relógio do aviso e da rotina (M13). */}
          Responda até {horaAnunciada(new Date(acerto.prazoRespostaAte))}. Sem resposta, a devolução vale como confirmada.
        </p>
      )}
      <LinkDoComprovante acerto={acerto} />
      {itens && abertoDepoisDaEspera(itens) != null && <p className="mt-1 text-xs text-muted" data-testid="devolucao-parcial">{linhaDaDevolucaoParcial({ aberto: abertoDepoisDaEspera(itens)! })}</p>}
      {/* E1261 PR 4 (10.1; V7): no regime dos itens, a linha da fronteira fica fixa acima dos botões. */}
      {itens && <p className="mt-2 text-xs text-muted" data-testid="devolucao-fronteira">{LINHA_DA_FRONTEIRA}</p>}
      {contestando && (
        <label className="mt-2 block text-xs text-muted">
          {/* E1248 (decisão 12; texto aprovado, ORDEM-DUET 1359): o campo do motivo; a regra dos 5 letras fica na recusa. */}
          O que aconteceu? Isso vai para a equipe da Viva.
          <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={MOTIVO_MAXIMO} rows={2} className={input} data-testid="devolucao-motivo" />
        </label>
      )}
      {erro && <p className="mt-2 text-xs text-red-600">{erro}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {!contestando && (
          <Button size="sm" variant="secondary" disabled={ocupado} onClick={() => responder("confirmar")}>
            <Check className="h-4 w-4" /> Sim, recebi
          </Button>
        )}
        <Button size="sm" variant="outline" disabled={ocupado} onClick={() => (contestando ? responder("contestar") : setContestando(true))}>
          {contestando ? "Enviar a contestação" : itens ? BOTAO_NAO_RECEBI : "Não recebi / discordo"}
        </Button>
        {contestando && (
          <Button size="sm" variant="ghost" disabled={ocupado} onClick={() => setContestando(false)}>
            Cancelar
          </Button>
        )}
      </div>
      <p className="mt-2 text-[11px] text-muted">Confirmando, sai o termo de devolução em PDF para os dois.</p>
    </div>
  );
}

const FORMA: Record<string, string> = { pix: "Pix", boleto: "boleto", transferencia: "transferência", dinheiro: "dinheiro", outro: "outra forma" };

/** Inquilino: confirma os pagamentos que o proprietário registrou → recibo/comprovante. */
export function ConfirmarPagamentos({ pagamentos, anulados = [] }: { pagamentos: PagamentoView[]; anulados?: AnuladoAntesDaConfirmacao[] }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const pendentes = pagamentos.filter((p) => !p.confirmado);
  if (pendentes.length === 0 && anulados.length === 0) return null;
  return (
    <div className="mt-4 border-t border-sage-200 pt-3" data-testid="confirmar-pagamentos">
      <p className="mb-2 text-xs font-semibold uppercase text-muted">Pagamentos para confirmar</p>
      <ul className="space-y-2">
        {pendentes.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-ink">
              {p.rotulo} · pago em {dataBR(p.dataPagamento)}, por {FORMA[p.forma] ?? p.forma}
              {/* E1072: o que o registro cobre além do aluguel, para o morador confirmar o total que pagou. */}
              {p.componentes && textoComponentes(p.componentes) && (
                <span className="block text-xs text-muted" data-testid="pagamento-componentes">
                  Este registro: {textoComponentes(p.componentes)}.
                </span>
              )}
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={ocupado === p.id}
              onClick={async () => {
                setOcupado(p.id);
                setErro(null);
                const r = await confirmarPagamento(p.id).catch(() => ({ ok: false, error: "Falha de conexão." }));
                setOcupado(null);
                if (!r.ok) return setErro(r.error ?? "Não foi possível confirmar.");
                router.refresh();
              }}
            >
              <Check className="h-4 w-4" /> Confirmar
            </Button>
          </li>
        ))}
        {/* E1241: o registro que o dono anulou antes de o morador confirmar — só a linha e o selo. */}
        {anulados.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-2 text-sm text-muted" data-testid="pagamento-anulado-pendente">
            {a.rotulo}
            <span className="rounded-full bg-red-50 px-2 py-1 text-xs font-semibold text-red-700">{textoDoSeloAnulado(a.motivo)}</span>
          </li>
        ))}
      </ul>
      {erro && <p className="mt-2 text-xs text-red-600">{erro}</p>}
      <p className="mt-2 text-[11px] text-muted">Confirme só o que você realmente pagou. Ao confirmar, o recibo em PDF fica disponível aqui e vai por e-mail para você e para o proprietário.</p>
    </div>
  );
}
