import { FormulaDoTotal } from "@/components/property/formula-total";
import { isExemplo } from "@/lib/demo-listing";
import { FileText, MapPinned } from "lucide-react";
import type { Property } from "@/lib/types";
import { hojeBR, formatBRL } from "@/lib/utils";
import { calcularTotalMensal, estadiaDoImovel, estadiaDoImovelEmDias, formatBRLExato, TEXTO_SEM_TAXA_PLATAFORMA } from "@/lib/precos";
import { SELO_NF_UI } from "@/lib/flags";
import { LINHA_CAUCAO, linhasDeTaxas } from "@/lib/reserva-imovel";
import { limpezasUnicasDoAnuncio, totalDaPagina } from "@/lib/cartao-modelo";
import { fraseDescontoCard, ROTULO_VALOR_FIXO } from "@/lib/anuncio/negociacao";
import { notaDataCalculada, rotuloPreco } from "@/lib/cartao-preco";
import { dataDisponivelPublica } from "@/lib/imovel-pagina";
import { composicaoDoMes } from "@/lib/cartao-estadia";
import { FRASE_NAO_SEGURA_DINHEIRO } from "@/config/dinheiro";
import { PainelPrecoFixo } from "@/components/property/painel-preco-fixo";

/** Formata uma data ISO (YYYY-MM-DD) para DD/MM/AAAA. */
function formatDate(iso?: string): string | null {
  if (!iso) return null;
  const [y, m, d] = iso.slice(0, 10).split("-");
  return d && m && y ? `${d}/${m}/${y}` : null;
}

/**
 * Data de disponibilidade FUTURA em pt-BR, ou null se a data já passou (ou é
 * hoje) — nesse caso a UI mostra "Disponível agora" (A7 do E2E: nada de data no
 * passado). Compara strings ISO (yyyy-mm-dd), sem fuso.
 */
function disponivelFuturo(iso?: string): string | null {
  if (!iso) return null;
  const dia = iso.slice(0, 10);
  const hoje = hojeBR();
  return dia > hoje ? formatDate(dia) : null;
}

/**
 * Cartão lateral (fixo no desktop, empilhado no celular — Prompt 41): no topo "R$ X/mês · R$ Y em N meses"
 * (N = 1 → só "/mês", a regra do cartão da busca), "A Viva não segura dinheiro", o detalhamento do total do mês,
 * os pagamentos fora do total, a disponibilidade e as ações (recebidas via `actions`, com UM primário: "Solicitar").
 * O cartão fica preso ao rolar; se for mais alto que a tela, rola com a página até a base e prende por ela (E528: sem
 * rolagem própria cortando o topo e os campos de baixo). A frase
 * "não segura dinheiro" fica só no topo (sem repetir no pé, para o cartão caber na coluna até as Avaliações).
 */
