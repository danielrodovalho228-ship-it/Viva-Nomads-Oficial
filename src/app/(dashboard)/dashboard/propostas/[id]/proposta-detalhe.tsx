"use client";

import { FichaPetCandidatura } from "@/components/pets/ficha-pet-candidatura";
import { SeloLinkedin } from "@/components/confianca/selo-linkedin";
import { SeloVinculo } from "@/components/confianca/selo-vinculo";
import { CampoReais } from "@/components/ui/campo-reais";
import { useState } from "react";
import Link from "@/components/ui/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Clock, Download, Loader2, Repeat, X } from "lucide-react";
import { PageTitle, Panel } from "@/components/dashboard/primitives";
import { Button, ButtonLink } from "@/components/ui/button";
import { CampoData } from "@/components/ui/campo-data";
import { StatusChip } from "@/components/propostas/status-chip";
import { reabrirPreAceitacao, responderProposta, type PropostaView, type VersaoView } from "@/lib/data/propostas-actions";
import { FORMA_PAGAMENTO_DONO_ATIVA } from "@/lib/flags";
import { ROTULO_FORMA, formasPermitidas, textoFormaFinal, validarFormaNaProposta } from "@/lib/pagamento-forma/regras";
import {
  aplicarContraproposta,
  calcularTotais,
  diferencas,
  estaAberta,
  fraseMaisTempo,
  mesesParaFicarMaisTempo,
  MOTIVOS_RECUSA,
  AJUDA_VALOR_CONTRAPROPOSTA,
  TEXTO_ULTIMA_RODADA,
  TEXTO_RODADAS_ESGOTADAS,
  tetoDeRodadasAtingido,
  ehUltimaRodada,
  rotuloRodada,
  type Mudancas,
  diasDosTermos,
} from "@/lib/propostas/regras";
import { rotuloTaxaServico } from "@/lib/cobranca/regra";
import { caucaoDaProposta, rotuloCaucaoDaProposta } from "@/lib/propostas/caucao-da-proposta";
import { CAUCAO_FRASE } from "@/lib/faixas";
import { cn, dataBR, formatBRL, hojeBR } from "@/lib/utils";
import { AJUDA_CONTAS_FIXAS, formatBRLExato, precoDaProposta, ROTULO_CONTAS_FIXAS, ROTULO_MENSAL, ROTULO_TOTAL_CONTRATO, ROTULO_TOTAL_MES } from "@/lib/precos";
import { contaDoPrimeiroPagamento, primeiroPagamentoDaEstadia } from "@/lib/pagamento-componentes";
import { resumoContratoEmDias } from "@/lib/contrato-blocos";
import { TEXTO_ENCERRADA, TEXTO_ENCERRADA_DONO, TEXTO_PERDEU_A_VEZ, TEXTO_PERDEU_A_VEZ_DONO } from "@/lib/propostas/pre-aceitacao";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import { listaDePropostasDoPapel } from "@/lib/propostas/lista-do-papel";
import { estadiaDaProposta } from "@/lib/propostas/estadia-da-proposta";
import { NotaDiasUteis } from "@/components/ui/nota-dias-uteis";
import { CONTATO_NUNCA_TROCADO } from "@/config/textos-regulados";
import {
  TEXTO_AO_ACEITAR,
  TEXTO_EXPIRADA_DONO,
  TEXTO_REENVIAR,
  hrefReenviar,
  linhaDaVersao,
  pilulaDoPrazo,
  resumoDoAceite,
  tituloDaProposta,
} from "@/lib/propostas/telas-proposta";

/** PROP-2: o preço da versão pela fonte única (rótulos e conta aberta). */
const precoDaVersao = (v: VersaoView) => precoDaProposta({ ...v.termos, valorMensal: v.totais.valorMensal });
// E1072: na estadia em dias, o 1º pagamento é o 1º bloco inteiro (valor do bloco + contas do período + limpeza de
// preparação), a mesma conta do Fechamento e do registro do bloco. Em meses inteiros, o 1º mês com tudo + a limpeza.
const estadiaDaVersao = (v: VersaoView) => {
  const dias = diasDosTermos(v.termos);
  const blocos = dias > 0 && v.totais.valorMensal > 0 ? resumoContratoEmDias(dias, v.totais.valorMensal, 0).blocos : [];
  return { dias, preco: precoDaVersao(v), blocos, comProposta: true };
};
const primeiroPagamentoDaVersao = (v: VersaoView) => primeiroPagamentoDaEstadia(estadiaDaVersao(v));

const quem = (a: "owner" | "tenant") => (a === "owner" ? "Proprietário" : "Interessado");

function Linha({ rotulo, valor, forte, ajuda }: { rotulo: string; valor: string; forte?: boolean; ajuda?: string }) {
  return (
    <div className="flex justify-between gap-3 py-1">
      <dt className="text-muted">
        {rotulo}
        {ajuda && <span className="mt-1 block text-[13px] text-muted">{ajuda}</span>}
      </dt>
      <dd className={cn("text-right text-ink", forte && "font-semibold")}>{valor}</dd>
    </div>
  );
}

