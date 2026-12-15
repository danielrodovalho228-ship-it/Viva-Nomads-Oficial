"use client";

import { nomeDaFerramenta } from "@/config/ferramentas-dono";

import { useMemo, useState } from "react";
import Link from "next/link";
import { TrendingUp, Home, Download, Info, Scale } from "lucide-react";
import { imprimirSimulacao } from "@/lib/print-simulacao";
import { PageTitle } from "@/components/dashboard/primitives";
import { MARCA_DO_ANUNCIO, campoDoAnuncio, lerMeusAnuncios, preencherComAnuncio, resultadoDoClique, type AnuncioParaSimular, type CampoDoAnuncio, type ValoresDoAnuncio } from "@/lib/simulador-meu-anuncio";
import { FAIXAS_COMISSAO_PADRAO, faixaPorImoveisAtivos, pctTexto, rotuloTaxaServico, taxaPublicaTexto } from "@/lib/cobranca/regra";
import { faixaDoDono } from "@/lib/cobranca/faixa-do-dono";
import { calcularImovel, entradaVazia, premissasDoCenario, type EntradaImovel, type TradicionalDigitado } from "@/lib/calculo-imovel";
import { folhaDaSimulacao, textoPayback, textoRoi } from "@/lib/simulador-compartilhar";
import { CompartilharSimulacao } from "@/components/simulador/compartilhar-simulacao";
import {
  AVISO_EXEMPLO,
  MARCA_DO_EXEMPLO,
  O_QUE_NAO_INCLUI,
  campoDoExemplo,
  entradaDoExemplo,
  marcadosDoExemplo,
  restaExemplo,
  semCamposDoAnuncio,
  type CampoDoExemplo,
  type ValoresDoExemplo,
} from "@/lib/exemplo-simulador";
import { COMPARE_RODAPE, RETORNO_AIRBNB_UBERLANDIA, canaisDaCalculadora } from "@/config/compare-precos";
import { formatBRL, numBR } from "@/lib/utils";
import { BarraValor, CobrancaToggle, ComoCalculamos, GraficoColunas, NumInput, ResultCard, SeloOrigem, SimDisclaimer, SimHero, type MarcaOrigem } from "@/components/simulador/ui";
import { MAX_ALUGUEL_MENSAL, MAX_INVESTIMENTO } from "@/lib/campos-valor";
import { buttonClasses } from "@/components/ui/button";
import { IndicesReferencia } from "@/components/simulador/indices-referencia";
import { EscadaDaTaxa, GraficoAnoMesAMes } from "@/components/ferramentas/graficos";
import { anoMesAMes, escadaDaTaxa } from "@/lib/ferramentas/decidir";
import type { Indice } from "@/lib/indices/bcb";

const PRAZOS = [2, 3, 4, 6];

/**
 * E294 — o Simulador de rentabilidade e a Calculadora de ROI viraram UM cálculo só (lib/calculo-imovel.ts), com os
 * números da tela ("a Viva só conecta", diretriz do Daniel de 31/10). E1361 (desenho, Gerente 09/12/2026): a tela abre
 * com o exemplo preenchido e editável (mockup aprovado), com o aviso; o exemplo nunca entra no anúncio. "Limpar" esvazia:
 * sem valor mensal e meses ocupados, não há resultado; sem o valor mensal do contrato tradicional, não há comparação.
 * /dashboard/roi-imovel leva para cá.
 */
const COMO_CALCULAMOS = [
  // PROPOSTA DE TEXTO (E1361, desenho)
  "Tudo sai dos números na tela. Ela abre com um exemplo: troque pelos números do seu imóvel. Campo vazio vale zero.",
  "Receita bruta do ano = valor mensal × meses ocupados.",
  "Taxa de serviço = taxa da sua faixa sobre o valor mensal × meses ocupados. Ela nunca incide sobre condomínio, IPTU ou contas cobrados à parte, nem sobre limpeza ou taxa pet.",
  "Condomínio + IPTU cobrados à parte: o morador paga junto com o valor mensal nos meses ocupados; você paga só nos meses vazios. Incluídos no valor mensal: você paga os 12 meses.",
  "Contas de consumo cobradas à parte: o morador paga. Incluídas no valor mensal: você paga nos meses ocupados.",
  "Reposição e desgaste da mobília = investimento na mobília × % ao ano que você informou.",
  "Receita líquida = receita bruta − custos − taxa de serviço − reposição da mobília. A média mensal é a líquida do ano dividida por 12.",
  "Rentabilidade sobre o imóvel = receita líquida do ano ÷ valor do imóvel (só aparece se você informar o valor).",
  "Contrato tradicional (só com o valor mensal dele digitado): valor mensal × (12 − meses vazios) × (1 − taxa de administração) − 1 valor mensal a cada N meses de contrato (taxa de contrato) − condomínio/IPTU nos meses vazios. Os números são os que você digitou: confira com a sua imobiliária.",
  // PROPOSTA DE TEXTO (E1362)
  "Aplicação: o rendimento que você digitar, ou o CDI do Banco Central (série 4389, com a data dela) se você clicar em \"Usar o CDI\". O IPCA e o IGP-M aparecem só como referência, com a data e a fonte.",
  "Ganho adicional = líquido do mobiliado − líquido do tradicional, no mesmo ano. Payback = investimento ÷ ganho adicional por mês. ROI anual = ganho adicional ÷ investimento.",
  "Ponto de equilíbrio: o menor valor mensal mobiliado (com a sua ocupação) e a menor ocupação (com o seu valor) que empatam com o tradicional, sem contar o investimento inicial.",
  "Cenários: a mesma conta com 2 meses ocupados a menos e 2 a mais que o seu número, entre 1 e 12 meses. O valor mensal varia para baixo e para cima só pela porcentagem que você informar (vazio = não varia).",
  "Vazio entre contratos = meses vazios do ano ÷ número de contratos no ano (meses ocupados ÷ prazo médio). Sem o prazo médio, não há esse número.",
  "A mobília se paga no mês em que o ganho adicional sobre o tradicional, somado mês a mês, cobre o investimento (o payback). A tabela acumulada mostra ano a ano, até esse ano.",
];