export function PriceCard({ property, actions, meses = 1, dias = null, estadiaMinimaAviso = null, disponivelDesde = null }: { property: Property; actions: React.ReactNode; meses?: number; dias?: number | null; /** E725: duração escolhida abaixo do mínimo (em dias do mínimo): mostra só o aviso, sem total da estadia. */ estadiaMinimaAviso?: number | null; /** E673: a primeira entrada possível (olhando os períodos ocupados); sem ela, a data do cadastro. */ disponivelDesde?: string | null }) {
  // Custo total do mês pela FONTE ÚNICA — o mesmo número do cartão da busca e da barra do celular.
  const mes = calcularTotalMensal(property);
  // E1322: a data pública só existe sobre uma data declarada pelo dono; a calculada (E673) só vale sobre ela.
  const dataPublica = dataDisponivelPublica(disponivelDesde, property.availableFrom);
  const preco = rotuloPreco({ mensal: mes.total, meses, disponivelEm: dataPublica ?? undefined });
  // E254-A: o total do período pela mesma função da prévia do Passo 10 e do cartão de Meus anúncios — com a limpeza de
  // saída somada e discriminada na conta (ela segue fora do "Total por mês", na linha própria abaixo).
  // E562 (telas): com as datas escolhidas, o total da estadia em DIAS exatos (a mesma regra da proposta):
  // "Total da estadia (43 dias): R$ 4.671,67 · 1 mês + 13 dias". Sem datas, a duração da busca/estadia mínima em meses.
  const estadiaDias = dias ? estadiaDoImovelEmDias(property, dias) : null;
  // E756: o total do período pela regra única (N × total do mês + limpezas de preparação e de saída) também com 1 mês — o MESMO
  // número do cartão da busca, da barra do celular e da prévia do dono —, sempre com a conta aberta embaixo.
  const estadia = !estadiaDias && estadiaMinimaAviso == null ? estadiaDoImovel(property, Math.max(1, meses)) : null;
  // I3 (regra final, ORDEM-DUET-2004): o mesmo rótulo dá o mesmo número — "Total por N meses" = mensal × N, igual ao
  // cartão da busca e à barra do celular. As limpezas únicas (obrigatórias) ficam numa linha à parte, fora do total.
  const totalPagina = estadia ? totalDaPagina(property, meses) : null;
  const limpezas = estadia ? limpezasUnicasDoAnuncio(property) : null;
  const availableFrom = disponivelFuturo(dataPublica ?? undefined);
  // E702: a data calculada (E673) diz de onde vem quando difere da do cadastro.
  const notaData = availableFrom ? notaDataCalculada(disponivelDesde, property.availableFrom, property.minPeriodDays) : null;

  return (
    // E528 (D14): sem altura máxima nem rolagem própria — o painel fixo prende pelo topo ou, se não couber, pela base.
    <PainelPrecoFixo>
      {/* E724 (Phoenix/RELATORIO-002, A3): no anúncio de exemplo o aviso vem PRIMEIRO, no topo do cartão — antes de qualquer
          data, valor ou total —, e não só abaixo dos campos. */}
      {isExemplo(property.id) && (
        <p className="mb-3 rounded-lg bg-sage-100 px-3 py-2 text-sm font-medium text-forest" data-testid="cartao-exemplo-aviso">
          Anúncio de exemplo: serve para você ver como a Viva funciona. Nenhuma solicitação é enviada a ninguém.
        </p>
      )}
      <p className="tabular-nums" data-testid="cartao-lateral-preco">
        <span className="text-xl font-semibold text-ink" data-testid="cartao-lateral-mes">
          {preco.valor}
        </span>
        <span className="text-sm text-ink">/mês</span>
        {totalPagina && (
          <span className="text-sm text-muted" data-testid="cartao-lateral-estadia">
            {" "}
            · {totalPagina.texto}
          </span>
        )}
      </p>
      {/* E899: a composição do mês saiu do cartão da busca e fica aqui, perto do preço, pela MESMA função (composicaoDoMes):
          as parcelas que somam o /mês ou, com as contas medidas, o aviso de que água, luz e gás ficam fora do total. */}
      <p className="mt-1 text-xs text-muted tabular-nums" data-testid="cartao-lateral-mes-composicao">
        {composicaoDoMes(property)}
      </p>
      {estadiaMinimaAviso != null && (
        <p className="text-sm font-medium text-ink" data-testid="cartao-lateral-estadia-minima" role="status">
          Estadia mínima de {estadiaMinimaAviso} dias.
        </p>
      )}
      {estadiaDias && (
        <>
          <p className="text-sm text-ink tabular-nums" data-testid="cartao-lateral-estadia">
            {estadiaDias.rotulo}: <strong>{formatBRLExato(estadiaDias.total)}</strong> · {estadiaDias.periodo}
          </p>
          <FormulaDoTotal conta={estadiaDias.conta} total={formatBRLExato(estadiaDias.total)} testid="cartao-lateral-estadia-conta" />
        </>
      )}
      {totalPagina && (
        <FormulaDoTotal conta={`${totalPagina.meses} × ${formatBRL(mes.total)}`} testid="cartao-lateral-estadia-conta" />
      )}
      {limpezas && (
        <p className="mt-1 text-xs text-ink tabular-nums" data-testid="linha-limpezas-unicas">
          {limpezas.linha}
        </p>
      )}
      <p className="mb-4 text-xs text-muted" data-testid="cartao-nao-segura">
        {FRASE_NAO_SEGURA_DINHEIRO}: o valor vai direto ao proprietário.
      </p>
      <p className="text-sm font-semibold text-ink">Quanto você paga por mês</p>
      <ul data-testid="total-mensal" className="mt-2 space-y-2 text-sm">
        {mes.linhas.map((l) => (
          <li key={l.chave} data-taxa={l.chave === "contas" ? "consumo" : l.chave} className="flex items-baseline justify-between gap-3">
            <span className={l.chave === "mensal" ? "font-medium text-ink" : "text-muted"}>{l.rotulo}</span>
            <span className={l.chave === "viva" ? "font-semibold text-forest" : "font-medium text-ink"}>{l.incluida ? "incluída" : formatBRL(l.valor)}</span>
          </li>
        ))}
        <li data-testid="total-por-mes" className="flex items-baseline justify-between gap-3 border-t border-line pt-2">
          <span className="font-semibold text-ink">Total por mês</span>
          <span className="text-xl font-semibold tabular-nums text-forest">{formatBRL(mes.total)}</span>
        </li>
      </ul>
      {/* I3 (delta da Charlie): o benefício real do morador, uma vez só, logo abaixo do Total por mês (nunca nos cartões). */}
      <p className="mt-1 text-sm font-medium text-forest" data-testid="sem-taxa-plataforma">{TEXTO_SEM_TAXA_PLATAFORMA}</p>
      <p className="mt-1 text-xs text-muted" data-testid="iptu-nota">IPTU não incluso no total.{mes.contasMedidas && " Água, luz e gás medidos à parte."}{mes.contasNaoInformadas && " Água, luz e gás não informados neste anúncio."}</p>
      {/* Negociação configurada pelo dono (prompt 17 §8): "Valor fixo" ou o desconto por estadia mais longa. */}
      {property.negociacao && (
        <div className="mt-2 flex flex-wrap gap-2" data-testid="negociacao-anuncio">
          {!property.negociacao.aceita && (
            <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-semibold text-ink">{ROTULO_VALOR_FIXO}</span>
          )}
          {property.negociacao.aceita && (
            <span className="rounded-full bg-sage-100 px-3 py-1 text-xs font-semibold text-forest">Aceita negociar</span>
          )}
          {fraseDescontoCard(property.negociacao.descontos) && (
            <span className="rounded-full bg-champagne/30 px-3 py-1 text-xs font-semibold text-forest" data-testid="desconto-estadia">
              {fraseDescontoCard(property.negociacao.descontos)}
            </span>
          )}
        </div>
      )}

      {/* Fora do total: pagamentos únicos, pet e Caução (devolvida após a conferência de saída). */}
      <ul data-testid="taxas-itemizadas" className="mt-3 space-y-2 rounded-lg bg-surface-2 px-3 py-3 text-sm">
        <li className="text-xs font-semibold uppercase text-muted">Fora do total mensal</li>
        {linhasDeTaxas(property, dias)
          .filter((l) => ["preparacao", "saida", "pet", "caucao"].includes(l.chave))
          .map((l) => (
            <li key={l.chave} data-taxa={l.chave} className={l.chave === "caucao" ? "border-t border-line pt-2" : undefined}>
              <div className="flex items-baseline justify-between gap-3 text-ink">
                <span className="text-muted">{l.rotulo}</span>
                {l.valor && <span className="font-medium">{l.valor}</span>}
              </div>
              {l.chave === "caucao" ? (
                <>
                  {/* I3: a caução em linha separada, pela regra — nunca dentro de um total. */}
                  <p className="text-xs text-ink" data-testid="linha-caucao">{LINHA_CAUCAO}</p>
                </>
              ) : (
                l.nota && <p className="text-xs text-muted">{l.nota}</p>
              )}
            </li>
          ))}
        {SELO_NF_UI && property.issuesInvoice && (
          <li className="inline-flex items-center gap-1 text-xs font-medium text-blue-700">
            <FileText className="h-3.5 w-3.5" /> Emite Nota Fiscal do valor mensal
          </li>
        )}
      </ul>

      {/* Ações (Enviar candidatura / Enviar mensagem / WhatsApp) — vêm da página. E528: o total mensal de novo logo acima, para
          quem preenche o formulário (embaixo do painel, que não prende quando é mais alto que a janela) não perder o valor. */}
      <p className="mt-3 flex items-baseline justify-between gap-3 border-t border-line pt-3 text-sm" data-testid="total-junto-da-acao">
        <span className="font-semibold text-ink">Total por mês</span>{" "}
        <span className="text-lg font-semibold tabular-nums text-forest">{formatBRL(mes.total)}</span>
      </p>
      <div className="mt-3">{actions}</div>

      {dataPublica && (
        <p className="mt-4 inline-flex items-center gap-2 text-sm text-sage">
          <span className="h-2 w-2 rounded-full bg-sage" />
          {availableFrom ? `Disponível a partir de ${availableFrom}` : "Disponível agora"}
        </p>
      )}
      {notaData && (
        <p className="mt-1 text-xs text-muted" data-testid="cartao-data-calculada">
          {notaData}
        </p>
      )}

      <p className="mt-4 flex items-start gap-2 text-xs text-muted">
        <MapPinned className="mt-1 h-3.5 w-3.5 shrink-0" />
        Endereço exato liberado após o aceite da candidatura. Antes, mostramos a região
        aproximada ({property.neighborhood}).
      </p>
    </PainelPrecoFixo>
  );
}