/**
 * E601: a caução da proposta, para as duas partes, pela mesma função do formulário do dono (caucaoDaProposta). A
 * moradora vê o mesmo valor que o dono viu ao montar a proposta. E1061: é o número do contrato, da estadia toda.
 */
function LinhaCaucao({ v }: { v: VersaoView }) {
  const caucao = caucaoDaProposta(v.termos, v.totais.valorMensal);
  if (!caucao) return null;
  return (
    <div className="mt-2 border-t border-sage-200 pt-2" data-testid="proposta-caucao">
      <Linha rotulo={rotuloCaucaoDaProposta(caucao)} valor={formatBRLExato(caucao.valor)} />
      {caucao.blocos > 1 && (
        <p className="text-right text-xs text-muted" data-testid="proposta-caucao-blocos">
          {formatBRLExato(caucao.primeiroBloco)} no 1º bloco; o restante nos blocos seguintes.
        </p>
      )}
      <p className="text-right text-xs text-muted">{CAUCAO_FRASE}</p>
    </div>
  );
}

/** Os valores da versão, como a moradora os vê. Exportado para a prévia da montagem (tela 14): a prévia é esta mesma tela. */
export function Valores({ v }: { v: VersaoView }) {
  const t = v.termos;
  const desconto = t.descontoPct + t.descontoEstadiaPct;
  const preco = precoDaVersao(v);
  // E600: a estadia em DIAS (não "Meses") e a data de saída, a mesma do formulário e do e-mail.
  const estadia = estadiaDaProposta(t);
  return (
    <dl className="text-sm">
      <Linha rotulo={ROTULO_MENSAL} valor={`${formatBRL(preco.mensal)}${desconto > 0 || t.descontoValor > 0 ? ` (de ${formatBRL(t.valorBase)})` : ""}`} forte />
      {t.descontoEstadiaPct > 0 && <Linha rotulo="Desconto de estadia longa" valor={`${String(t.descontoEstadiaPct).replace(".", ",")}%`} />}
      {(t.descontoPct > 0 || t.descontoValor > 0) && (
        <Linha
          rotulo={`Desconto${t.motivoDesconto ? ` (${t.motivoDesconto.toLowerCase()})` : ""}`}
          valor={t.descontoPct > 0 ? `${String(t.descontoPct).replace(".", ",")}%` : `${formatBRL(t.descontoValor)}/mês`}
        />
      )}
      <div data-testid="proposta-estadia">
        <Linha rotulo="Estadia" valor={estadia.rotulo} />
      </div>
      <Linha rotulo="Entrada" valor={dataBR(t.dataEntrada)} />
      {estadia.saida && (
        <div data-testid="proposta-saida">
          <Linha rotulo="Saída" valor={dataBR(estadia.saida)} />
        </div>
      )}
      {t.condominio > 0 && <Linha rotulo="Condomínio" valor={`${formatBRL(t.condominio)}/mês`} />}
      {t.consumo > 0 && <Linha rotulo={ROTULO_CONTAS_FIXAS} ajuda={AJUDA_CONTAS_FIXAS} valor={`${formatBRL(t.consumo)}/mês`} />}
      {t.limpezasMes > 0 && <Linha rotulo={`Limpezas (${t.limpezasMes}/mês)`} valor={`${formatBRL(t.limpezasMes * t.valorLimpeza)}/mês`} />}
      {t.taxaPet > 0 && <Linha rotulo="Taxa pet" valor={`${formatBRL(t.taxaPet)}/mês`} />}
      {t.limpezaUnica > 0 && <Linha rotulo="Limpeza de preparação (única)" valor={formatBRL(t.limpezaUnica)} />}
      <div className="mt-2 border-t border-sage-200 pt-2">
        {/* E600: os totais com centavos, sem arredondar — o mesmo número que fecha a conta aberta abaixo. */}
        <Linha rotulo={ROTULO_TOTAL_MES} valor={formatBRLExato(preco.totalPorMes)} forte />
        <div data-testid="proposta-total-contrato">
          <Linha rotulo={ROTULO_TOTAL_CONTRATO} valor={formatBRLExato(preco.totalContrato ?? 0)} forte />
        </div>
        {/* E178: o 1º pagamento explícito, a mesma conta do Fechamento (E1072: em dias, o 1º bloco inteiro). */}
        <div data-testid="proposta-primeiro-pagamento">
          <Linha rotulo="1º pagamento" valor={formatBRLExato(primeiroPagamentoDaVersao(v))} forte />
        </div>
        {contaDoPrimeiroPagamento(estadiaDaVersao(v)) && (
          <p className="mt-1 text-right text-xs text-muted" data-testid="proposta-primeiro-pagamento-conta">
            1º bloco, pelos dias da estadia: {contaDoPrimeiroPagamento(estadiaDaVersao(v))}.
          </p>
        )}
        {preco.conta && (
          <p className="mt-1 text-right text-xs text-muted" data-testid="proposta-conta">
            {preco.conta}
          </p>
        )}
      </div>
      <LinhaCaucao v={v} />
    </dl>
  );
}

