"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { CampoReais } from "@/components/ui/campo-reais";
import { CalendarioBR } from "@/components/ui/calendario-br";
import { SimuladorBolso } from "@/components/precos/simulador-bolso";
import { TAXA_COMISSAO_PADRAO } from "@/lib/cobranca/regra";
import { REGRA_CAUCAO } from "@/lib/caucao-regra";
import { cn, formatBRL } from "@/lib/utils";
import { DECLARACOES_ENSAIO, ENTRADAS_ENSAIO, ETAPAS, SUGESTAO_PRECO_ENSAIO, rotaDoPrototipo, totalDePendencias, type Estado } from "@/lib/prototipos/cadastro/fixtures";
import { DISPONIBILIDADE, ENTRADA, ESTADO_IDENTIDADE, PRECO, REGRAS, REVISAO, TEXTO_IDENTIDADE, TITULO } from "@/lib/prototipos/cadastro/textos";
import { ErroCampo, LinhaEscolha } from "./campos";
import { useRascunhoVivo } from "./rascunho-vivo";

type Props = { estado: Estado; erro: string | null };

/** Passo 6 — Regras: interruptores, cada um com a consequência numa linha; e como se entra no imóvel (obrigatório). */
export function EtapaRegras({ erro }: Props) {
  const { r, mudar } = useRascunhoVivo();
  return (
    <div>
      <ul className="divide-y divide-line rounded-lg border border-line bg-white">
        {REGRAS.map((g) => {
          const ligado = r.regras[g.chave] === true;
          return (
            <li key={g.chave} className="flex min-h-16 items-center justify-between gap-4 px-4 py-3" data-testid={`v2-regra-${g.chave}`}>
              <div>
                <p className="text-base font-semibold text-ink">{g.rotulo}</p>
                <p className="text-sm text-muted">{g.consequencia}</p>
              </div>
              <Switch checked={ligado} onChange={(v) => mudar({ regras: { ...r.regras, [g.chave]: v } })} label={g.rotulo} />
            </li>
          );
        })}
      </ul>
      <fieldset className="mt-8" aria-describedby={erro ? "entrada-erro" : "entrada-ajuda"}>
        <legend className="text-base font-semibold text-ink">{ENTRADA.pergunta}</legend>
        <p id="entrada-ajuda" className="mt-1 text-sm text-muted">
          {ENTRADA.ajuda}
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {ENTRADAS_ENSAIO.map((e) => (
            <LinhaEscolha key={e} nome="entrada" valor={e} escolhido={r.regras.entrada === e} aoEscolher={() => mudar({ regras: { ...r.regras, entrada: e } })}>
              {e}
            </LinhaEscolha>
          ))}
        </div>
        {erro && <ErroCampo id="entrada-erro">{erro}</ErroCampo>}
      </fieldset>
    </div>
  );
}

/** Passo 7 — Título e descrição: contadores de caracteres; o título muda ao vivo na prévia; a sugestão fica marcada. */
export function EtapaTitulo({ erro }: Props) {
  const { r, mudar } = useRascunhoVivo();
  const [descricao, setDescricao] = useState(erro ? "Apartamento perto da UFU." : r.descricao);
  const sugestao = r.tipo ? `Apartamento mobiliado no ${r.endereco.bairro || "bairro"}, com ${r.quartos} quartos e mesa de trabalho` : null;
  return (
    <div className="grid gap-6">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="titulo" className="text-sm font-semibold text-ink">
            {TITULO.titulo}
          </label>
          <span className="text-xs text-muted">{TITULO.contador(r.titulo.length, TITULO.maxTitulo)}</span>
        </div>
        <input id="titulo" value={r.titulo} maxLength={TITULO.maxTitulo} onChange={(e) => mudar({ titulo: e.target.value })} className="mt-2 h-12 w-full rounded-lg border border-line bg-white px-3 text-base text-ink" data-testid="v2-titulo" />
      </div>
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="descricao" className="text-sm font-semibold text-ink">
            {TITULO.descricao}
          </label>
          <span className={cn("text-xs", erro ? "font-semibold text-red-700" : "text-muted")}>{TITULO.contador(descricao.length, TITULO.maxDescricao)}</span>
        </div>
        <textarea
          id="descricao"
          rows={5}
          value={descricao}
          maxLength={TITULO.maxDescricao}
          onChange={(e) => setDescricao(e.target.value)}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? "descricao-erro" : undefined}
          className={cn("mt-2 w-full rounded-lg border bg-white px-3 py-3 text-base text-ink", erro ? "border-red-700" : "border-line")}
        />
        {erro && <ErroCampo id="descricao-erro">{erro}</ErroCampo>}
      </div>
      {sugestao && (
        <section className="rounded-lg border border-dashed border-ink bg-white p-4" aria-labelledby="sugestao-titulo" data-testid="v2-sugestao-ia">
          <p id="sugestao-titulo" className="text-sm font-semibold text-ink">
            <span className="rounded-full border border-line px-2 py-1 text-xs">{TITULO.sugestao}</span>
          </p>
          <p className="mt-3 text-base text-ink">{sugestao}</p>
          <p className="mt-1 text-sm text-muted">{TITULO.sugestaoAjuda}</p>
          <button type="button" onClick={() => mudar({ titulo: sugestao.slice(0, TITULO.maxTitulo) })} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-forest underline underline-offset-4">
            {TITULO.usar}
          </button>
        </section>
      )}
    </div>
  );
}