export default function SimuladorPage() {
  const [imoveisAtivos, setImoveisAtivos] = useState(1);
  // E1361 (desenho): a tela abre com o exemplo preenchido e editável, com o aviso; nunca sai desta tela (nem para o anúncio).
  const [e, setE] = useState<EntradaImovel>(entradaDoExemplo);
  // E1361 (a2): cada campo que o exemplo preencheu leva "do exemplo" até ser editado; o aviso fica enquanto restar algum.
  const [marcadosExemplo, setMarcadosExemplo] = useState<ValoresDoExemplo>(marcadosDoExemplo);
  const exemplo = restaExemplo(e, marcadosExemplo);
  function usarExemplo() {
    setE(entradaDoExemplo());
    setMarcadosExemplo(marcadosDoExemplo());
  }
  function limpar() {
    setE(entradaVazia());
    setMarcadosExemplo({});
  }
  // E1362: o CDI que o dono escolheu usar (com a data da série); some quando o rendimento é digitado ou limpo.
  const [cdiUsado, setCdiUsado] = useState<Indice | null>(null);
  const cdiDaConta = cdiUsado && cdiUsado.valor === e.rendimentoPct ? cdiUsado : null;
  const muda = <K extends keyof EntradaImovel>(k: K) => (v: EntradaImovel[K]) => setE((x) => ({ ...x, [k]: v }));
  const mudaTrad = <K extends keyof TradicionalDigitado>(k: K) => (v: number) => setE((x) => ({ ...x, tradicional: { ...x.tradicional, [k]: v } }));

  // Regra única: taxa de serviço por contrato fechado, pela faixa do nº de imóveis ativos (o preço da Viva).
  const faixa = faixaPorImoveisAtivos(imoveisAtivos);
  const taxaTexto = taxaPublicaTexto(faixa);
  // E628: o simulador do dono nomeia a faixa (prompt 078: a faixa do Gestor saiu da escada).
  const faixaNome = faixaDoDono(faixa);
  const calc = useMemo(() => calcularImovel(e, faixa.taxa), [e, faixa.taxa]);
  const res = calc.rentabilidade;
  const cmp = calc.comparacao;
  const maxBarra = Math.max(1, res.receitaBrutaAnual);
  const comparativo = canaisDaCalculadora({ taxaAdm: e.tradicional.taxaAdmPct / 100, intermediacaoACadaMeses: e.tradicional.intermediacaoACadaMeses });

  // E1360: "Usar dados do meu imóvel" — cada clique tem um resultado visível (preencher, escolher, nenhum, falha).
  const [marcados, setMarcados] = useState<ValoresDoAnuncio>({});
  const [lendoAnuncio, setLendoAnuncio] = useState(false);
  const [avisoAnuncio, setAvisoAnuncio] = useState<{ texto: string; diagnostico?: string } | null>(null);
  const [escolhaAnuncio, setEscolhaAnuncio] = useState<AnuncioParaSimular[] | null>(null);
  // A origem à vista: "do seu anúncio" primeiro; senão, "do exemplo" (E1361 a2).
  const marca = (campo: CampoDoAnuncio | CampoDoExemplo): MarcaOrigem | null => {
    if ((campo === "valorMensal" || campo === "condoIptu" || campo === "contas") && campoDoAnuncio(e, marcados, campo)) return { texto: MARCA_DO_ANUNCIO, id: campo };
    if (campo === "condoIptu" || campo === "contas") return null;
    return campoDoExemplo(e, marcadosExemplo, campo) ? { texto: MARCA_DO_EXEMPLO, id: campo, origem: "exemplo" as const } : null;
  };

  function preencherCom(anuncio: AnuncioParaSimular) {
    // Funcional: o clique espera a leitura; o que o dono digitou nesse meio-tempo nos outros campos fica.
    setE((x) => preencherComAnuncio(x, anuncio).entrada);
    // E1361 (a2) × E1360: o anúncio troca só os campos dele; os outros seguem "do exemplo" (e o aviso, enquanto houver).
    setMarcadosExemplo((m) => semCamposDoAnuncio(m, anuncio.valores));
    setMarcados({ ...anuncio.valores });
    setEscolhaAnuncio(null);
    // PROPOSTA DE TEXTO
    setAvisoAnuncio({ texto: `Preenchido com o anúncio "${anuncio.titulo}". Você pode mudar qualquer número.` });
  }

  async function usarMeuImovel() {
    setLendoAnuncio(true);
    setAvisoAnuncio(null);
    setEscolhaAnuncio(null);
    const r = resultadoDoClique(await lerMeusAnuncios());
    setLendoAnuncio(false);
    if (r.tipo === "preencher") preencherCom(r.anuncio);
    else if (r.tipo === "escolher") setEscolhaAnuncio(r.anuncios);
    else if (r.tipo === "nenhum") setAvisoAnuncio({ texto: r.texto });
    else if (r.tipo === "falha") setAvisoAnuncio({ texto: r.texto, diagnostico: r.diagnostico });
  }

  const paybackTexto = textoPayback(cmp);
  const roiTexto = textoRoi(cmp);
  // E1362: a folha da simulação, a MESMA no PDF e no link compartilhado (lá, o servidor recalcula a partir da entrada).
  // Decisão do Gerente (10/12, ponto 5): a folha leva a linha da comparação como o dono a viu (CDI ou aplicação a X%).
  const cdiDaFolha = useMemo(() => (cdiDaConta ? { data: cdiDaConta.data, valorTexto: cdiDaConta.valorTexto } : null), [cdiDaConta]);
  const folha = useMemo(() => folhaDaSimulacao(e, imoveisAtivos, exemplo, cdiDaFolha), [e, imoveisAtivos, exemplo, cdiDaFolha]);

  return (
    <>
      <PageTitle title={nomeDaFerramenta("/dashboard/simulador")} subtitle="Rentabilidade, comparação com o contrato tradicional e retorno da mobília numa conta só, com os seus números." />

      {/* Cura da Pista 4 (ronda 7, tela 2/d2): o resultado à vista no topo, com os 3 campos que mudam a conta. Os mesmos
          números do formulário completo (o mesmo estado), que continua abaixo, em "Mais campos". */}
      <section className="grid gap-4 lg:grid-cols-2" data-testid="sim-rapido" aria-label="A sua conta">
        <div data-cartao className="space-y-3 rounded-xl border border-sage-200 bg-white p-4">
          <NumInput label="Valor mensal" value={e.valorMensal} onChange={muda("valorMensal")} step={100} prefix="R$" max={MAX_ALUGUEL_MENSAL} vazioQuandoZero testid="sim-rapido-aluguel" marca={marca("valorMensal")} />
          <NumInput label="Meses ocupados por ano" value={e.mesesOcupados} onChange={(v) => muda("mesesOcupados")(Math.min(12, v))} step={1} max={12} vazioQuandoZero testid="sim-rapido-meses" marca={marca("mesesOcupados")} />
          <NumInput label="Custos seus por mês (condomínio, contas)" value={e.condoIptu} onChange={muda("condoIptu")} step={50} prefix="R$" max={MAX_ALUGUEL_MENSAL} vazioQuandoZero testid="sim-rapido-custos" marca={marca("condoIptu")} />
          <button
            type="button"
            onClick={usarMeuImovel}
            disabled={lendoAnuncio}
            aria-busy={lendoAnuncio}
            data-testid="sim-rapido-usar-anuncio"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-sage-200 px-3 py-2 text-xs font-medium text-forest hover:border-sage disabled:opacity-60"
          >
            <Home className="h-3.5 w-3.5" /> Usar dados do meu imóvel
          </button>
        </div>
        <div data-cartao className="rounded-xl border border-forest bg-forest p-4 text-white" data-testid="sim-rapido-resultado" role="status">
          {calc.pronto ? (
            <dl className="grid grid-cols-2 gap-4">
              {[
                { rotulo: "Recebe por ano", valor: res.receitaBrutaAnual, id: "bruto" },
                { rotulo: `Taxa de serviço (${taxaTexto})`, valor: res.comissaoAnual, id: "taxa" },
                { rotulo: "Custos do ano", valor: res.receitaBrutaAnual - res.comissaoAnual - res.receitaLiquidaAnual, id: "custos" },
                { rotulo: "Sobra para si", valor: res.receitaLiquidaAnual, id: "sobra" },
              ].map((x) => (
                <div key={x.id} data-testid="sim-rapido-numero" data-numero={x.id}>
                  <dt className="text-sm text-white/80">{x.rotulo}</dt>
                  <dd className={x.id === "sobra" ? "font-title text-2xl font-semibold tabular-nums" : "font-title text-lg font-semibold tabular-nums"}>{formatBRL(x.valor)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-white/90">Digite o valor mensal e os meses ocupados para ver a conta do ano.</p>
          )}
        </div>
      </section>

      {/* E1471, F2: o ano mês a mês, com os meses vazios à vista, e a escada da taxa dita (Pista 4: sobe para o topo). */}
      <div className="mt-6 grid gap-4 lg:grid-cols-2" data-testid="sim-ano-e-escada">
        <GraficoAnoMesAMes meses={anoMesAMes(e, faixa.taxa)} />
        <EscadaDaTaxa escada={escadaDaTaxa(imoveisAtivos)} />
      </div>

      {calc.pronto && (
        <section data-cartao className="mt-6 rounded-xl border border-sage-200 bg-white p-4" data-testid="sim-casa-parada" aria-labelledby="sim-casa-parada-titulo">
          <h2 id="sim-casa-parada-titulo" className="font-title text-lg font-semibold text-ink">
            E a casa parada?
          </h2>
          <p className="mt-1 text-sm text-ink">
            {e.condoIptu > 0 ? <>Sem alugar, a casa custa os mesmos {formatBRL(e.condoIptu)} por mês e rende zero.</> : <>Sem alugar, a casa rende zero.</>} Na Viva, com estes
            números, o mesmo ano rende {formatBRL(res.receitaLiquidaAnual)} limpos.
          </p>
        </section>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Link href="/dashboard/imoveis/novo" className={buttonClasses({ size: "md" })} data-testid="sim-anunciar">
          Anunciar esta casa
        </Link>
        <p className="text-sm text-muted">Simulação com os seus números. Não é promessa de ocupação: é a conta, à vista.</p>
      </div>

      <h2 className="mt-8 font-title text-xl font-semibold text-ink" data-testid="sim-mais-campos">
        Mais campos
      </h2>
      <p className="mb-2 text-sm text-muted">O prazo médio, as contas, a mobília, o contrato tradicional e os cenários entram aqui.</p>

      <SimHero
        icon={TrendingUp}
        titulo="Simule o seu imóvel com os seus números"
        // PROPOSTA DE TEXTO (E1361, desenho)
        subtitulo="Comece pelo exemplo preenchido e troque pelos números do seu imóvel. A conta já desconta a taxa de serviço da sua faixa."
        stats={[
          { label: "Taxa de serviço da sua faixa", valor: taxaTexto },
          { label: "Média mensal no bolso (sua simulação)", valor: calc.pronto ? formatBRL(res.mediaMensal) : "—" },
        ]}
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Entradas */}
        <div className="space-y-4">
          <div data-cartao className="rounded-xl border border-sage-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title text-lg font-semibold text-ink">Mobiliado na Viva</h2>
              <button
                type="button"
                onClick={usarMeuImovel}
                disabled={lendoAnuncio}
                aria-busy={lendoAnuncio}
                data-testid="sim-usar-anuncio"
                className="inline-flex items-center gap-2 rounded-full border border-sage-200 px-3 py-2 text-xs font-medium text-forest hover:border-sage disabled:opacity-60"
              >
                <Home className="h-3.5 w-3.5" /> Usar dados do meu imóvel
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {/* E1361 (desenho): o exemplo já abre preenchido; o botão volta a ele depois de limpar. PROPOSTA DE TEXTO */}
              {!exemplo && (
                <button
                  type="button"
                  onClick={usarExemplo}
                  data-testid="sim-exemplo"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-sage-200 px-3 py-2 text-xs font-medium text-forest hover:border-sage"
                >
                  Voltar ao exemplo
                </button>
              )}
              <button
                type="button"
                onClick={limpar}
                data-testid="sim-limpar"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-sage-200 px-3 py-2 text-xs font-medium text-muted hover:border-sage"
              >
                Limpar
              </button>
            </div>
            {exemplo && (
              <p className="mt-3 rounded-lg bg-surface-2 px-3 py-2 text-[13px] text-ink" role="status" data-testid="sim-exemplo-aviso">
                {AVISO_EXEMPLO}
              </p>
            )}
            {escolhaAnuncio && (
              <div className="mt-3 rounded-lg border border-sage-200 p-3" data-testid="sim-anuncio-escolha">
                {/* PROPOSTA DE TEXTO */}
                <p className="text-sm font-medium text-ink">Qual anúncio usar?</p>
                <ul className="mt-2 space-y-2">
                  {escolhaAnuncio.map((a) => (
                    <li key={a.id} data-testid="sim-anuncio-opcao">
                      <button
                        type="button"
                        onClick={() => preencherCom(a)}
                        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-sage-200 px-3 py-2 text-left text-sm text-ink hover:border-sage"
                      >
                        <span className="min-w-0 truncate">{a.titulo}</span>
                        <span className="shrink-0 text-xs text-muted">{formatBRL(a.valores.valorMensal ?? 0)}/mês</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {avisoAnuncio && (
              <div className="mt-3 text-sm text-ink" role="status">
                <p data-testid="sim-anuncio-aviso">{avisoAnuncio.texto}</p>
                {avisoAnuncio.diagnostico && (
                  <p className="mt-1 text-xs text-muted" data-testid="sim-anuncio-diagnostico">
                    Diagnóstico: {avisoAnuncio.diagnostico}
                  </p>
                )}
              </div>
            )}
            <div className="mt-4 space-y-4">
              <NumInput label="Valor mensal pretendido" value={e.valorMensal} onChange={muda("valorMensal")} step={100} prefix="R$" max={MAX_ALUGUEL_MENSAL} vazioQuandoZero testid="sim-valor-mensal" marca={marca("valorMensal")} />
              <div>
                <NumInput label="Condomínio + IPTU (mês)" value={e.condoIptu} onChange={muda("condoIptu")} step={50} prefix="R$" max={MAX_ALUGUEL_MENSAL} vazioQuandoZero testid="sim-condo" marca={marca("condoIptu")} />
                <CobrancaToggle rotulo="Como o condomínio + IPTU chega ao morador" value={e.condoCobranca} onChange={muda("condoCobranca")} testid="cobranca-condo" />
              </div>
              <div>
                <NumInput label="Contas de consumo — água, luz, internet (mês)" value={e.contas} onChange={muda("contas")} step={50} prefix="R$" max={MAX_ALUGUEL_MENSAL} vazioQuandoZero testid="sim-contas" marca={marca("contas")} />
                <CobrancaToggle rotulo="Como as contas chegam ao morador" value={e.contasCobranca} onChange={muda("contasCobranca")} testid="cobranca-contas" />
              </div>
              <NumInput label="Meses ocupados no ano (1 a 12)" value={e.mesesOcupados} onChange={(v) => muda("mesesOcupados")(Math.min(12, v))} step={1} max={12} vazioQuandoZero testid="sim-meses" marca={marca("mesesOcupados")} />
              <div>
                <p className="mb-1 text-sm font-medium text-ink">
                  Prazo médio por contrato (opcional)
                  <SeloOrigem marca={marca("prazoMedioMeses")} />
                </p>
                <div className="flex flex-wrap gap-2" data-testid="sim-prazo">
                  {PRAZOS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={e.prazoMedioMeses === m}
                      onClick={() => muda("prazoMedioMeses")(e.prazoMedioMeses === m ? 0 : m)}
                      className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors ${e.prazoMedioMeses === m ? "border-forest bg-forest text-white" : "border-sage-200 text-ink hover:border-sage"}`}
                    >
                      {m} meses
                    </button>
                  ))}
                </div>
              </div>
              <div>
                {/* PROPOSTA DE TEXTO */}
                <NumInput label="Quanto o valor mensal pode variar nos cenários (%) — opcional" value={e.variacaoValorPct} onChange={(v) => muda("variacaoValorPct")(Math.min(100, v))} step={1} max={100} vazioQuandoZero testid="sim-variacao-valor" marca={marca("variacaoValorPct")} />
                <p className="mt-1 text-xs text-muted">Deixe vazio para os cenários usarem só o seu valor mensal.</p>
              </div>
              <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0" data-testid="sim-reposicao">
                <NumInput label="Investimento na mobília" value={e.investimentoMobilia} onChange={muda("investimentoMobilia")} step={1000} prefix="R$" max={MAX_INVESTIMENTO} vazioQuandoZero testid="sim-investimento" marca={marca("investimentoMobilia")} />
                <NumInput label="Reposição e desgaste da mobília (% do investimento por ano)" value={e.reposicaoPct} onChange={muda("reposicaoPct")} step={1} max={100} vazioQuandoZero marca={marca("reposicaoPct")} />
              </div>
              <p className="flex items-start gap-2 text-xs text-muted">
                <Info className="mt-1 h-3.5 w-3.5 shrink-0" /> O investimento na mobília entra no payback e no ROI; deixe vazio se o imóvel já é mobiliado.
              </p>
              <div>
                <NumInput label="Valor do imóvel (opcional)" value={e.valorImovel} onChange={muda("valorImovel")} step={10000} prefix="R$" max={MAX_INVESTIMENTO * 10} vazioQuandoZero />
                <p className="mt-1 text-xs text-muted">Para ver a rentabilidade sobre o valor do imóvel.</p>
              </div>
              <div>
                <label htmlFor="imoveis-ativos" className="mb-1 block text-sm font-medium text-ink">
                  Imóveis ativos na Viva: <strong className="text-forest" data-testid="imoveis-ativos">{imoveisAtivos}</strong> · taxa de serviço{" "}
                  <strong className="text-forest" data-testid="taxa-faixa">{taxaTexto}</strong> sobre o valor mensal × meses de cada contrato
                </label>
                <input
                  id="imoveis-ativos"
                  type="range"
                  min={1}
                  max={FAIXAS_COMISSAO_PADRAO[FAIXAS_COMISSAO_PADRAO.length - 1].minImoveis}
                  value={imoveisAtivos}
                  onChange={(ev) => setImoveisAtivos(Number(ev.target.value))}
                  className="h-11 w-full accent-forest"
                />
                <p className="mt-1 text-xs text-muted" data-testid="faixa-nome">
                  Sua faixa: <strong className="text-forest">{faixaNome.nome}</strong>
                </p>
              </div>
            </div>
          </div>

          <div data-cartao className="rounded-xl border border-sage-200 bg-white p-4" data-testid="roi-tradicional">
            <h2 className="font-title text-lg font-semibold text-ink">Contrato tradicional (opcional, para comparar)</h2>
            <p className="mt-1 text-xs text-muted">Digite os números do contrato tradicional que você tem ou que a sua imobiliária ofereceu. Sem o valor mensal, não há comparação.</p>
            <div className="mt-4 space-y-4">
              <NumInput label="Valor mensal do tradicional (sem mobília)" value={e.tradicional.valorMensal} onChange={mudaTrad("valorMensal")} step={100} prefix="R$" max={MAX_ALUGUEL_MENSAL} vazioQuandoZero testid="roi-valor-tradicional" marca={marca("trad.valorMensal")} />
              <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0">
                <NumInput label="Meses vazios por ano" value={e.tradicional.mesesVazios} onChange={(v) => mudaTrad("mesesVazios")(Math.min(12, v))} step={1} max={12} vazioQuandoZero marca={marca("trad.mesesVazios")} />
                <NumInput label="Taxa de administração (%)" value={e.tradicional.taxaAdmPct} onChange={mudaTrad("taxaAdmPct")} step={1} max={100} vazioQuandoZero marca={marca("trad.taxaAdmPct")} />
              </div>
              <div>
                <NumInput label="Taxa de contrato: 1 valor mensal a cada (meses)" value={e.tradicional.intermediacaoACadaMeses} onChange={mudaTrad("intermediacaoACadaMeses")} step={6} max={120} vazioQuandoZero marca={marca("trad.intermediacaoACadaMeses")} />
                <p className="mt-1 text-xs text-muted">Deixe vazio se a sua imobiliária não cobra.</p>
              </div>
              <div>
                <NumInput
                  label="Rendimento anual se o investimento ficasse aplicado (%) — opcional"
                  value={e.rendimentoPct}
                  onChange={(v) => {
                    setCdiUsado(null);
                    muda("rendimentoPct")(v);
                  }}
                  step={1}
                  max={100}
                  vazioQuandoZero
                  testid="roi-rendimento"
                />
                <p className="mt-1 text-xs text-muted">Deixe vazio para não comparar com uma aplicação.</p>
                {/* E1362: o CDI real do Banco Central, com a data da série; só entra na conta pelo clique do dono. */}
                <IndicesReferencia
                  onUsarCdi={(cdi) => {
                    setCdiUsado(cdi);
                    muda("rendimentoPct")(cdi.valor);
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Resultado */}
        <div className="space-y-4" data-testid="sim-resultado">
          {/* E1361 (desenho): a linha pedida pelo Daniel, à vista com ou sem conta. */}
          <p className="rounded-lg bg-surface-2 px-3 py-2 text-[13px] text-ink" data-testid="sim-nao-inclui">
            {O_QUE_NAO_INCLUI}
          </p>
          {!calc.pronto ? (
            <div data-cartao className="rounded-xl border border-sage-200 bg-white p-4" data-testid="sim-vazio">
              <p className="font-title text-base font-semibold text-ink">Digite os seus números para ver a conta</p>
              <p className="mt-1 text-sm text-muted">
                Comece pelo valor mensal pretendido e pelos meses ocupados no ano. O resto é opcional: custos, mobília, valor do imóvel e, para comparar, o contrato tradicional.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4">
                <ResultCard label="Receita bruta / ano" value={formatBRL(res.receitaBrutaAnual)} />
                <ResultCard
                  label="Custos / ano"
                  value={`− ${formatBRL(res.custosAnuais)}`}
                  hint={e.condoCobranca === "aparte" && e.contasCobranca === "aparte" ? "condomínio só nos meses vazios" : undefined}
                />
                <ResultCard
                  label={`Taxa de serviço (${taxaTexto})`}
                  value={`− ${formatBRL(res.comissaoAnual)}`}
                  hint={calc.contratosPorAno !== null ? `${numBR(calc.contratosPorAno, 1)} contrato(s)/ano` : undefined}
                />
                <ResultCard
                  label="Reposição e desgaste da mobília / ano"
                  value={`− ${formatBRL(res.reposicaoAnual)}`}
                  hint={e.investimentoMobilia > 0 ? `${numBR(e.reposicaoPct, 1)}% de ${formatBRL(e.investimentoMobilia)}` : undefined}
                />
              </div>
              <p className="rounded-lg bg-surface-2 px-3 py-2 text-[13px] text-muted" data-testid="sim-taxa-rotulo">
                {rotuloTaxaServico(faixa.taxa, e.valorMensal, Math.min(12, e.mesesOcupados), res.comissaoAnual)} no ano.
              </p>
              <div data-cartao className="rounded-xl border border-forest bg-forest p-4 text-white" data-testid="sim-liquida">
                <p className="text-sm text-white/80">Receita líquida estimada / ano</p>
                <p className="font-title text-2xl font-semibold">{formatBRL(res.receitaLiquidaAnual)}</p>
                <p className="mt-1 text-sm text-white/85">
                  {faixa.negociavel ? (
                    <>Com {faixa.minImoveis}+ imóveis a taxa é negociável: este valor usa {pctTexto(faixa.taxa)} só como referência.</>
                  ) : (
                    <>Média de <strong>{formatBRL(res.mediaMensal)}/mês</strong> no bolso.</>
                  )}
                </p>
                {res.rentabilidadeImovel !== null && (
                  <p className="mt-2 border-t border-white/20 pt-2 text-sm text-white/90" data-testid="sim-rentabilidade-imovel">
                    Rentabilidade sobre o valor do imóvel: <strong>{numBR(res.rentabilidadeImovel * 100, 1)}% ao ano</strong> (
                    {numBR((res.rentabilidadeImovel * 100) / 12, 2)}% ao mês)
                  </p>
                )}
              </div>

              <div data-cartao className="rounded-xl border border-sage-200 bg-white p-4" data-testid="sim-grafico">
                <p className="text-sm font-medium text-ink">Para onde vai a receita do ano</p>
                <div className="mt-3 space-y-2">
                  <BarraValor label="Receita bruta" valor={res.receitaBrutaAnual} max={maxBarra} tone="sage" formatar={formatBRL} />
                  <BarraValor label="Custos" valor={-res.custosAnuais} max={maxBarra} tone="champagne" formatar={(v) => `− ${formatBRL(Math.abs(v))}`} />
                  <BarraValor label="Taxa de serviço" valor={-res.comissaoAnual} max={maxBarra} tone="champagne" formatar={(v) => `− ${formatBRL(Math.abs(v))}`} />
                  <BarraValor label="Reposição" valor={-res.reposicaoAnual} max={maxBarra} tone="champagne" formatar={(v) => `− ${formatBRL(Math.abs(v))}`} />
                  <BarraValor label="Líquida" valor={res.receitaLiquidaAnual} max={maxBarra} tone="forest" formatar={formatBRL} />
                </div>
              </div>

              {cmp ? (
                <>
                  <div className="grid grid-cols-2 gap-4" data-testid="roi-resultado">
                    <ResultCard
                      label="Prêmio do mobiliado"
                      value={`${cmp.premioMensal >= 0 ? "+ " : "− "}${formatBRL(Math.abs(cmp.premioMensal))}/mês`}
                      hint={`${Math.round(Math.abs(cmp.premioPct) * 100)}% ${cmp.premioMensal >= 0 ? "acima" : "abaixo"} do tradicional`}
                    />
                    <ResultCard label="Ganho líquido adicional / ano" value={formatBRL(cmp.ganhoAdicionalAnual)} hint="mobiliado × tradicional, com taxas, custos e reposição" />
                    <ResultCard
                      label="Payback do investimento"
                      value={paybackTexto}
                      hint={cmp.paybackMeses === null ? "o mobiliado não rende mais que o tradicional" : cmp.paybackMeses === 0 ? "sem investimento a recuperar" : `≈ ${numBR(cmp.paybackMeses / 12, 1)} anos`}
                    />
                    <ResultCard label="ROI anual" value={roiTexto} hint={cmp.roiAnual === null ? "sem investimento na mobília para comparar" : undefined} />
                  </div>
                  <div className="grid grid-cols-2 gap-4" data-testid="roi-liquidos">
                    <ResultCard label="Líquido do mobiliado / ano" value={formatBRL(cmp.netMobiliadoAnual)} />
                    <ResultCard label="Líquido do tradicional / ano" value={formatBRL(cmp.netVazioAnual)} />
                  </div>
                  <div data-cartao className="rounded-xl border border-forest/30 bg-sage-100/50 p-4" data-testid="roi-equilibrio">
                    <p className="flex items-center gap-2 text-sm font-semibold text-forest">
                      <Scale className="h-4 w-4" aria-hidden /> Ponto de equilíbrio com o tradicional
                    </p>
                    <ul className="mt-2 space-y-1 text-sm text-ink">
                      <li data-testid="roi-equilibrio-valor">
                        {cmp.valorMinimoEmpate === null ? (
                          <>Com {e.mesesOcupados} meses ocupados, nenhum valor mensal empata.</>
                        ) : (
                          <>
                            Valor mensal mobiliado mínimo: <strong>{formatBRL(cmp.valorMinimoEmpate)}</strong> (com {e.mesesOcupados} meses ocupados)
                          </>
                        )}
                      </li>
                      <li data-testid="roi-equilibrio-ocupacao">
                        {cmp.ocupacaoMinimaEmpate === null ? (
                          <>Com {formatBRL(e.valorMensal)}/mês, nem 12 meses ocupados empatam.</>
                        ) : (
                          <>
                            Ocupação mínima: <strong>{cmp.ocupacaoMinimaEmpate} {cmp.ocupacaoMinimaEmpate === 1 ? "mês" : "meses"} por ano</strong> (com{" "}
                            {formatBRL(e.valorMensal)}/mês)
                          </>
                        )}
                      </li>
                      {cmp.versusAplicacaoAnual !== null && (
                        <li data-testid="roi-aplicacao">
                          {cdiDaConta ? (
                            <>Contra o CDI de {cdiDaConta.data} ({cdiDaConta.valorTexto}% ao ano, Banco Central):{" "}</>
                          ) : (
                            <>Contra a aplicação a {numBR(e.rendimentoPct, 1)}% ao ano:{" "}</>
                          )}
                          <strong>
                            {cmp.versusAplicacaoAnual >= 0 ? "+ " : "− "}
                            {formatBRL(Math.abs(cmp.versusAplicacaoAnual))}/ano
                          </strong>{" "}
                          {cmp.versusAplicacaoAnual >= 0 ? "a favor do mobiliado" : "a favor da aplicação"}
                        </li>
                      )}
                    </ul>
                  </div>
                  <div data-cartao className="rounded-xl border border-sage-200 bg-white p-4" data-testid="roi-grafico">
                    <p className="text-sm font-medium text-ink">Acumulado — mobiliado × tradicional</p>
                    <div className="mt-4">
                      <GraficoColunas
                        testid="roi-acumulado"
                        legenda="Acumulado do mobiliado e do tradicional, por ano"
                        series={[
                          { nome: "Mobiliado", cor: "bg-forest" },
                          { nome: "Tradicional", cor: "bg-sage" },
                        ]}
                        grupos={cmp.acumulado.map((a) => ({ rotulo: `Ano ${a.ano}`, valores: [a.mobiliado, a.vazio] }))}
                        formatar={formatBRL}
                      />
                    </div>
                    <p className="mt-3 text-[11px] text-muted">O mobiliado desconta o investimento no ano 1 — por isso pode começar atrás e ultrapassar depois.</p>
                  </div>
                  {/* E1361: o ponto em que a mobília se paga — PROPOSTA DE TEXTO */}
                  <p data-cartao className="rounded-xl border border-forest/30 bg-sage-100/50 p-4 text-sm text-ink" data-testid="sim-mobilia-se-paga">
                    {calc.mobiliaSePaga === null ? (
                      <>Com estes números, a mobília não se paga: o mobiliado não rende mais que o tradicional.</>
                    ) : calc.mobiliaSePaga.meses === 0 ? (
                      <>Sem investimento na mobília, não há nada a recuperar.</>
                    ) : (
                      <>
                        A mobília se paga no <strong>{calc.mobiliaSePaga.meses}º mês</strong> ({calc.mobiliaSePaga.mesDoAno}º mês do ano {calc.mobiliaSePaga.ano}).
                      </>
                    )}
                  </p>
                  <div data-cartao className="rounded-xl border border-sage-200 bg-white p-4">
                    <p className="text-sm font-medium text-ink">Acumulado ano a ano</p>
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full min-w-[18rem] text-left text-sm" data-testid="sim-acumulado-tabela">
                        <thead className="text-xs text-muted">
                          <tr>
                            <th className="py-2 pr-3 font-medium">Ano</th>
                            <th className="py-2 pr-3 text-right font-medium">Mobiliado</th>
                            <th className="py-2 pr-3 text-right font-medium">Tradicional</th>
                            <th className="py-2 text-right font-medium">Diferença</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-sage-200">
                          {calc.tabelaAcumulada.map((l) => (
                            <tr key={l.ano} className={l.sePagou ? "text-forest" : "text-ink"} data-se-pagou={l.sePagou ? "sim" : "nao"}>
                              <td className="py-2 pr-3">Ano {l.ano}</td>
                              <td className="py-2 pr-3 text-right">{formatBRL(l.mobiliado)}</td>
                              <td className="py-2 pr-3 text-right">{formatBRL(l.tradicional)}</td>
                              <td className="py-2 text-right font-semibold">
                                {l.diferenca >= 0 ? "+ " : "− "}
                                {formatBRL(Math.abs(l.diferenca))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="mt-3 text-[11px] text-muted">O mobiliado já desconta o investimento na mobília. A diferença fica positiva no ano em que a mobília se paga.</p>
                  </div>
                </>
              ) : (
                <p className="rounded-lg bg-surface-2 px-3 py-2 text-[13px] text-muted" data-testid="roi-sem-tradicional">
                  Para comparar com o contrato tradicional (prêmio, payback, ROI e ponto de equilíbrio), digite o valor mensal dele ao lado.
                </p>
              )}

              <div className="flex flex-wrap items-start gap-3">
                <button
                  type="button"
                  onClick={() => folha && imprimirSimulacao(folha)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-sage-200 px-4 py-3 text-sm font-medium text-forest hover:border-sage"
                >
                  <Download className="h-4 w-4" /> Baixar PDF
                </button>
                {/* E1362 (perna do compartilhamento): o link só de leitura, com copiar e WhatsApp. */}
                <CompartilharSimulacao entrada={e} imoveisAtivos={imoveisAtivos} exemplo={exemplo} cdi={cdiDaFolha} />
              </div>
            </>
          )}
        </div>
      </div>

      {calc.pronto && (
        <section data-cartao aria-labelledby="sim-cenarios-titulo" className="mt-6 rounded-xl border border-sage-200 bg-white p-4" data-testid="sim-cenarios">
          <h2 id="sim-cenarios-titulo" className="font-title text-lg font-semibold text-ink">
            Cenários
          </h2>
          {/* PROPOSTA DE TEXTO */}
          <p className="mt-1 text-xs text-muted">A mesma conta com 2 meses ocupados a menos e 2 a mais que o seu número, e o valor mensal a variar só se você informar quanto. Cada cenário diz o que muda.</p>
          <ul className="mt-3 grid gap-3 sm:grid-cols-3">
            {calc.cenarios.map((c) => (
              <li key={c.nome} className="rounded-lg border border-sage-200 p-3" data-testid="sim-cenario">
                <p className={`font-semibold ${c.nome === "Realista" ? "text-forest" : "text-ink"}`}>{c.nome}</p>
                <ul className="mt-2 space-y-1 text-xs text-muted" data-testid="sim-cenario-premissas">
                  {premissasDoCenario(c, calc.cenarios[1]).map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
                <dl className="mt-3 space-y-1 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Líquida / ano</dt>
                    <dd className="font-semibold text-ink">{formatBRL(c.liquidaAnual)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Por mês</dt>
                    <dd className="text-ink">{formatBRL(Math.round(c.liquidaAnual / 12))}</dd>
                  </div>
                  {cmp && (
                    <>
                      <div className="flex justify-between gap-2">
                        <dt className="text-muted">Ganho × tradicional</dt>
                        <dd className="text-ink">{formatBRL(c.ganhoAdicionalAnual ?? 0)}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-muted">A mobília se paga</dt>
                        <dd className="text-ink">{c.paybackMeses === null ? "não se paga" : c.paybackMeses === 0 ? "imediato" : `em ${c.paybackMeses} meses`}</dd>
                      </div>
                    </>
                  )}
                </dl>
              </li>
            ))}
          </ul>
        </section>
      )}

      {cmp && (
        <section data-cartao aria-labelledby="comparar-canais" className="mt-6 rounded-xl border border-sage-200 bg-white p-4">
          <h2 id="comparar-canais" className="font-title text-lg font-semibold text-ink">
            Quanto fica de cada mês em cada canal
          </h2>
          <p className="mt-1 text-xs text-muted">Percentual do total pago pelo morador que fica com o canal. A Viva é o preço dela; o Airbnb é o da página dele; o tradicional é o que você digitou.</p>
          <ul className="mt-3 space-y-2" data-testid="roi-canais">
            {comparativo.map((l) => (
              <li key={l.id} className="flex items-start justify-between gap-3 text-sm" data-testid="roi-canal">
                <span className="text-ink">
                  <strong>{l.nome}</strong> <span className="text-muted">— {l.regra}</span>
                </span>
                <span className="shrink-0 font-semibold text-forest">≈ {numBR((l.pct ?? 0) * 100, 1)}%</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">{RETORNO_AIRBNB_UBERLANDIA.texto}</p>
          <p className="mt-2 text-[11px] text-muted">
            Fontes: {comparativo.filter((l) => l.fonte).map((l) => l.fonte?.nome).join("; ")}; {RETORNO_AIRBNB_UBERLANDIA.fonte}. {COMPARE_RODAPE}
          </p>
        </section>
      )}

      <ComoCalculamos itens={COMO_CALCULAMOS} testid="sim-como-calculamos" />

      <SimDisclaimer />

      <div className="mt-4">
        <Link href="/dashboard/imoveis/novo" className={buttonClasses({ size: "md" })}>
          Anunciar meu imóvel
        </Link>
      </div>
    </>
  );
}