/** Conversa protegida (telas 3, 10 e 12): a mesma conversa das Mensagens, sem canal novo. */
export const TEXTO_CONVERSA_PROTEGIDA = `Conversa protegida, para os dois lados: ${CONTATO_NUNCA_TROCADO}. A conversa fica toda dentro da Viva.`;

/**
 * Proposta e contrato, fatia 1 (tela 4): o aceite passa por um resumo antes de valer — casa, período, total por mês e o
 * que se paga na entrada (o 1º pagamento + a caução). O botão de confirmar é o único que aceita.
 */
export function ConfirmarAceite({ v, casa, papel, enviando, onConfirmar, onVoltar }: { v: VersaoView; casa: string; papel: "owner" | "tenant"; enviando: boolean; onConfirmar: () => void; onVoltar: () => void }) {
  const preco = precoDaVersao(v);
  const caucao = caucaoDaProposta(v.termos, v.totais.valorMensal);
  const r = resumoDoAceite({ totalPorMes: preco.totalPorMes, primeiroPagamento: primeiroPagamentoDaVersao(v), caucao: caucao?.valor ?? null });
  return (
    <div className="mt-4 space-y-3" data-testid="proposta-confirmar-aceite-painel">
      <p className="font-semibold text-ink">Confirmar o aceite</p>
      <p className="text-sm text-muted">Leia o resumo. É isto que entra no contrato.</p>
      <dl className="rounded-lg border border-sage-200 p-3 text-sm" data-testid="proposta-resumo-aceite">
        <Linha rotulo="Casa" valor={casa} />
        <Linha rotulo="Período" valor={estadiaDaProposta(v.termos).rotulo} />
        <Linha rotulo={ROTULO_TOTAL_MES} valor={formatBRLExato(r.totalPorMes)} forte />
        <div data-testid="proposta-resumo-entrada">
          <Linha rotulo="Na entrada" valor={r.caucao ? `${formatBRLExato(r.naEntrada)} + caução ${formatBRLExato(r.caucao)}` : formatBRLExato(r.naEntrada)} forte />
        </div>
      </dl>
      <p className="text-[13px] text-muted">Na entrada paga-se o 1º pagamento (com a limpeza de preparo){r.caucao ? ", mais a caução" : ""}.</p>
      <p className="rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900" data-testid="proposta-ao-aceitar">{TEXTO_AO_ACEITAR}</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onConfirmar} disabled={enviando} data-testid="proposta-confirmar-aceite">
          <Check className="h-4 w-4" /> {papel === "owner" ? "Aceitar a contraproposta" : "Confirmar o aceite"}
        </Button>
        <Button variant="ghost" onClick={onVoltar} disabled={enviando} data-testid="proposta-voltar-do-aceite">
          Voltar à proposta
        </Button>
      </div>
    </div>
  );
}

/**
 * Detalhe e resposta da proposta (prompt 17). Aceitar, recusar com motivo ou contrapropor — só os itens que o
 * proprietário liberou, até 3 versões no total. O resumo do que mudou aparece antes de enviar; abaixo do mínimo
 * privado, o servidor devolve só a próxima centena ("tente a partir de…").
 */