/** Passo 8 — Preço (W-3): o campo nasce vazio, a sugestão numa linha com "Usar a sugestão"; por baixo, a conta da casa. */
export function EtapaPreco({ erro }: Props) {
  const { r, mudar } = useRascunhoVivo();
  const preco = erro ? 0 : r.preco;
  return (
    <div className="grid gap-6">
      <div>
        <label htmlFor="preco" className="text-sm font-semibold text-ink">
          {PRECO.campo}
        </label>
        <CampoReais
          semPrefixo
          id="preco"
          value={preco}
          onChange={(v) => mudar({ preco: v ?? null })}
          className={cn("mt-2 h-12 w-full rounded-lg border bg-white px-3 text-base text-ink", erro ? "border-red-700" : "border-line")}
          ariaDescribedBy={erro ? "preco-erro" : "preco-sugestao"}
          testid="v2-preco"
        />
        {erro && <ErroCampo id="preco-erro">{erro}</ErroCampo>}
        <p id="preco-sugestao" className="mt-2 flex flex-wrap items-center gap-x-3 text-sm text-muted" data-testid="v2-preco-sugestao">
          {PRECO.sugestao(formatBRL(SUGESTAO_PRECO_ENSAIO))}
          <button type="button" onClick={() => mudar({ preco: SUGESTAO_PRECO_ENSAIO })} className="inline-flex min-h-11 items-center font-semibold text-forest underline underline-offset-4" data-testid="v2-usar-sugestao">
            {PRECO.usar}
          </button>
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="condominio" className="text-sm font-semibold text-ink">
            {PRECO.condominio}
          </label>
          <CampoReais semPrefixo id="condominio" value={r.condominio || null} onChange={(v) => mudar({ condominio: v ?? 0 })} className="mt-2 h-12 w-full rounded-lg border border-line bg-white px-3 text-base text-ink" />
        </div>
        <div>
          <label htmlFor="contas" className="text-sm font-semibold text-ink">
            {PRECO.contas}
          </label>
          <CampoReais semPrefixo id="contas" value={r.contas || null} onChange={(v) => mudar({ contas: v ?? 0 })} className="mt-2 h-12 w-full rounded-lg border border-line bg-white px-3 text-base text-ink" />
        </div>
      </div>
      <p className="text-sm text-ink" data-testid="v2-caucao">
        {PRECO.caucao(REGRA_CAUCAO)}
      </p>
      {preco ? (
        <SimuladorBolso compacto valorMensal={preco} campos={{ monthlyPrice: preco, condoFee: r.condominio, utilitiesMode: "fixed", utilitiesEstimate: r.contas }} taxa={TAXA_COMISSAO_PADRAO} />
      ) : null}
    </div>
  );
}

