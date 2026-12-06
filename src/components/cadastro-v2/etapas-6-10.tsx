"use client";

import Link from "next/link";
import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { CampoReais } from "@/components/ui/campo-reais";
import { SimuladorBolso } from "@/components/precos/simulador-bolso";
import { TAXA_COMISSAO_PADRAO } from "@/lib/cobranca/regra";
import { REGRA_CAUCAO } from "@/lib/caucao-regra";
import { cn, formatBRL } from "@/lib/utils";
import { DECLARACOES_ENSAIO, ENTRADAS_ENSAIO, ETAPAS, SUGESTAO_PRECO_ENSAIO, rotaDoPrototipo, totalDePendencias, type Estado } from "@/lib/prototipos/cadastro/fixtures";
import { COMODIDADES, DISPONIBILIDADE, ENTRADA, ESTADO_IDENTIDADE, PRECO, REGRAS, REVISAO, TEXTO_IDENTIDADE, TITULO } from "@/lib/prototipos/cadastro/textos";
import { ErroCampo, LinhaEscolha } from "./campos";
import { useRascunhoVivo } from "./rascunho-vivo";
import { DisponibilidadeVista } from "./etapa-disponibilidade";
import { AceiteDaRevisao, RevisaoVista } from "./etapa-revisao";
import { DocumentoVinculo, estadoDoStatus } from "@/components/anuncio/documento-vinculo";
import { TERMO_IA_TEXTO } from "@/lib/anuncio/termo-ia";
import { OPERACOES } from "@/lib/anuncio/operacao";
import { ETAPAS_ASSISTENTE } from "@/lib/anuncio/assistente-dez-etapas";
import { tipoEmCondominio } from "@/lib/amenities";
import type { DeclaracoesPasso10 } from "@/lib/anuncio/requisitos-passo10";
import { ConvencaoDoCondominio } from "@/app/(dashboard)/dashboard/imoveis/novo/declaracoes-passo10";
import { GruposFechados } from "./etapa-comodidades";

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
          <h2 id="sugestao-titulo" className="text-sm font-semibold text-ink">
            {TITULO.sugestao}
          </h2>
          <p className="mt-3 text-base text-ink">{sugestao}</p>
          <p className="mt-1 text-sm text-muted">{TITULO.sugestaoAjuda}</p>
          <button type="button" onClick={() => mudar({ titulo: sugestao.slice(0, TITULO.maxTitulo) })} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-forest underline underline-offset-4 active:text-forest-700">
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
          <button type="button" onClick={() => mudar({ preco: SUGESTAO_PRECO_ENSAIO })} className="inline-flex min-h-11 items-center font-semibold text-forest underline underline-offset-4 active:text-forest-700" data-testid="v2-usar-sugestao">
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

/**
 * Passo 9 — Disponibilidade (W-3): "Já está livre" ou "Escolher a data" (o calendário em linha); nada escolhido de início.
 * A vista é a partilhada com o real (DisponibilidadeVista). W-1 (coordenador, 06/12): os opcionais do passo real em grupos
 * fechados, com a mesma peça; o conteúdo deles vem do rascunho.
 */
export function EtapaDisponibilidade({ erro }: Props) {
  const { r, mudar } = useRascunhoVivo();
  const [modo, setModo] = useState<"livre" | "data" | null>(erro ? "data" : r.disponivel === "livre" ? "livre" : r.disponivel ? "data" : null);
  const noRascunho = <p className="pb-4 text-sm text-muted">{COMODIDADES.grupoNoRascunho}</p>;
  return (
    <>
      <DisponibilidadeVista
        modo={modo}
        data={erro ? "2026-11-20" : ""}
        erro={erro}
        estadia={DISPONIBILIDADE.estadia(30, 180)}
        aoLivre={() => {
          setModo("livre");
          mudar({ disponivel: "livre" });
        }}
        aoEscolherData={() => setModo("data")}
        aoData={(iso) => mudar({ disponivel: iso })}
      />
      <GruposFechados grupos={(["ate", "prazo", "calendario", "faixas"] as const).map((id) => ({ id, titulo: DISPONIBILIDADE.grupos[id], conteudo: noRascunho }))} />
    </>
  );
}

