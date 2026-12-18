"use client";

import { CampoReais } from "@/components/ui/campo-reais";
import { useRef, useState } from "react";
import Link from "@/components/ui/link";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { PageTitle, Panel } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { CampoData } from "@/components/ui/campo-data";
import { enviarProposta, type DadosMontagem } from "@/lib/data/propostas-actions";
import { calcularTotais, diasDosTermos, MOTIVOS_DESCONTO, VALIDADES_DIAS, validarTermos, type TermosProposta } from "@/lib/propostas/regras";
import { DIAS_MIN_ESTADIA, diasMaxEstadiaVigente, mesesCompletos, mesesDeReferencia } from "@/lib/estadia-em-dias";
import { AJUDA_CONTAS_FIXAS, formatBRLExato, periodoPorExtenso, precoDaProposta, ROTULO_CONTAS_FIXAS, rotuloTotalDaEstadia } from "@/lib/precos";
import { diasDaSelecao } from "@/lib/imovel/selecao-estadia";
import { descontoParaMeses } from "@/lib/anuncio/negociacao";
import { textoTaxaPainel } from "@/lib/cobranca/regra";
import { CAUCAO_FRASE } from "@/lib/faixas";
import { caucaoDaProposta, rotuloCaucaoDaProposta } from "@/lib/propostas/caucao-da-proposta";
import { dataBR, formatBRL, hojeBR } from "@/lib/utils";
import { MSG_ACAO_FALHOU, semQuedaDeRede } from "@/lib/erro-de-rede";
import { LINK_DOCUMENTO, MSG_DOCUMENTO } from "@/lib/documento-pessoa";
import { PreviaDaProposta } from "@/components/propostas/previa-da-proposta";
import { TEXTO_VALORES_NO_ACEITE, textoChegaNaConversa } from "@/lib/propostas/telas-proposta";

function Campo({ rotulo, ajuda, children }: { rotulo: string; ajuda?: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-2 block text-sm font-medium text-ink">{rotulo}</span>
      {children}
      {ajuda && <span className="mt-1 block text-[13px] text-muted">{ajuda}</span>}
    </label>
  );
}

/** Percentual do desconto (não é dinheiro): "6,5" → 6,5. Valores em R$ usam o CampoReais (lerReais). */
const numero = (v: string) => (v === "" ? 0 : Math.max(0, Number(v.replace(",", ".")) || 0));