/** Passo 9 — Disponibilidade (W-3): o calendário e a opção explícita "Já está livre"; nada escolhido de início. */
export function EtapaDisponibilidade({ erro }: Props) {
  const { r, mudar } = useRascunhoVivo();
  const [modo, setModo] = useState<"livre" | "data" | null>(erro ? "data" : r.disponivel === "livre" ? "livre" : r.disponivel ? "data" : null);
  const campo = useRef<HTMLDivElement>(null);
  return (
    <div>
      <fieldset className="grid gap-2" aria-describedby={erro ? "data-erro" : undefined}>
        <legend className="sr-only">Disponibilidade</legend>
        <LinhaEscolha nome="disponivel" valor="livre" escolhido={modo === "livre"} aoEscolher={() => { setModo("livre"); mudar({ disponivel: "livre" }); }} testid="v2-ja-livre">
          {DISPONIBILIDADE.livre}
        </LinhaEscolha>
        <LinhaEscolha nome="disponivel" valor="data" escolhido={modo === "data"} aoEscolher={() => setModo("data")} testid="v2-escolher-data">
          {DISPONIBILIDADE.data}
        </LinhaEscolha>
      </fieldset>
      {modo === "data" && (
        <div ref={campo} className={cn("mt-4 rounded-lg border bg-white p-4", erro ? "border-red-700" : "border-line")}>
          <CalendarioBR valor={erro ? "2026-11-20" : ""} rotulo="Disponível a partir de" aoEscolher={(iso) => mudar({ disponivel: iso })} aoFechar={() => {}} dentroDe={campo} emLinha />
          {erro && <ErroCampo id="data-erro">{erro}</ErroCampo>}
        </div>
      )}
      <p className="mt-6 text-sm text-muted">{DISPONIBILIDADE.estadia}</p>
    </div>
  );
}

/** Passo 10 — Revisão: o que falta agrupado por passo com "Resolver", a identidade (W-4), quem opera, as declarações. */
export function EtapaRevisao({ estado, erro, pendencias }: Props & { pendencias: Record<number, string[]> }) {
  const { r } = useRascunhoVivo();
  const [operacao, setOperacao] = useState(r.operacao);
  const total = totalDePendencias(pendencias);
  return (
    <div className="grid gap-8">
      {erro && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700" data-testid="v2-erro">
          {erro}
        </p>
      )}
      <section aria-labelledby="falta-titulo" data-testid="v2-revisao-falta">
        <h2 id="falta-titulo" className="text-lg font-semibold text-ink">
          {total > 0 ? REVISAO.falta(total) : REVISAO.pronto}
        </h2>
        {total > 0 && (
          <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-white">
            {ETAPAS.filter((e) => (pendencias[e.n] ?? []).length > 0).map((e) => (
              <li key={e.n} className="flex items-start justify-between gap-4 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {e.n}. {e.nome}
                  </p>
                  <ul className="mt-1 text-sm text-muted">
                    {pendencias[e.n].map((i) => (
                      <li key={i}>{i}</li>
                    ))}
                  </ul>
                </div>
                {e.n !== 10 && (
                  <Link href={rotaDoPrototipo(e.n, estado)} className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-forest underline underline-offset-4" data-testid={`v2-resolver-${e.n}`}>
                    {REVISAO.resolver}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="identidade-titulo" data-testid="v2-identidade-revisao">
        <h2 id="identidade-titulo" className="text-lg font-semibold text-ink">
          {ESTADO_IDENTIDADE[r.identidade]}
        </h2>
        <p className="mt-1 text-sm text-muted">{TEXTO_IDENTIDADE}</p>
      </section>
      <fieldset>
        <legend className="text-lg font-semibold text-ink">{REVISAO.operacao}</legend>
        <div className="mt-3 grid gap-2">
          {REVISAO.operacoes.map((o) => (
            <LinhaEscolha key={o.valor} nome="operacao" valor={o.valor} escolhido={operacao === o.valor} aoEscolher={() => setOperacao(o.valor as typeof operacao)}>
              {o.rotulo}
            </LinhaEscolha>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-lg font-semibold text-ink">{REVISAO.declaracoes}</legend>
        <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-white">
          {DECLARACOES_ENSAIO.map((d) => (
            <li key={d.chave}>
              <label className="flex min-h-14 cursor-pointer items-start gap-3 px-4 py-3 text-base text-ink">
                <input type="checkbox" defaultChecked={r.declaracoes.includes(d.chave)} className="mt-1 h-6 w-6 shrink-0 accent-forest" />
                {d.rotulo}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      {/* No telemóvel o rodapé não tem lugar para o motivo ao lado do "Publicar anúncio": fica aqui, logo acima dele. */}
      {total > 0 && (
        <p className="text-sm text-muted sm:hidden" data-testid="v2-publicar-motivo">
          {REVISAO.publicarMotivo(total)}
        </p>
      )}
    </div>
  );
}
