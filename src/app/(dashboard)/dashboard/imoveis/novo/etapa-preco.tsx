"use client";

import { TEXTO_LIMITES_ESTADIA } from "@/lib/anuncio/estadia-limites";
import { CartaoEscolha } from "@/components/anuncio/escolha-assistente";
import { useEffect, useState } from "react";
import { BlockCalendar } from "@/components/property/block-calendar";
import { erroJanelaDisponivel } from "@/lib/anuncio/periodo-disponivel";
import { CampoReais } from "@/components/ui/campo-reais";
import { ShieldCheck } from "lucide-react";
import { FAIXAS } from "@/lib/faixas";
import {
  ROTULO_USAR_SUGESTAO,
  TEXTO_CAUCAO_CADASTRO,
  TEXTO_SEM_PARECIDOS,
  escolhasDeGarantiaNoCadastro,
  modoDisponibilidade,
  textoSugestaoConsumo,
  textoSugestaoPreco,
} from "@/lib/anuncio/nada-nasce-decidido";
import { PRECO_JUSTO_COMPARADOR, SELO_NF_UI } from "@/lib/flags";
import { CampoLinkAirbnb } from "@/components/precos/campo-link-airbnb";
import { TAXA_COMISSAO_PADRAO } from "@/lib/cobranca/regra";
import { taxaDoMeuNovoAnuncio } from "@/lib/preco-justo-actions";
import { SimuladorBolso } from "@/components/precos/simulador-bolso";
import { BlocoNegociacao } from "@/components/anuncio/blocos-cadastro";
import type { LimitesPrivados, Negociacao } from "@/lib/anuncio/negociacao";
import { cn, formatBRL, hojeBR } from "@/lib/utils";
import { calcularTudoIncluido, parcelasDoMes, type CamposTotalMes } from "@/lib/precos";
import { MESES_EXEMPLO } from "@/config/planos";
import { caucaoDoAnuncio } from "@/lib/anuncio/passo10-colunas";
import { CampoDataUnico, Labeled, MarcaSugerido, Toggle } from "./campos";
import type { CampoSugerido } from "./tipos";
import { DisponibilidadeVista } from "@/components/cadastro-v2/etapa-disponibilidade";
import { GruposFechados } from "@/components/cadastro-v2/etapa-comodidades";
import { DISPONIBILIDADE } from "@/lib/prototipos/cadastro/textos";
import { CLASSE_CAMPO_V2, LinhaSugestao, PrecoVista } from "@/components/cadastro-v2/etapa-preco";
import { LinhaEscolha } from "@/components/cadastro-v2/campos";

/**
 * Etapa 4 — Preço e disponibilidade (prompt 10): valor mensal com o preço sugerido (mediana de imóveis parecidos
 * na região, quando há dados), condomínio, consumo estimado por quartos, "Disponível a partir de/até" com UM
 * seletor de data (Q8/Q9), faixas de prazo, garantias e o bloco "Negociação" (prompt 17, §8).
 */