/**
 * Passo 10 — Revisão: o que falta agrupado por passo com "Resolver", a identidade (W-4), quem opera, as declarações.
 * W-1: os opcionais do passo real em grupos fechados, com a mesma peça (os dados da chácara só no tipo chácara); o
 * conteúdo deles vem do rascunho. Decisão de 06/12: a lista é a da função única (pendenciasDoEnsaio) e o documento e o
 * aceite resolvem-se no "Antes de publicar", depois das declarações; sem "Como fica o anúncio" (a prévia é a lateral).
 */
export function EtapaRevisao({ estado, erro, pendencias }: Props & { pendencias: Record<number, string[]> }) {
  const { r } = useRascunhoVivo();
  const [operacao, setOperacao] = useState<string | null>(r.operacao);
  const [declaracoes, setDeclaracoes] = useState<DeclaracoesPasso10>(r.declaracoes);
  const [aceite, setAceite] = useState(r.aceiteIa);
  const total = totalDePendencias(pendencias);
  // E1328 (etapa D, Passo 10): a mesma vista do assistente real; aqui, com as pendências e os rótulos do ensaio.
  const vista = (
    <RevisaoVista
      erro={erro}
      grupos={ETAPAS.filter((e) => (pendencias[e.n] ?? []).length > 0).map((e) => ({
        n: e.n,
        // Decisão de 06/12: o nome do grupo é o da função única (o mesmo do real), como as frases.
        nome: ETAPAS_ASSISTENTE[e.n - 1].titulo,
        itens: pendencias[e.n],
        resolver:
          e.n !== 10 ? (
            <Link href={rotaDoPrototipo(e.n, estado)} className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-forest underline underline-offset-4" data-testid={`v2-resolver-${e.n}`}>
              {REVISAO.resolver}
            </Link>
          ) : null,
      }))}
      total={total}
      identidade={{ titulo: ESTADO_IDENTIDADE[r.identidade], texto: TEXTO_IDENTIDADE }}
      // Decisão de 06/12, pela mesma regra: as operações e as declarações com os textos do real (legais).
      operacoes={OPERACOES}
      operacao={operacao}
      aoOperacao={setOperacao}
      declaracoes={DECLARACOES_ENSAIO.map((d) => ({
        chave: d.chave,
        rotulo: d.rotulo,
        marcada: declaracoes[d.chave],
        aoMudar: (m: boolean) => setDeclaracoes((a) => ({ ...a, [d.chave]: m })),
      }))}
      juntoDeclaracoes={tipoEmCondominio(r.tipo) ? <div className="mt-3"><ConvencaoDoCondominio valor={declaracoes} onChange={setDeclaracoes} /></div> : null}
      // Decisão de 06/12: o documento e o aceite, itens da lista, resolvem-se no "Antes de publicar", com as peças do real.
      antes={{
        documento: (
          <DocumentoVinculo
            imovelId={null}
            endereco={{ cep: r.endereco.cep, rua: r.endereco.rua, numero: r.endereco.numero, bairro: r.endereco.bairro, cidade: r.endereco.cidade }}
            operacao="own"
            estado={estadoDoStatus(r.documento)}
            motivos={[]}
            onResultado={() => {}}
          />
        ),
        aceite: <AceiteDaRevisao texto={TERMO_IA_TEXTO} marcado={aceite} aoMudar={setAceite} />,
      }}
      motivo={total > 0 ? REVISAO.publicarMotivo(total) : null}
    />
  );
  const noRascunho = <p className="pb-4 text-sm text-muted">{COMODIDADES.grupoNoRascunho}</p>;
  const opcionais = (["identidade", "melhorar", ...(r.tipo === "chacara" ? (["chacara"] as const) : []), "foto"] as const).map((id) => ({ id, titulo: REVISAO.grupos[id], conteudo: noRascunho }));
  return (
    <>
      {vista}
      <GruposFechados grupos={opcionais} />
    </>
  );
}