/** "2026-12-01" + 43 dias → "2027-01-13" (sem fuso). "" se a entrada não for data. */
function somarDias(iso: string, dias: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !(dias > 0)) return "";
  return new Date(Date.parse(`${iso}T12:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Montagem da proposta (prompt 17): valores do anúncio já preenchidos e editáveis, desconto opcional (R$ ou %),
 * validade, total por mês e total do contrato na hora — a mesma conta que o servidor refaz ao gravar. A taxa de
 * serviço aparece só aqui (para o proprietário), nunca para o interessado.
 */
export function MontagemProposta({ dados }: { dados: DadosMontagem }) {
  const router = useRouter();
  const [t, setT] = useState<TermosProposta>(dados.termos);
  const [tipoDesconto, setTipoDesconto] = useState<"pct" | "valor">("pct");
  const [pessoas, setPessoas] = useState<string>("");
  const [validade, setValidade] = useState<number>(7);
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  // Proposta e contrato, fatia 1 (tela 14): o envio passa pela prévia "como a moradora vê".
  const [previa, setPrevia] = useState(false);

  // E562: a faixa de desconto conta os meses completos dos dias (a mesma regra do servidor).
  const termos: TermosProposta = { ...t, descontoEstadiaPct: descontoParaMeses(dados.negociacao.descontos, mesesCompletos(diasDosTermos(t))) };
  const tot = calcularTotais(termos);
  // E562 (telas): a estadia em DIAS exatos, da candidatura (entrada e saída). A saída é a entrada + os dias; mudar a
  // entrada leva a saída junto (os dias ficam), mudar a saída muda os dias.
  const diasEstadia = diasDosTermos(termos);
  const saida = somarDias(t.dataEntrada, diasEstadia);
  const preco = precoDaProposta({ ...termos, valorMensal: tot.valorMensal });
  // A caução do 1º bloco pela mesma regra do contrato (50% do bloco proporcional, blocos contados em dias).
  // E601: a mesma função que a proposta recebida usa (a moradora vê o mesmo valor).
  const caucao = caucaoDaProposta(termos, tot.valorMensal);
  const mudarDias = (dias: number) => setT((x) => ({ ...x, dias, meses: mesesDeReferencia(dias) }));
  const pessoasN = pessoas ? Number(pessoas) : null;
  const problema = validarTermos(termos, dados.limites, hojeBR(), pessoasN);
  const set = <K extends keyof TermosProposta>(k: K, v: TermosProposta[K]) => setT((x) => ({ ...x, [k]: v }));

  const avisoRef = useRef<HTMLDivElement>(null);
  function mostrarErro(texto: string) {
    setErro(texto);
    // O aviso fica ao lado do botão; rola para a vista (no celular o resumo fica embaixo).
    requestAnimationFrame(() => avisoRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }));
  }

  /** O formulário abre a prévia (tela 14) — as travas falam aqui, antes dela, sem chamar o servidor. */
  function abrirPrevia(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    // E582: sem o documento do dono, o portão fala aqui, no envio, sem chamar o servidor.
    if (!dados.documentoOk) return mostrarErro(MSG_DOCUMENTO.proposta);
    if (problema) return mostrarErro(problema);
    setPrevia(true);
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  }

  /** "Está certo, enviar", na prévia: o único caminho que grava a proposta. */
  async function enviar() {
    setErro(null);
    if (!dados.documentoOk) return mostrarErro(MSG_DOCUMENTO.proposta);
    if (problema) return mostrarErro(problema);
    setEnviando(true);
    const r = await semQuedaDeRede(enviarProposta({
      leadId: dados.leadId,
      valorBase: termos.valorBase,
      descontoPct: tipoDesconto === "pct" ? termos.descontoPct : 0,
      descontoValor: tipoDesconto === "valor" ? termos.descontoValor : 0,
      motivoDesconto: termos.descontoPct > 0 || termos.descontoValor > 0 ? termos.motivoDesconto : null,
      meses: termos.meses,
      // E562: os dias da candidatura (ou a saída que o dono ajustou) seguem para a proposta.
      dias: diasEstadia,
      dataEntrada: termos.dataEntrada,
      condominio: termos.condominio,
      consumo: termos.consumo,
      limpezasMes: termos.limpezasMes,
      valorLimpeza: termos.valorLimpeza,
      taxaPet: termos.taxaPet,
      limpezaUnica: termos.limpezaUnica,
      pessoas: pessoasN,
      validadeDias: validade,
      mensagem: mensagem || undefined,
    }));
    setEnviando(false);
    // E582: nenhum envio falha sem mensagem visível.
    if (!r.ok) return mostrarErro(r.error || MSG_ACAO_FALHOU);
    router.push(`/dashboard/propostas/${r.id}`);
  }

  const diasMin = Math.max(DIAS_MIN_ESTADIA, dados.limites.diasMin ?? dados.limites.mesesMin * 30);
  const diasMax = Math.min(diasMaxEstadiaVigente(), dados.limites.diasMax ?? dados.limites.mesesMax * 30);

  return (
    <>
      <PageTitle title="Nova proposta" subtitle={`Para ${dados.interessado} · ${dados.imovel.titulo}`} />
      {previa && (
        <div className="mb-6 max-w-2xl space-y-3">
          <PreviaDaProposta nome={dados.interessado} termos={termos} pessoas={pessoasN} enviando={enviando} onEnviar={enviar} onVoltar={() => setPrevia(false)} />
          {erro && (
            <p className="text-[13px] text-red-600" role="alert" data-testid="proposta-erro-previa">
              {erro}
            </p>
          )}
        </div>
      )}
      <form onSubmit={abrirPrevia} className={previa ? "hidden" : "grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]"} data-testid="montagem-proposta">
        <div className="space-y-4">
          {(dados.pedido.inicio || dados.pedido.ocupantes) && (
            <Panel title={`O pedido de ${dados.interessado}`} data-testid="proposta-pedido">
              <p className="text-sm text-ink">
                {dados.pedido.inicio && dados.pedido.fim ? `${dataBR(dados.pedido.inicio)} a ${dataBR(dados.pedido.fim)}` : dados.pedido.inicio ? `A partir de ${dataBR(dados.pedido.inicio)}` : null}
                {dados.pedido.inicio && dados.pedido.ocupantes ? " · " : null}
                {dados.pedido.ocupantes ? `${dados.pedido.ocupantes} ${dados.pedido.ocupantes === 1 ? "pessoa" : "pessoas"}` : null}
              </p>
              <p className="mt-1 text-[13px] text-muted">A proposta nasce deste pedido.</p>
            </Panel>
          )}
          <Panel title="Valores">
            <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
              <Campo rotulo="Valor mensal (R$)">
                <CampoReais semPrefixo centavos value={t.valorBase || null} onChange={(v) => set("valorBase", v ?? 0)} testid="proposta-valor" />
              </Campo>
              <Campo rotulo="Data de entrada">
                <CampoData className="input" value={t.dataEntrada} min={hojeBR()} onChange={(e) => set("dataEntrada", e.target.value)} data-testid="proposta-data" />
              </Campo>
              <Campo rotulo="Data de saída" ajuda={`Estadia de ${diasMin} a ${diasMax} dias, como no anúncio.`}>
                <CampoData
                  className="input"
                  value={saida}
                  min={somarDias(t.dataEntrada, 1) || hojeBR()}
                  onChange={(e) => {
                    const d = diasDaSelecao({ entrada: t.dataEntrada, saida: e.target.value });
                    if (d) mudarDias(d);
                  }}
                  data-testid="proposta-saida"
                />
              </Campo>
              <p className="text-sm text-ink sm:col-span-2" data-testid="proposta-dias">
                Estadia: <strong>{diasEstadia} dias</strong> ({periodoPorExtenso(diasEstadia)})
              </p>
              <Campo rotulo="Pessoas (opcional)" ajuda={dados.limites.capacidade ? `O imóvel recebe até ${dados.limites.capacidade}.` : undefined}>
                <input inputMode="numeric" className="input" placeholder=" " value={pessoas} onChange={(e) => setPessoas(e.target.value.replace(/\D/g, "").slice(0, 2))} />
              </Campo>
            </div>
          </Panel>

          <Panel title="Encargos e itens">
            <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
              <Campo rotulo="Condomínio (R$/mês)">
                <CampoReais semPrefixo centavos value={t.condominio || null} onChange={(v) => set("condominio", v ?? 0)} />
              </Campo>
              <Campo rotulo={ROTULO_CONTAS_FIXAS} ajuda={AJUDA_CONTAS_FIXAS}>
                <CampoReais semPrefixo centavos value={t.consumo || null} onChange={(v) => set("consumo", v ?? 0)} />
              </Campo>
              <Campo rotulo="Limpezas por mês">
                <select className="input" value={t.limpezasMes} onChange={(e) => set("limpezasMes", Number(e.target.value))}>
                  {[0, 1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n === 0 ? "Sem limpeza" : `${n} por mês`}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo rotulo="Valor de cada limpeza (R$)">
                <CampoReais semPrefixo centavos value={t.valorLimpeza || null} onChange={(v) => set("valorLimpeza", v ?? 0)} />
              </Campo>
              <Campo rotulo="Taxa pet (R$/mês, se houver)">
                <CampoReais semPrefixo centavos value={t.taxaPet || null} onChange={(v) => set("taxaPet", v ?? 0)} testid="proposta-taxa-pet" />
              </Campo>
              <Campo rotulo="Limpeza de preparação (R$, única)">
                <CampoReais semPrefixo centavos value={t.limpezaUnica || null} onChange={(v) => set("limpezaUnica", v ?? 0)} />
              </Campo>
            </div>
            <p className="mt-3 flex items-start gap-2 text-[13px] text-muted">
              <ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-sage" aria-hidden /> {CAUCAO_FRASE}
            </p>
            <p className="mt-2 text-[13px] text-forest" data-testid="proposta-valores-no-aceite">
              {TEXTO_VALORES_NO_ACEITE}
            </p>
          </Panel>

          <Panel title="Desconto (opcional)">
            <div className="grid gap-4 sm:grid-cols-3 [&>*]:min-w-0">
              <Campo rotulo="Tipo">
                <select className="input" value={tipoDesconto} onChange={(e) => setTipoDesconto(e.target.value as "pct" | "valor")}>
                  <option value="pct">% no valor mensal</option>
                  <option value="valor">R$ no valor mensal</option>
                </select>
              </Campo>
              <Campo rotulo={tipoDesconto === "pct" ? "Desconto (%)" : "Desconto (R$/mês)"}>
                {tipoDesconto === "pct" ? (
                  <input
                    inputMode="decimal"
                    className="input" placeholder=" "
                    value={t.descontoPct || ""}
                    onChange={(e) => {
                      const v = numero(e.target.value);
                      setT((x) => ({ ...x, descontoPct: Math.min(30, v), descontoValor: 0 }));
                    }}
                    data-testid="proposta-desconto"
                  />
                ) : (
                  <CampoReais
                    semPrefixo
                    centavos
                    value={t.descontoValor || null}
                    onChange={(v) => setT((x) => ({ ...x, descontoPct: 0, descontoValor: v ?? 0 }))}
                    testid="proposta-desconto"
                  />
                )}
              </Campo>
              <Campo rotulo="Motivo">
                <select className="input" value={t.motivoDesconto ?? ""} onChange={(e) => set("motivoDesconto", e.target.value || null)}>
                  <option value="">Selecione</option>
                  {MOTIVOS_DESCONTO.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </Campo>
            </div>
            {termos.descontoEstadiaPct > 0 && (
              <p className="mt-3 text-[13px] text-forest" data-testid="desconto-estadia">
                Desconto de estadia longa do anúncio: {String(termos.descontoEstadiaPct).replace(".", ",")}% (entra sozinho).
              </p>
            )}
          </Panel>

          <Panel title="Validade e mensagem">
            <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)] [&>*]:min-w-0">
              <Campo rotulo="Validade">
                <select className="input" value={validade} onChange={(e) => setValidade(Number(e.target.value))} data-testid="proposta-validade">
                  {VALIDADES_DIAS.map((d) => (
                    <option key={d} value={d}>
                      {d} dias
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo rotulo="Mensagem (opcional)" ajuda="Sem telefone ou e-mail: a conversa segue pela plataforma.">
                <textarea rows={3} maxLength={500} className="input" placeholder=" " value={mensagem} onChange={(e) => setMensagem(e.target.value)} />
              </Campo>
            </div>
          </Panel>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Panel title="Resumo" data-testid="proposta-resumo">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Valor mensal</dt>
                <dd className="font-medium text-ink" data-testid="resumo-valor-mensal">{formatBRL(tot.valorMensal)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Total por mês</dt>
                <dd className="font-medium text-ink" data-testid="resumo-total-mensal">{formatBRL(tot.totalMensal)}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-sage-200 pt-2">
                <dt className="font-semibold text-ink" data-testid="resumo-rotulo-total">{rotuloTotalDaEstadia(diasEstadia)}</dt>
                <dd className="font-title text-lg font-semibold text-forest" data-testid="resumo-total-contrato">{formatBRLExato(tot.totalContrato)}</dd>
              </div>
              <div className="text-[13px] text-muted" data-testid="resumo-conta">
                {periodoPorExtenso(diasEstadia)}: {preco.conta}
              </div>
              {caucao && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">{rotuloCaucaoDaProposta(caucao)}</dt>
                  <dd className="font-medium text-ink" data-testid="resumo-caucao">{formatBRLExato(caucao.valor)}</dd>
                </div>
              )}
            </dl>
            <p className="mt-3 rounded-lg bg-surface-2 px-3 py-2 text-[13px] text-muted" data-testid="proposta-taxa-dono">
              Só você vê: {textoTaxaPainel(dados.taxa, tot.valorMensal, diasEstadia / 30)}.
            </p>
            {!dados.documentoOk && erro !== MSG_DOCUMENTO.proposta && (
              <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[13px] text-ink" data-testid="proposta-trava-documento">
                {MSG_DOCUMENTO.proposta}{" "}
                <Link href={LINK_DOCUMENTO} className="font-semibold text-forest underline">
                  Informar meu CPF
                </Link>
              </div>
            )}
            <div ref={avisoRef}>
              {erro && (
                <p className="mt-3 text-[13px] text-red-600" role="alert" data-testid="proposta-erro">
                  {erro}
                  {erro === MSG_DOCUMENTO.proposta && (
                    <>
                      {" "}
                      <Link href={LINK_DOCUMENTO} className="font-semibold text-forest underline" data-testid="proposta-erro-documento">
                        Informar meu CPF
                      </Link>
                    </>
                  )}
                </p>
              )}
            </div>
            <Button type="submit" className="mt-4 w-full" disabled={enviando} data-testid="ver-previa">
              Ver como {dados.interessado} vai ver
            </Button>
            <p className="mt-2 text-[12px] text-muted" data-testid="proposta-chega-na-conversa">{textoChegaNaConversa(dados.interessado)}</p>
            <p className="mt-2 text-[12px] text-muted">A proposta é um documento: a Viva não recebe nem guarda valores.</p>
          </Panel>
        </aside>
      </form>
    </>
  );
}