export function EtapaPreco(p: {
  /** Assistente em 10 passos: "preco" (passo 8: valores, garantias, negociação) ou "disponibilidade" (passo 9: datas,
   *  prazo, calendário e faixas). Sem parte, tudo junto. */
  parte?: "preco" | "disponibilidade";
  /** E44: id do rascunho já salvo — com ele, a grade do calendário (bloquear datas, importar e exportar .ics) aparece. */
  imovelId?: string | null;
  sugerido: (c: CampoSugerido) => boolean;
  tirarSugestao: (c: CampoSugerido) => void;
  monthlyPrice: string;
  setMonthlyPrice: (v: string) => void;
  /**
   * E1322: a sugestão do preço (imóveis parecidos na região, ou o valor que um rascunho antigo tinha como sugestão). Fica
   * AO LADO do campo: o preço nasce vazio e a sugestão só se grava pelo botão "Usar a sugestão".
   */
  sugestaoPreco: number | null;
  /** E1346: chave da região posta (cidade + quartos) e menos de 3 parecidos — a linha honesta, sem botão nem número. */
  semParecidos: boolean;
  /** E1322: a sugestão do consumo (pelo número de quartos, ou a de um rascunho antigo) — o mesmo tratamento do preço. */
  sugestaoConsumo: number | null;
  /** Os quartos do anúncio: a base da sugestão do consumo. */
  bedrooms: string;
  condoFee: string;
  setCondoFee: (v: string) => void;
  utilitiesMode: "fixed" | "real" | null;
  setUtilitiesMode: (v: "fixed" | "real") => void;
  utilitiesEstimate: number;
  setUtilitiesEstimate: (v: number) => void;
  availableFrom: string;
  setAvailableFrom: (v: string) => void;
  availableUntil: string;
  setAvailableUntil: (v: string) => void;
  minPeriod: string;
  setMinPeriod: (v: string) => void;
  maxPeriod: string;
  setMaxPeriod: (v: string) => void;
  faixas: Record<string, boolean>;
  setFaixas: (fn: (s: Record<string, boolean>) => Record<string, boolean>) => void;
  garantias: Record<string, boolean>;
  setGarantias: (fn: (s: Record<string, boolean>) => Record<string, boolean>) => void;
  prepFee: number;
  setPrepFee: (v: number) => void;
  issuesInvoice: boolean;
  setIssuesInvoice: (fn: (v: boolean) => boolean) => void;
  negociacao: Negociacao;
  setNegociacao: (n: Negociacao) => void;
  limites: LimitesPrivados;
  setLimites: (l: LimitesPrivados) => void;
  erros: Record<string, string>;
}) {
  const aluguel = Number(p.monthlyPrice) || 0;
  // E1054 + E1061: a caução calculada que a revisão mostra (E1050), da mesma função — a da página do imóvel.
  const caucao = caucaoDoAnuncio(aluguel, Number(p.minPeriod) || 30);
  // E110: um horizonte só no Passo 8 — o exemplo do texto acompanha os meses do simulador.
  const [mesesExemplo, setMesesExemplo] = useState(MESES_EXEMPLO);
  const condo = Number(p.condoFee) || 0;
  // E139: o Passo 8 inteiro sai da mesma conta (calcularTudoIncluido → contaDoPeriodo) e da mesma taxa (a da faixa do dono).
  const campos = { monthlyPrice: aluguel, condoFee: condo, utilitiesMode: p.utilitiesMode, utilitiesEstimate: p.utilitiesEstimate } as CamposTotalMes;
  const mes = calcularTudoIncluido(campos);
  const [taxa, setTaxa] = useState(TAXA_COMISSAO_PADRAO);
  useEffect(() => {
    let vivo = true;
    taxaDoMeuNovoAnuncio().then((t) => vivo && setTaxa(t)).catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);
  // E1322: a disponibilidade nasce sem resposta — uma data, ou "Já está livre" (grava a data do dia).
  const jaLivre = modoDisponibilidade(p.availableFrom, hojeBR()) === "livre";
  // E1328 (Passo 9): "Escolher a data" sem data ainda é uma escolha (abre o calendário); sem toque, vale o que está gravado.
  const [escolhaDisp, setEscolhaDisp] = useState<"livre" | "data" | null>(null);
  const modoDisp = escolhaDisp ?? (jaLivre ? "livre" : p.availableFrom ? "data" : null);
  const janelaCurta = erroJanelaDisponivel(p.availableFrom, p.availableUntil, p.minPeriod);
  const escolhasGarantia = escolhasDeGarantiaNoCadastro();
  const vePreco = p.parte !== "disponibilidade";
  const temSugestaoPreco = p.sugestaoPreco != null && p.sugestaoPreco > 0;
  const veDisponibilidade = p.parte !== "preco";
  // ORDEM-DUET-2330 (Cadastro v2, divergência #10): o Passo 8 na moldura e no padrão visual do v2 aprovado, com a vista
  // partilhada com o protótipo (PrecoVista) — SÓ DESENHO. Os textos, as contas, o simulador, a taxa e os "set" são os de
  // sempre; mudam o contentor (a grade de 6), a tipografia (rótulos text-sm, sem text-xs), os campos (h-12, rounded-lg),
  // o erro do v2, a sugestão em link, o consumo em linhas de rádio e os cartões (brancos, com a borda do v2).
  const condominio = (
    <div key="condominio">
      <label htmlFor="condominio" className="text-sm font-semibold text-ink">
        Condomínio (R$/mês)
      </label>
      <CampoReais semPrefixo centavos id="condominio" value={p.condoFee === "" ? null : Number(p.condoFee)} onChange={(v) => p.setCondoFee(v == null ? "" : String(v))} placeholder="0" className={cn(CLASSE_CAMPO_V2, "border-line")} testid="cadastro-condominio" />
      <p className="mt-2 text-sm text-muted">{condo > 0 ? `${formatBRL(condo)}/mês` : "Deixe 0 se não houver."}</p>
    </div>
  );
  const consumo = (
    <fieldset key="consumo" data-testid="v2-consumo">
      <legend className="text-sm font-semibold text-ink">
        Despesas de consumo (água, luz, gás)
        <MarcaSugerido ativo={p.sugerido("consumo") && p.utilitiesMode === "fixed"} />
      </legend>
      <div className="mt-2 grid gap-2">
        {(["fixed", "real"] as const).map((m) => (
          <LinhaEscolha key={m} nome="consumo" valor={m} escolhido={p.utilitiesMode === m} aoEscolher={() => p.setUtilitiesMode(m)} testid={`consumo-${m}`}>
            {m === "fixed" ? "Valor fixo estimado" : "Consumo real"}
          </LinhaEscolha>
        ))}
      </div>
      {p.utilitiesMode === "fixed" ? (
        <div className="mt-3">
          <p className="text-sm text-muted">
            Estimativa pelo número de quartos; ajuste pelas suas contas. O morador paga um valor fixo por mês junto do
            valor mensal; se o consumo real passar cerca de 20% da estimativa, há cláusula de ajuste com comprovante.
          </p>
          <label htmlFor="consumo" className="mt-3 block text-sm font-semibold text-ink">
            Estimativa (R$/mês)
          </label>
          <CampoReais
            semPrefixo
            centavos
            id="consumo"
            value={p.utilitiesEstimate || null}
            onChange={(v) => {
              p.setUtilitiesEstimate(v ?? 0);
              p.tirarSugestao("consumo");
            }}
            placeholder="200"
            className={cn(CLASSE_CAMPO_V2, "border-line")}
            testid="cadastro-consumo"
          />
          {p.sugestaoConsumo != null && p.sugestaoConsumo > 0 && (
            <LinhaSugestao
              testid="consumo-sugestao"
              texto={textoSugestaoConsumo(Number(p.bedrooms) || 1, formatBRL(p.sugestaoConsumo))}
              rotulo={ROTULO_USAR_SUGESTAO}
              aoUsar={() => p.setUtilitiesEstimate(p.sugestaoConsumo as number)}
              testidBotao="usar-sugestao-consumo"
            />
          )}
        </div>
      ) : p.utilitiesMode === "real" ? (
        <p className="mt-3 text-sm text-muted">O morador paga água, luz e gás pelo consumo real, pelo valor das faturas.</p>
      ) : null}
    </fieldset>
  );
  const previa =
    aluguel > 0 ? (
      <div className="rounded-lg border border-line bg-white p-4" data-testid="v2-preco-previa">
        <p className="text-sm font-semibold text-muted">Prévia do que o morador vê no anúncio</p>
        {/* L2-A item 24 e E139: o mesmo cálculo da busca e do cartão (calcularTudoIncluido), com a conta aberta. */}
        <p className="mt-1 font-title text-2xl font-semibold text-forest" data-testid="cadastro-tudo-incluido">
          {formatBRL(mes.total)}
          <span className="text-sm font-normal text-muted">/mês tudo incluído</span>
        </p>
        {mes.temExtras && (
          <p className="mt-1 text-sm text-ink" data-testid="previa-conta">
            {parcelasDoMes(mes)}
          </p>
        )}
        <p className="mt-2 flex items-start gap-2 text-sm text-muted">
          <ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-sage" />
          <span>O morador paga direto a você.</span>
        </p>
      </div>
    ) : null;
  const garantia = (
    <div className="rounded-lg border border-line bg-white p-4" data-testid="v2-garantia">
      <p className="text-sm font-semibold text-ink">Garantia</p>
      {/* E1322: a caução é a regra fixa (E1225), dita como informação — não é escolha nem botão. */}
      <p className="mt-2 text-sm text-ink" data-testid="preco-caucao-regra">
        {TEXTO_CAUCAO_CADASTRO}
      </p>
      <p className="mt-1 text-sm text-muted">A caução em dinheiro vai para uma conta poupança, como manda a lei — a plataforma não tem acesso.</p>
      {/* E1054: o valor calculado da caução, a mesma conta e o mesmo rótulo da revisão (E1050). */}
      {caucao != null && (
        <p className="mt-2 flex items-baseline justify-between gap-3 text-sm" data-testid="preco-caucao-valor">
          <span className="text-muted">{caucao.rotulo}</span>
          <span className="font-semibold text-ink">{formatBRL(caucao.valor)}</span>
        </p>
      )}
      {/* O seguro-fiança é escolha real só com a flag do garantidor ligada (E1317); nasce sem marca. */}
      {escolhasGarantia.length > 0 && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {escolhasGarantia.map((g) => (
            <CartaoEscolha papel="pressed" on={!!p.garantias[g.key]} key={g.key} onClick={() => p.setGarantias((s) => ({ ...s, [g.key]: !s[g.key] }))} rotulo={`Aceito ${g.label}`} />
          ))}
        </div>
      )}
    </div>
  );
  const resto = (
    <>
      <BlocoNegociacao valor={p.negociacao} onValor={p.setNegociacao} limites={p.limites} onLimites={p.setLimites} valorMensal={aluguel} />
      <div>
        <label htmlFor="taxa-preparacao" className="text-sm font-semibold text-ink">
          Taxa de preparação (R$, única)
        </label>
        <CampoReais semPrefixo centavos id="taxa-preparacao" value={p.prepFee || null} onChange={(v) => p.setPrepFee(v ?? 0)} placeholder="450" className={cn(CLASSE_CAMPO_V2, "border-line")} />
        <p className="mt-2 text-sm text-muted">Limpeza profunda antes da entrada, cobrada uma única vez.</p>
      </div>
      {SELO_NF_UI && (
        <Toggle
          checked={p.issuesInvoice}
          onChange={() => p.setIssuesInvoice((v) => !v)}
          label="Este imóvel emite Nota Fiscal do valor mensal"
          hint="Decisivo para o público corporativo (reembolso pela empresa)."
        />
      )}
    </>
  );
  // E1328 (etapa D, Passo 9): o passo é o do protótipo aprovado, com a mesma peça (DisponibilidadeVista) — "Já está
  // livre" ou "Escolher a data" (o calendário em linha), nada escolhido de início (W-3, E1322). W-1: a janela curta
  // (E137, trava o Continuar) fica junto do calendário; o resto é opcional e mora em grupos fechados, que abrem
  // sozinhos quando a janela curta aponta para eles.
  const disponibilidade = veDisponibilidade ? (
    <>
          <DisponibilidadeVista
            modo={modoDisp}
            data={modoDisp === "data" ? p.availableFrom : ""}
            min={hojeBR()}
            erro={null}
            estadia={DISPONIBILIDADE.estadia(Number(p.minPeriod) || 30, Number(p.maxPeriod) || 180)}
            aoLivre={() => {
              setEscolhaDisp("livre");
              p.setAvailableFrom(hojeBR());
            }}
            aoEscolherData={() => {
              setEscolhaDisp("data");
              if (jaLivre) p.setAvailableFrom("");
            }}
            aoData={p.setAvailableFrom}
            junto={
              janelaCurta ? (
                <p role="alert" className="mt-2 text-sm font-semibold text-red-700" data-testid="janela-curta">
                  {janelaCurta}
                </p>
              ) : null
            }
          />
          <GruposFechados
            grupos={[
              {
                id: "ate",
                titulo: DISPONIBILIDADE.grupos.ate,
                aberto: !!janelaCurta,
                conteudo: (
                  <div className="pb-4">
                    <Labeled label="Disponível até" ajuda="(opcional)">
                      <CampoDataUnico value={p.availableUntil} onChange={p.setAvailableUntil} ariaLabel="Disponível até" min={p.availableFrom || hojeBR()} testid="disponivel-ate" />
                    </Labeled>
                  </div>
                ),
              },
              {
                id: "prazo",
                titulo: DISPONIBILIDADE.grupos.prazo,
                aberto: !!janelaCurta,
                conteudo: (
                  <div className="pb-4">
                    {/* E193: escolha única em cartões (antes, listas suspensas). */}
                    <fieldset>
                      <legend className="text-sm font-medium text-ink">Duração mínima</legend>
                      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Duração mínima">
                        {["30", "60", "90", "180"].map((d) => (
                          <CartaoEscolha key={d} on={p.minPeriod === d} onClick={() => p.setMinPeriod(d)} rotulo={`${d} dias`} testid={`duracao-minima-${d}`} />
                        ))}
                      </div>
                    </fieldset>
                    <fieldset className="mt-3">
                      <legend className="text-sm font-medium text-ink">Duração máxima</legend>
                      <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Duração máxima">
                        {["90", "180"].map((d) => (
                          <CartaoEscolha key={d} on={p.maxPeriod === d} onClick={() => p.setMaxPeriod(d)} rotulo={`${d} dias`} testid={`duracao-maxima-${d}`} />
                        ))}
                      </div>
                    </fieldset>
                    {/* Decisão do Daniel (11/12): 30 a 180 dias, trava da plataforma, em dias corridos. */}
                    <p className="mt-3 text-xs text-muted" data-testid="limites-estadia">{TEXTO_LIMITES_ESTADIA}</p>
                  </div>
                ),
              },
              {
                id: "calendario",
                titulo: DISPONIBILIDADE.grupos.calendario,
                conteudo: (
                  // E44: o calendário do imóvel já no cadastro — a mesma grade do editor (bloquear, importar e exportar .ics).
                  <div className="pb-4" data-testid="calendario-etapa">
                    {p.imovelId ? (
                      <BlockCalendar propertyId={p.imovelId} />
                    ) : (
                      <p className="text-sm text-muted" data-testid="calendario-etapa-aguardando">
                        O calendário aparece assim que o rascunho for salvo (leva alguns segundos).
                      </p>
                    )}
                  </div>
                ),
              },
              {
                id: "faixas",
                titulo: DISPONIBILIDADE.grupos.faixas,
                conteudo: (
                  <div className="pb-4">
                    <p className="mb-3 text-xs text-muted">Cada faixa tem regras próprias. Marque as que você aceita.</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {FAIXAS.map((f) => (
                        <div key={f.key}>
                          <CartaoEscolha papel="pressed" on={!!p.faixas[f.key]} onClick={() => p.setFaixas((s) => ({ ...s, [f.key]: !s[f.key] }))} rotulo={`${f.label} · ${f.resumo}`} />
                          {p.faixas[f.key] && <p className="ml-1 mt-1 text-xs text-muted">{f.aviso}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                ),
              },
            ]}
          />
    </>
  ) : null;
  if (!vePreco) {
    return (
      // E1328 (Passo 9): a Disponibilidade é a do protótipo (vista e grupos).
      <div data-testid="etapa-disponibilidade">{disponibilidade}</div>
    );
  }
  return (
    <PrecoVista
      testid="etapa-preco"
      campo={{
        id: "preco",
        rotulo: "Valor mensal (sem condomínio e contas)",
        juntoRotulo: <MarcaSugerido ativo={p.sugerido("preco")} />,
        controlo: (
          <CampoReais
            semPrefixo
            id="preco"
            value={p.monthlyPrice === "" ? null : Number(p.monthlyPrice)}
            onChange={(v) => {
              p.setMonthlyPrice(v == null ? "" : String(v));
              p.tirarSugestao("preco");
            }}
            placeholder="3.200"
            className={cn(CLASSE_CAMPO_V2, p.erros.preco ? "border-red-700" : "border-line")}
            ariaDescribedBy={p.erros.preco ? "preco-erro" : temSugestaoPreco ? "preco-sugestao" : undefined}
            testid="cadastro-preco"
          />
        ),
        erro: p.erros.preco ?? null,
        sugestao: temSugestaoPreco ? (
          <LinhaSugestao
            id="preco-sugestao"
            testid="preco-regiao"
            texto={textoSugestaoPreco(formatBRL(p.sugestaoPreco as number))}
            rotulo={ROTULO_USAR_SUGESTAO}
            aoUsar={() => p.setMonthlyPrice(String(p.sugestaoPreco))}
            testidBotao="usar-sugestao-preco"
          />
        ) : p.semParecidos ? (
          <p className="mt-2 text-sm text-muted" data-testid="preco-sem-parecidos">
            {TEXTO_SEM_PARECIDOS}
          </p>
        ) : null,
      }}
      grelha={[condominio, consumo]}
      depoisDaGrelha={previa}
      caucao={garantia}
      simulador={
        <>
          {/* E139/E151: o simulador explica a taxa da faixa, com os meses que o dono escolhe. E292-bis ("a Viva só conecta"):
              saiu o comparativo do Airbnb (a taxa dele e o "preço sugerido" de equivalência eram conta da Viva). */}
          <SimuladorBolso compacto valorMensal={aluguel} mesesIniciais={mesesExemplo} onMeses={setMesesExemplo} campos={campos} taxa={taxa} />
          {/* E399-C: o link do anúncio no Airbnb (só com a chave; o servidor guarda só o número do anúncio). */}
          {PRECO_JUSTO_COMPARADOR && p.imovelId && <CampoLinkAirbnb imovelId={p.imovelId} />}
        </>
      }
      depois={
        <>
          {/* Sem parte (tudo junto): a disponibilidade entre o preço e a negociação, como sempre. */}
          {disponibilidade}
          {resto}
        </>
      }
    />
  );
}
