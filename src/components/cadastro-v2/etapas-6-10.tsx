"use client";

import Link from "@/components/ui/link";
import { useState } from "react";
import { CampoReais } from "@/components/ui/campo-reais";
import { SimuladorBolso } from "@/components/precos/simulador-bolso";
import { TAXA_COMISSAO_PADRAO } from "@/lib/cobranca/regra";
import { TEXTO_CAUCAO_CADASTRO } from "@/lib/anuncio/nada-nasce-decidido";
import { cn, formatBRL } from "@/lib/utils";
import { DECLARACOES_ENSAIO, ENTRADAS_ENSAIO, PASSO_DO_PROTOTIPO, SUGESTAO_PRECO_ENSAIO, rotaDoPrototipo, totalDePendencias, type Estado } from "@/lib/prototipos/cadastro/fixtures";
import { COMODIDADES, DISPONIBILIDADE, ESTADO_IDENTIDADE, PRECO, REVISAO, TEXTO_IDENTIDADE, TITULO } from "@/lib/prototipos/cadastro/textos";
import { RegrasVista } from "./etapa-regras";
import { TituloVista } from "./etapa-titulo";
import { useRascunhoVivo } from "./rascunho-vivo";
import { DisponibilidadeVista } from "./etapa-disponibilidade";
import { AceiteDaRevisao, RevisaoVista } from "./etapa-revisao";
import { DocumentoVinculo, estadoDoStatus } from "@/components/anuncio/documento-vinculo";
import { TERMO_IA_TEXTO } from "@/lib/anuncio/termo-ia";
import { tituloParaUsar } from "@/lib/anuncio/texto-sugerido";
import { OPERACOES } from "@/lib/anuncio/operacao";
import { ETAPAS_ASSISTENTE } from "@/lib/anuncio/assistente-dez-etapas";
import { tipoEmCondominio } from "@/lib/amenities";
import type { DeclaracoesPasso10 } from "@/lib/anuncio/requisitos-passo10";
import { ConvencaoDoCondominio } from "@/app/(dashboard)/dashboard/imoveis/novo/declaracoes-passo10";
import { GruposFechados } from "./etapa-comodidades";
import { LinhaSugestao, PrecoVista } from "./etapa-preco";

type Props = { estado: Estado; erro: string | null };

/** Passo 6 — Regras: interruptores, cada um com a consequência numa linha; e como se entra no imóvel (obrigatório). A vista é a
 *  RegrasVista, a mesma do assistente real (E1328, etapa D, Passo 6). */
export function EtapaRegras({ erro }: Props) {
  const { r, mudar } = useRascunhoVivo();
  return (
    <RegrasVista
      valores={{ pets: r.regras.pets === true, criancas: r.regras.criancas === true, fumar: r.regras.fumar === true, festas: r.regras.festas === true }}
      aoMudar={(chave, v) => mudar({ regras: { ...r.regras, [chave]: v } })}
      opcoes={ENTRADAS_ENSAIO.map((e) => ({ valor: e, rotulo: e }))}
      entrada={r.regras.entrada}
      aoEntrada={(e) => mudar({ regras: { ...r.regras, entrada: e } })}
      erro={erro}
    />
  );
}

/** Passo 7 — Título e descrição: contadores de caracteres; o título muda ao vivo na prévia; a sugestão fica marcada. A vista
 *  é a TituloVista, a mesma do assistente real (E1328, etapa D, Passo 7). */
export function EtapaTitulo({ erro }: Props) {
  const { r, mudar } = useRascunhoVivo();
  const [descricao, setDescricao] = useState(erro ? "Apartamento perto da UFU." : r.descricao);
  const sugestao = r.tipo ? `Apartamento mobiliado no ${r.endereco.bairro || "bairro"}, com ${r.quartos} quartos e mesa de trabalho` : null;
  return (
    <TituloVista
      titulo={r.titulo}
      aoTitulo={(t) => mudar({ titulo: t })}
      descricao={descricao}
      aoDescricao={setDescricao}
      erro={erro}
      sugestao={sugestao}
      aoUsar={() => sugestao && mudar({ titulo: tituloParaUsar(sugestao, TITULO.maxTitulo) })}
    />
  );
}