export function PropostaDetalhe({ p }: { p: PropostaView }) {
  const router = useRouter();
  // E536: "ver todas" leva à lista do papel de quem vê (morador fica na área dele).
  const lista = listaDePropostasDoPapel(p.papel);
  const [modo, setModo] = useState<"nada" | "recusar" | "contrapropor" | "confirmar">("nada");
  const [motivo, setMotivo] = useState("");
  const [textoRecusa, setTextoRecusa] = useState("");
  const [mud, setMud] = useState<Mudancas & { formaPagamento?: "bloco" | "mensal" | null }>({});
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  async function reabrir() {
    setErro(null);
    setEnviando(true);
    const res = await semQuedaDeRede(reabrirPreAceitacao(p.id));
    setEnviando(false);
    if (!res.ok) return setErro(res.error);
    router.refresh();
  }

  const atual = p.atual;
  // Proposta e contrato, fatia 1: o título da tela e a pílula do prazo (telas 2, 3 e 11).
  const aberta = estaAberta(p.status);
  const titulo = tituloDaProposta({ papel: p.papel, vez: p.vez, aberta, versao: atual.versao, outraParte: p.outraParte });
  // A hora da abertura da tela (estável entre renderizações; a página volta a ler ao responder).
  const [agoraMs] = useState(() => Date.now());
  const pilula = aberta ? pilulaDoPrazo({ validaAte: p.validaAte, agoraMs, minhaVez: p.vez === p.papel }) : null;
  // A contraproposta recebida (tela 11): o que era a proposta anterior, de quem agora responde.
  const anterior = p.versoes.length > 1 ? p.versoes[p.versoes.length - 2] : null;
  const libera = (item: string) => p.itensLiberados.includes(item);
  const nova = aplicarContraproposta(atual.termos, mud, p.descontos);
  const mudou = diferencas(atual.termos, nova);
  const totNova = calcularTotais(nova);
  const maisTempo = libera("meses") ? mesesParaFicarMaisTempo(nova.meses, p.limites.mesesMax, p.descontos) : null;
  const meses = Array.from({ length: p.limites.mesesMax - p.limites.mesesMin + 1 }, (_, i) => p.limites.mesesMin + i);

  async function enviar(r: Parameters<typeof responderProposta>[1]) {
    setErro(null);
    // O aviso de "tente a partir de…" é da tentativa anterior: some ao reenviar (complemento do prompt 27, parte B).
    setAviso(null);
    setEnviando(true);
    const res = await semQuedaDeRede(responderProposta(p.id, r));
    setEnviando(false);
    if (!res.ok) {
      setErro(res.error);
      if ("aviso" in res && res.aviso) setAviso(res.aviso);
      return;
    }
    if ("fechamentoUrl" in res && res.fechamentoUrl) return router.push(res.fechamentoUrl);
    setModo("nada");
    setMud({});
    setAviso(null);
    router.refresh();
  }

  return (
    <>
      <PageTitle
        title={`Proposta ${p.registro?.numero ?? p.numero}`}
        subtitle={`${p.imovel.titulo} · ${p.papel === "owner" ? "Interessado" : "Proprietário"}: ${p.outraParte}`}
        action={
          <Button variant="secondary" size="sm" onClick={() => window.print()} data-testid="proposta-pdf">
            <Download className="h-4 w-4" /> Baixar PDF
          </Button>
        }
      />

      {/* Prompt 56 (D4): as duas partes pelo nome completo, sem CPF/CNPJ; e o caminho da conferência da versão vigente. */}
      <p className="-mt-2 mb-4 text-sm text-muted" data-testid="proposta-partes">
        Proprietário: <span className="font-medium text-ink">{p.partes.proprietario}</span> · Interessado:{" "}
        <span className="font-medium text-ink">{p.partes.interessado}</span>
        {p.outraParteLinkedin && <SeloLinkedin className="ml-2" />}
        {p.outraParteVinculo && <SeloVinculo dominio={p.outraParteVinculo} className="ml-2" />}
      </p>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-4">
          {/* Ficha do pet da candidatura: só para o dono (o servidor confere a candidatura). */}
          {p.papel === "owner" && <FichaPetCandidatura alvo={{ leadId: p.leadId }} className="rounded-xl border border-sage-200 bg-white p-3" />}
          {(titulo || pilula) && (
            <div data-testid="proposta-cabeca-tela">
              {titulo && <p className="font-title text-xl font-semibold text-ink" data-testid="proposta-titulo-tela">{titulo}</p>}
              {pilula && (
                <span className="mt-2 inline-block rounded-full border border-dashed border-sage-200 px-3 py-1 text-xs font-semibold text-forest" data-testid="proposta-prazo-pilula" suppressHydrationWarning>
                  {pilula}
                </span>
              )}
            </div>
          )}
          <Panel data-testid="proposta-atual">
            <p className="mb-2 font-semibold text-ink" data-testid="proposta-tudo-a-vista">
              {p.papel === "tenant" ? "Quanto fica, tudo à vista" : p.vez === "owner" && aberta && atual.autor === "tenant" ? "A oferta" : "O que foi proposto"}
            </p>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink">
                Versão {atual.versao} · {quem(atual.autor)}
              </p>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-medium text-ink" data-testid="proposta-rodada">
                  {rotuloRodada(atual.versao)}
                </span>
                <StatusChip status={p.status} />
              </div>
            </div>
            {ehUltimaRodada(atual.versao, estaAberta(p.status)) && (
              <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800" data-testid="proposta-ultima-rodada">
                {TEXTO_ULTIMA_RODADA}
              </p>
            )}
            {tetoDeRodadasAtingido(atual.versao, estaAberta(p.status)) && (
              <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800" data-testid="proposta-teto-rodadas">
                {TEXTO_RODADAS_ESGOTADAS}
              </p>
            )}
            <Valores v={atual} />
            {anterior && aberta && p.vez === p.papel && atual.autor !== p.papel && anterior.autor === p.papel && (
              <p className="mt-2 rounded-lg bg-surface-2 px-3 py-2 text-[13px] text-ink" data-testid="proposta-anterior">
                A sua proposta era {linhaDaVersao({ totalPorMes: precoDaVersao(anterior).totalPorMes, periodo: estadiaDaProposta(anterior.termos).rotulo }, formatBRLExato)}.
              </p>
            )}
            {atual.mensagem && <p className="mt-3 rounded-lg bg-surface-2 px-3 py-2 text-sm text-ink" data-testid="proposta-mensagem">“{atual.mensagem}”</p>}
            {/* E315 (QA 31/10): a validade aparece sempre no detalhe, com o mesmo rótulo da lista ("Validade: dd/mm/aaaa"),
                inclusive depois de aceita, recusada ou expirada — antes só aparecia com a proposta em aberto. */}
            {FORMA_PAGAMENTO_DONO_ATIVA && atual.termos.formaPagamento && (
              <div className="mt-3 rounded-lg border border-sage-200 p-3 text-sm" data-testid="proposta-forma-final">
                <p className="font-semibold text-ink">{textoFormaFinal(atual.termos.formaPagamento, atual.totais.dias).titulo}</p>
                {textoFormaFinal(atual.termos.formaPagamento, atual.totais.dias).linhas.map((l) => (
                  <p key={l} className="mt-1 text-ink">{l}</p>
                ))}
                <p className="mt-1 text-[13px] text-muted">{textoFormaFinal(atual.termos.formaPagamento, atual.totais.dias).nota}</p>
              </div>
            )}
            {p.validaAte && (
              <p className="mt-3 flex items-center gap-2 text-[13px] text-muted" data-testid="proposta-validade">
                <Clock className="h-3.5 w-3.5" aria-hidden /> Validade: {dataBR(p.validaAte)}
                {p.vistoEm && p.papel === "owner" ? ` · vista em ${dataBR(p.vistoEm)}` : ""}
              </p>
            )}
            {p.recusa && (
              <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" data-testid="proposta-recusa">
                Recusada por {quem(p.recusa.por).toLowerCase()}. Motivo: {p.recusa.motivo}.{p.recusa.texto ? ` ${p.recusa.texto}` : ""}
              </p>
            )}
            {p.status === "expirada" && (
              <p className="mt-3 rounded-lg bg-surface-2 px-3 py-2 text-sm text-muted" data-testid="proposta-expirada">
                {p.papel === "owner" ? TEXTO_EXPIRADA_DONO : "A validade passou e esta proposta expirou. Para seguir, o proprietário envia uma nova."}
              </p>
            )}
            {p.status === "expirada" && p.papel === "owner" && (
              <div className="mt-3 space-y-2" data-testid="proposta-reenviar-bloco">
                <ButtonLink href={hrefReenviar({ leadId: p.leadId, propostaId: p.id })} className="w-full" data-testid="proposta-reenviar">
                  Reenviar a proposta
                </ButtonLink>
                <p className="text-[13px] text-muted">{TEXTO_REENVIAR}</p>
              </div>
            )}
          </Panel>

          {p.podeResponder && (
            <Panel title="Sua resposta" data-testid="proposta-acoes">
              <div className="flex flex-wrap gap-2">
                {/* Fatia 1 (tela 4): "Aceitar" abre o resumo; só o botão de confirmar aceita. */}
                <Button onClick={() => setModo(modo === "confirmar" ? "nada" : "confirmar")} disabled={enviando} data-testid="proposta-aceitar">
                  <Check className="h-4 w-4" /> {p.papel === "owner" ? "Aceitar a contraproposta" : "Aceitar a proposta"}
                </Button>
                {!p.bloqueioContraproposta && (
                  <Button variant="secondary" onClick={() => setModo(modo === "contrapropor" ? "nada" : "contrapropor")} data-testid="proposta-contrapropor">
                    <Repeat className="h-4 w-4" /> Contrapropor
                  </Button>
                )}
                <Button variant="ghost" onClick={() => setModo(modo === "recusar" ? "nada" : "recusar")} data-testid="proposta-recusar">
                  <X className="h-4 w-4" /> Recusar
                </Button>
              </div>
              {p.bloqueioContraproposta && p.bloqueioContraproposta !== TEXTO_RODADAS_ESGOTADAS && p.papel === "tenant" && <p className="mt-2 text-[13px] text-muted">{p.bloqueioContraproposta}</p>}

              {modo === "confirmar" && (
                <ConfirmarAceite v={atual} casa={p.imovel.titulo} papel={p.papel} enviando={enviando} onConfirmar={() => enviar({ acao: "aceitar" })} onVoltar={() => setModo("nada")} />
              )}

              {modo === "recusar" && (
                <div className="mt-4 space-y-3" data-testid="form-recusa">
                  <fieldset>
                    <legend className="mb-2 text-sm font-medium text-ink">Motivo</legend>
                    <div className="flex flex-wrap gap-2">
                      {MOTIVOS_RECUSA.map((m) => (
                        <label key={m.chave} className={cn("cursor-pointer rounded-full border px-3 py-2 text-sm", motivo === m.chave ? "border-forest bg-sage-100 text-forest" : "border-sage-200 text-ink")}>
                          <input type="radio" name="motivo" value={m.chave} className="sr-only" checked={motivo === m.chave} onChange={() => setMotivo(m.chave)} />
                          {m.rotulo}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <textarea rows={2} maxLength={500} className="input" placeholder="Quer explicar? (opcional)" value={textoRecusa} onChange={(e) => setTextoRecusa(e.target.value)} />
                  <Button variant="secondary" disabled={!motivo || enviando} onClick={() => enviar({ acao: "recusar", motivo, texto: textoRecusa || undefined })} data-testid="confirmar-recusa">
                    Confirmar recusa
                  </Button>
                </div>
              )}

              {modo === "contrapropor" && (
                <div className="mt-4 space-y-4" data-testid="form-contraproposta">
                  <div className="grid gap-3 sm:grid-cols-2 [&>*]:min-w-0">
                    {libera("valor_mensal") && (
                      <label className="block">
                        <span className="mb-2 block text-sm font-medium text-ink">Valor mensal (R$)</span>
                        <CampoReais
                          semPrefixo
                          value={mud.valorBase ?? atual.termos.valorBase}
                          onChange={(v) => {
                            setAviso(null);
                            setMud((m) => ({ ...m, valorBase: v ?? 0 }));
                          }}
                          testid="contra-valor"
                        />
                        {p.papel === "tenant" && (
                          <span className="mt-1 block text-[12px] text-muted" data-testid="contra-valor-ajuda">
                            {AJUDA_VALOR_CONTRAPROPOSTA}
                          </span>
                        )}
                      </label>
                    )}
                    {libera("meses") && (
                      <label className="block">
                        <span className="mb-2 block text-sm font-medium text-ink">Meses</span>
                        <select className="input" value={nova.meses} onChange={(e) => setMud((m) => ({ ...m, meses: Number(e.target.value) }))} data-testid="contra-meses">
                          {meses.map((m) => (
                            <option key={m} value={m}>
                              {m} {m === 1 ? "mês" : "meses"}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {libera("data_entrada") && (
                      <label className="block">
                        <span className="mb-2 block text-sm font-medium text-ink">Data de entrada</span>
                        <CampoData className="input" min={hojeBR()} value={nova.dataEntrada} onChange={(e) => setMud((m) => ({ ...m, dataEntrada: e.target.value }))} data-testid="contra-data" />
                      </label>
                    )}
                    {libera("limpeza") && (
                      <label className="block">
                        <span className="mb-2 block text-sm font-medium text-ink">Pacote de limpeza</span>
                        <select className="input" value={nova.limpezasMes} onChange={(e) => setMud((m) => ({ ...m, limpezasMes: Number(e.target.value) }))} data-testid="contra-limpezas">
                          {[0, 1, 2, 3, 4].map((n) => (
                            <option key={n} value={n}>
                              {n === 0 ? "Sem limpeza" : `${n} ${n === 1 ? "limpeza" : "limpezas"}/mês${atual.termos.valorLimpeza > 0 ? ` (${formatBRL(n * atual.termos.valorLimpeza)}/mês)` : ""}`}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {libera("taxa_pet") && (
                      <label className="block">
                        <span className="mb-2 block text-sm font-medium text-ink">Taxa pet (R$/mês)</span>
                        <CampoReais semPrefixo centavos value={mud.taxaPet ?? atual.termos.taxaPet} onChange={(v) => setMud((m) => ({ ...m, taxaPet: v ?? 0 }))} testid="contra-taxa-pet" />
                      </label>
                    )}
                  </div>
                  {maisTempo !== null && (
                    <button
                      type="button"
                      onClick={() => setMud((m) => ({ ...m, meses: maisTempo }))}
                      className="inline-flex items-center gap-2 rounded-full border border-forest px-3 py-2 text-sm font-medium text-forest hover:bg-sage-100"
                      data-testid="ficar-mais-tempo"
                    >
                      Vou ficar mais tempo <ArrowRight className="h-4 w-4" aria-hidden />
                    </button>
                  )}
                  {nova.meses !== atual.termos.meses && (
                    <p className="text-[13px] text-forest" data-testid="frase-mais-tempo">
                      {fraseMaisTempo(atual.termos, nova)}
                    </p>
                  )}
                  {FORMA_PAGAMENTO_DONO_ATIVA && (
                    <fieldset data-testid="contra-forma">
                      <legend className="mb-2 text-sm font-medium text-ink">Forma de pagamento</legend>
                      <div className="flex flex-wrap gap-2">
                        {(["bloco", "mensal"] as const).map((f) => {
                          const diasNova = nova.dias ?? nova.meses * 30;
                          const selecionada = (mud.formaPagamento ?? atual.termos.formaPagamento) === f;
                          // O dono pode propor a outra forma; o morador só pede a que o anúncio oferece. A lei vale para os dois.
                          const ok = validarFormaNaProposta({ forma: f, dias: diasNova, escolha: p.escolhaPagamento, quem: p.papel }).ok;
                          return (
                            <label key={f} className={`flex h-11 cursor-pointer items-center rounded-lg border px-4 text-sm font-semibold ${selecionada ? "border-forest bg-sage-100 text-forest" : "border-sage-200 bg-white text-ink"} ${ok ? "" : "opacity-50"}`}>
                              <input type="radio" name="contra-forma" className="sr-only" checked={selecionada} disabled={!ok} onChange={() => setMud((m) => ({ ...m, formaPagamento: f }))} data-testid={`contra-forma-${f}`} />
                              {ROTULO_FORMA[f]}
                              {!ok && f === "bloco" && diasNova >= 91 ? " (indisponível de 91 a 180 dias)" : ""}
                            </label>
                          );
                        })}
                      </div>
                      {p.papel === "tenant" && formasPermitidas(p.escolhaPagamento, nova.dias ?? nova.meses * 30).length === 0 && (
                        <p className="mt-1 text-[13px] text-muted">O proprietário ainda não definiu a forma para este período.</p>
                      )}
                    </fieldset>
                  )}
                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-ink">Mensagem curta (opcional)</span>
                    <textarea rows={2} maxLength={500} className="input" placeholder=" " value={mensagem} onChange={(e) => setMensagem(e.target.value)} data-testid="contra-mensagem" />
                  </label>
                  {mudou.length > 0 && (
                    <div className="rounded-lg border border-sage-200 p-3 text-sm" data-testid="resumo-mudancas">
                      <p className="mb-1 font-medium text-ink">O que muda</p>
                      <ul className="space-y-1">
                        {mudou.map((d) => (
                          <li key={d.campo}>
                            {d.rotulo}: <s className="text-muted">{d.antes}</s> → <strong>{d.depois}</strong>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-1 text-muted">
                        Novo {ROTULO_TOTAL_CONTRATO.toLowerCase()}: {precoDaProposta({ ...nova, valorMensal: totNova.valorMensal }).conta ?? formatBRL(totNova.totalContrato)}
                      </p>
                    </div>
                  )}
                  {aviso && (
                    <p className="text-[13px] text-amber-800" role="alert" data-testid="aviso-minimo">
                      {aviso}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={(mudou.length === 0 && !(FORMA_PAGAMENTO_DONO_ATIVA && mud.formaPagamento && mud.formaPagamento !== atual.termos.formaPagamento)) || enviando} onClick={() => enviar({ acao: "contrapropor", mudancas: mud, mensagem: mensagem || undefined })} data-testid="enviar-contraproposta">
                      {enviando ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" /> : null} Enviar contraproposta
                    </Button>
                    {aviso && (
                      <Button variant="secondary" disabled={enviando} onClick={() => enviar({ acao: "contrapropor", mudancas: mud, mensagem: mensagem || undefined, mesmoAbaixoDoMinimo: true })} data-testid="enviar-mesmo-assim">
                        Enviar mesmo assim
                      </Button>
                    )}
                  </div>
                </div>
              )}
              {erro && !aviso && (
                <p className="mt-3 text-[13px] text-red-600" role="alert" data-testid="resposta-erro">
                  {erro}
                </p>
              )}
            </Panel>
          )}

          {p.conversaUrl && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900" data-testid="proposta-conversa">
              <p>{TEXTO_CONVERSA_PROTEGIDA}</p>
              <Link href={p.conversaUrl} className="mt-2 inline-block font-semibold text-forest underline" data-testid="proposta-ver-conversa">
                {p.status === "expirada" ? `Falar com ${p.outraParte}` : p.podeResponder ? "Tirar dúvidas na conversa" : "Ver na conversa"}
              </Link>
            </div>
          )}

          {!p.podeResponder && estaAberta(p.status) && (
            <p className="rounded-xl bg-surface-2 px-4 py-3 text-sm text-muted" data-testid="aguardando">
              Aguardando a resposta {p.vez === "owner" ? "do proprietário" : "do interessado"}.
            </p>
          )}

          {p.versoes.length > 1 && (
            <Panel title="Histórico das versões" data-testid="historico-versoes">
              <div className={cn("grid gap-4", p.versoes.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3")}>
                {p.versoes.map((v) => (
                  <div key={v.versao} className="rounded-xl border border-sage-200 p-3" data-testid="versao">
                    <p className="text-xs font-semibold text-muted">
                      v{v.versao} · {quem(v.autor)} · {dataBR(v.criadaEm)}
                    </p>
                    <p className="mt-1 text-sm font-medium text-ink">
                      {ROTULO_MENSAL} {formatBRL(v.totais.valorMensal)} · {ROTULO_TOTAL_CONTRATO.toLowerCase()}: {precoDaVersao(v).conta}
                    </p>
                    {v.mudou.length > 0 && (
                      <ul className="mt-2 space-y-1 text-[13px]">
                        {v.mudou.map((d) => (
                          <li key={d.campo} className="text-ink">
                            {d.rotulo}: <s className="text-muted">{d.antes}</s> → <strong className="text-forest">{d.depois}</strong>
                          </li>
                        ))}
                      </ul>
                    )}
                    {v.mensagem && <p className="mt-2 text-[13px] text-muted">“{v.mensagem}”</p>}
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {p.taxa && (
            <Panel title="Só você vê" data-testid="proposta-taxa">
              <p className="text-sm text-ink">
                {rotuloTaxaServico(p.taxa.pct, p.taxa.valorMensal, p.taxa.meses, p.taxa.valor)}
                {p.taxa.congelada ? " (congelada no aceite)" : " (fixada no envio; não sobe depois)"}. Consumo, limpeza e taxa pet não entram na base.
              </p>
              {p.taxa.seAceitaHoje && (
                <p className="mt-2 text-sm font-medium text-forest" data-testid="proposta-taxa-se-aceita-hoje">
                  {p.taxa.seAceitaHoje}.
                </p>
              )}
              {p.taxa.caiu && (
                <p className="mt-2 text-sm font-medium text-forest" data-testid="proposta-taxa-caiu">
                  {p.taxa.caiu}.
                </p>
              )}
            </Panel>
          )}
          {p.preAceitacao && (
            <Panel title={p.preAceitacao.estado === "vigente" ? "Prazo para concluir o contrato" : p.preAceitacao.encerrada ? "Candidatura encerrada" : "Pré-aceitação encerrada"}>
              <div className="space-y-2 text-sm text-muted" data-testid="pre-aceitacao">
                {p.preAceitacao.estado === "vigente" && (
                  <p className="font-medium text-forest" data-testid="pre-aceitacao-prazo">
                    Termina em {p.preAceitacao.ateTexto}.
                  </p>
                )}
                {p.preAceitacao.estado === "expirada" && p.preAceitacao.donoAteTexto && p.papel === "owner" && (
                  <p className="font-medium text-forest" data-testid="pre-aceitacao-prazo-dono">
                    Seu prazo para decidir termina em {p.preAceitacao.donoAteTexto}.
                  </p>
                )}
                {p.preAceitacao.estado === "expirada" && p.preAceitacao.encerrada && (
                  <p data-testid="pre-aceitacao-encerrada">{p.papel === "owner" ? TEXTO_ENCERRADA_DONO : TEXTO_ENCERRADA}</p>
                )}
                {p.preAceitacao.estado === "expirada" && p.preAceitacao.perdeuACorrida && !p.preAceitacao.encerrada && (
                  <p data-testid="pre-aceitacao-perdeu">{p.papel === "owner" ? TEXTO_PERDEU_A_VEZ_DONO : TEXTO_PERDEU_A_VEZ}</p>
                )}
                {p.preAceitacao.contexto && !p.preAceitacao.encerrada && (
                  <>
                    <p data-testid="pre-aceitacao-contexto">{p.preAceitacao.contexto}</p>
                    {/* E1196: "Seu prazo de 1 dia útil…" vem com a nota do calendário único; os outros contextos ficam sem ela. */}
                    <NotaDiasUteis de={[p.preAceitacao.contexto]} />
                  </>
                )}
                <p data-testid="pre-aceitacao-corrida">{p.preAceitacao.regraCorrida}</p>
                <p data-testid="pre-aceitacao-sem-punicao">{p.preAceitacao.semPunicao}</p>
                <p data-testid="pre-aceitacao-taxa">{p.preAceitacao.taxaContinua}</p>
                {p.preAceitacao.estado === "expirada" && !p.preAceitacao.encerrada && (
                  <p data-testid="pre-aceitacao-reaberturas">
                    {p.preAceitacao.reaberturas < 2 ? `Reaberturas usadas: ${p.preAceitacao.reaberturas} de 2.` : "As 2 reaberturas já foram usadas."}
                  </p>
                )}
                {p.preAceitacao.estado === "expirada" && p.preAceitacao.podeReabrir && (
                  <Button type="button" onClick={reabrir} disabled={enviando} data-testid="pre-aceitacao-reabrir">
                    Reabrir por mais 72 horas
                  </Button>
                )}
              </div>
            </Panel>
          )}
          {p.fechamentoUrl && (
            <ButtonLink href={p.fechamentoUrl} className="w-full" data-testid="ir-fechamento">
              Seguir para o fechamento
            </ButtonLink>
          )}
          <p className="text-[12px] text-muted">
            A proposta é um documento, não uma cobrança: a Viva não recebe nem guarda valores. Contato só pela plataforma.{" "}
            <Link href={lista.href} className="underline" data-testid="proposta-ver-todas">
              {lista.rotulo}
            </Link>
          </p>
          {p.registro && (
            <p className="text-[12px] text-muted" data-testid="proposta-conferir">
              {p.registro.conferir}
            </p>
          )}
        </aside>
      </div>
    </>
  );
}