/** Passo 8 — Preço (W-3): o campo nasce vazio, a sugestão numa linha com "Usar a sugestão"; por baixo, a conta da casa. */
export function EtapaPreco({ erro }: Props) {
  const { r, mudar } = useRascunhoVivo();
  const preco = erro ? 0 : r.preco;
  // ORDEM-DUET-2330: a vista partilhada com o real (PrecoVista); o que o protótipo desenha é o mesmo de antes.
  return (
    <PrecoVista
      campo={{
        id: "preco",
        rotulo: PRECO.campo,
        controlo: (
          <CampoReais
            semPrefixo
            id="preco"
            value={preco}
            onChange={(v) => mudar({ preco: v ?? null })}
            className={cn("mt-2 h-12 w-full rounded-lg border bg-white px-3 text-base text-ink", erro ? "border-red-700" : "border-line")}
            ariaDescribedBy={erro ? "preco-erro" : "preco-sugestao"}
            testid="v2-preco"
          />
        ),
        erro,
        sugestao: (
          <LinhaSugestao
            id="preco-sugestao"
            testid="v2-preco-sugestao"
            texto={PRECO.sugestao(formatBRL(SUGESTAO_PRECO_ENSAIO))}
            rotulo={PRECO.usar}
            aoUsar={() => mudar({ preco: SUGESTAO_PRECO_ENSAIO })}
            testidBotao="v2-usar-sugestao"
          />
        ),
      }}
      grelha={[
        <div key="condominio">
          <label htmlFor="condominio" className="text-sm font-semibold text-ink">
            {PRECO.condominio}
          </label>
          <CampoReais semPrefixo id="condominio" value={r.condominio || null} onChange={(v) => mudar({ condominio: v ?? 0 })} className="mt-2 h-12 w-full rounded-lg border border-line bg-white px-3 text-base text-ink" />
        </div>,
        <div key="contas">
          <label htmlFor="contas" className="text-sm font-semibold text-ink">
            {PRECO.contas}
          </label>
          <CampoReais semPrefixo id="contas" value={r.contas || null} onChange={(v) => mudar({ contas: v ?? 0 })} className="mt-2 h-12 w-full rounded-lg border border-line bg-white px-3 text-base text-ink" />
        </div>,
      ]}
      caucao={
        <p className="text-sm text-ink" data-testid="v2-caucao">
          {TEXTO_CAUCAO_CADASTRO}
        </p>
      }
      simulador={
        preco ? (
          <SimuladorBolso compacto valorMensal={preco} campos={{ monthlyPrice: preco, condoFee: r.condominio, utilitiesMode: "fixed", utilitiesEstimate: r.contas }} taxa={TAXA_COMISSAO_PADRAO} />
        ) : null
      }
    />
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
      grupos={ETAPAS_ASSISTENTE.filter((e) => (pendencias[e.n] ?? []).length > 0).map((e) => ({
        n: e.n,
        // Decisão de 06/12: o nome do grupo é o da função única (o mesmo do real), como as frases.
        nome: e.titulo,
        // Etapa 10 (coordenador, 11/12): um "Resolver" por item. E1436 (fatia 1): leva ao passo do protótipo onde se resolve; os Documentos e a Revisão, aqui mesmo.
        itens: pendencias[e.n].map((texto, k) => ({
          texto,
          resolver:
            PASSO_DO_PROTOTIPO[e.id] !== 10 ? (
              <Link href={rotaDoPrototipo(PASSO_DO_PROTOTIPO[e.id], estado)} className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-forest underline underline-offset-4" data-testid={k === 0 ? `v2-resolver-${PASSO_DO_PROTOTIPO[e.id]}` : `v2-resolver-${PASSO_DO_PROTOTIPO[e.id]}-${k}`}>
                {REVISAO.resolver}
              </Link>
            ) : null,
        })),
      }))}
      total={total}
      // E1436 (fatia 1): a identidade, quem opera e as declarações — no assistente real, na etapa 9; no protótipo, aqui.
      documentos={{
        identidade: { titulo: ESTADO_IDENTIDADE[r.identidade], texto: TEXTO_IDENTIDADE },
        // Decisão de 06/12, pela mesma regra: as operações e as declarações com os textos do real (legais).
        operacoes: OPERACOES,
        operacao,
        aoOperacao: setOperacao,
        declaracoes: DECLARACOES_ENSAIO.map((d) => ({
          chave: d.chave,
          rotulo: d.rotulo,
          marcada: declaracoes[d.chave],
          aoMudar: (m: boolean) => setDeclaracoes((a) => ({ ...a, [d.chave]: m })),
        })),
        juntoDeclaracoes: tipoEmCondominio(r.tipo) ? <div className="mt-3"><ConvencaoDoCondominio valor={declaracoes} onChange={setDeclaracoes} /></div> : null,
      }}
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
  // Etapa 10 (coordenador, 11/12): o "Para melhorar" saiu dos grupos fechados para "Pode melhorar depois", junto da lista.
  const opcionais = (["identidade", ...(r.tipo === "chacara" ? (["chacara"] as const) : []), "foto"] as const).map((id) => ({ id, titulo: REVISAO.grupos[id], conteudo: noRascunho }));
  return (
    <>
      {vista}
      <GruposFechados grupos={opcionais} />
    </>
  );
}
