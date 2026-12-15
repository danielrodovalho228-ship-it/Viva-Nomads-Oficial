"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { AMENITY_GROUPS, AMENITY_KEY_BY_LABEL } from "@/lib/amenities";
import { ITENS_CONFORTO } from "@/config/conforto-minimo";
import { TIPOS_CAMA, fichaVazia, type FichaDentro } from "@/lib/ficha-dentro/ficha-dentro";
import type { Estado, TipoCamaEnsaio } from "@/lib/prototipos/cadastro/fixtures";
import { COMODIDADES, ERRO_GUARDAR } from "@/lib/prototipos/cadastro/textos";
import { adicionarCama, camasDaFicha, mudarCama, mudarTipoCama } from "@/lib/cadastro-v2/comodidades";
import { SEM_INTERNET_NO_IMOVEL } from "@/lib/anuncio/internet-imovel";
import { AJUDA_MOBILIADO, OPCOES_MOBILIADO, PERGUNTA_MOBILIADO } from "@/lib/anuncio/mobiliado-publicar";
import { PRIVACIDADE_VAZIA, type Privacidade } from "@/lib/anuncio/privacidade";
import { PrivacidadeCampos } from "@/components/anuncio/privacidade-campos";
import { LegendaObrigatorio, MarcaObrigatorio } from "@/components/anuncio/marca-obrigatorio";
import { FichaDentroCampos } from "@/components/anuncio/ficha-dentro-campos";
import { Contador, ErroCampo, LinhaEscolha } from "./campos";
import { useRascunhoVivo } from "./rascunho-vivo";

export const rotuloCama = (t: TipoCamaEnsaio) => {
  const r = TIPOS_CAMA.find((x) => x.valor === t)?.rotulo ?? t;
  return t === "beliche" || t === "sofa_cama" ? r.charAt(0).toUpperCase() + r.slice(1) : `Cama de ${r}`;
};

/** Uma cama de um quarto (o tipo de lib/ficha-dentro e a quantidade). */
export type CamaVista = { tipo: TipoCamaEnsaio; qtd: number };
/** A escolha do tipo aberta num quarto: cama null = a cama nova ("Adicionar outra cama"); k = trocar o tipo da linha k. */
export type EscolhaCama = { quarto: number; cama: number | null };
/** Um grupo fechado da 5.3 (os opcionais fora dos extras: a ficha, o nível, o que há perto, a acessibilidade). */
export type GrupoFechado = { id: string; titulo: string; conteudo: ReactNode; aberto?: boolean };
/** Um grupo de extras (o de AMENITY_GROUPS, ou o de comodidadesDoTipo no assistente real). */
export type GrupoExtras = { category: string; label: string; items: readonly { key: string; label: string }[] };

/**
 * Passo 5 — Comodidades, em três partes (E1325, a especificação passa a ser o conteúdo do passo 5 do protótipo):
 * 5.1 Quartos e camas: contadores só para os quartos declarados no Passo 4, e "Adicionar outra cama" (acabam os 12
 *     contadores fixos); 5.2 O padrão mínimo: os 12 itens numa lista de verificar, todos por marcar, com a frase do
 *     coordenador; 5.3 Extras: opcionais, por categoria e fechados, com "Pular". Nada nasce marcado.
 * E1328 (etapa D): as três VISTAS abaixo são as mesmas no protótipo e no assistente real (dashboard/imoveis/novo) —
 * controladas, sem estado próprio: o protótipo guarda o estado do ensaio aqui; o assistente, no rascunho de verdade.
 */
export function EtapaComodidades({ parte, estado, erro, escolhaAberta = false }: { parte: 1 | 2 | 3; estado: Estado; erro: string | null; escolhaAberta?: boolean }) {
  // escolhaAberta (?escolha=1): a captura da 5.1 com a escolha do tipo aberta no Quarto 2, o da cama por pôr.
  if (parte === 1) return <QuartosECamas erro={erro} escolhaInicial={escolhaAberta ? { quarto: 1, cama: null } : null} />;
  const erroGuardar = estado === "erro" ? ERRO_GUARDAR : null;
  if (parte === 2) return <PadraoMinimo erro={erroGuardar} />;
  return <Extras erro={erroGuardar} />;
}

/** A ficha do ensaio: os quartos do Passo 4 e as camas do rascunho de ensaio; o resto da ficha, respondido ou por responder. */
function fichaDoEnsaio(quartos: number, camas: readonly (readonly { tipo: TipoCamaEnsaio; qtd: number }[])[], respondida = false): FichaDentro {
  const f = fichaVazia(Math.max(1, quartos));
  const ficha = { ...f, quartos: f.quartos.map((q, i) => ({ ...q, camas: (camas[i] ?? []).map((c) => ({ ...c })) })) };
  if (!respondida) return ficha;
  return { ...ficha, enxoval: true, cozinhaEquipada: true, quartos: ficha.quartos.map((q) => ({ ...q, arCondicionado: true, solteirosJuntam: false })) };
}

function QuartosECamas({ erro, escolhaInicial }: { erro: string | null; escolhaInicial: EscolhaCama | null }) {
  const { r } = useRascunhoVivo();
  // As mesmas regras puras do assistente real (lib/cadastro-v2/comodidades.ts) sobre a ficha do ensaio.
  const [ficha, setFicha] = useState(() => fichaDoEnsaio(r.quartos, r.camas));
  const [escolha, setEscolha] = useState<EscolhaCama | null>(escolhaInicial);
  if (r.quartos === 0) return <SemQuartos />;
  return (
    <QuartosECamasVista
      quartos={camasDaFicha(ficha)}
      erro={erro}
      escolha={escolha}
      aoEscolha={setEscolha}
      aoMudar={(q, k, n) => setFicha((f) => mudarCama(f, q, k, n))}
      aoAdicionar={(q, t) => setFicha((f) => adicionarCama(f, q, t))}
      aoMudarTipo={(q, k, t) => setFicha((f) => mudarTipoCama(f, q, k, t))}
    />
  );
}

/** 5.1 sem quartos declarados no Passo 4. */
export function SemQuartos() {
  return <p className="rounded-lg border border-line bg-white p-4 text-sm text-ink">{COMODIDADES.semQuartos}</p>;
}

/**
 * 5.1 — um cartão por quarto declarado, as camas dele (contadores sem caixa, cada uma com "Trocar tipo") e "Adicionar
 * outra cama". Coordenador (06/12): o sistema NÃO escolhe o tipo — o botão só abre a escolha (o componente de escolha
 * existente, LinhaEscolha, sobre os tipos da ficha), e a cama só é acrescentada depois de o dono escolher.
 */
export function QuartosECamasVista(p: {
  quartos: readonly (readonly CamaVista[])[];
  erro: string | null;
  escolha: EscolhaCama | null;
  aoEscolha: (e: EscolhaCama | null) => void;
  aoMudar: (quarto: number, cama: number, qtd: number) => void;
  aoAdicionar: (quarto: number, tipo: TipoCamaEnsaio) => void;
  aoMudarTipo: (quarto: number, cama: number, tipo: TipoCamaEnsaio) => void;
}) {
  return (
    <ol className="grid gap-4">
      {p.quartos.map((lista, q) => {
        const vazio = lista.reduce((s, c) => s + c.qtd, 0) === 0;
        const erroAqui = p.erro && vazio ? p.erro : null;
        const escolha = p.escolha?.quarto === q ? p.escolha : null;
        return (
          <li key={q} className={cn("rounded-lg border bg-white p-4", erroAqui ? "border-red-700" : "border-line")} data-testid={`v2-quarto-${q + 1}`}>
            <p className="text-base font-semibold text-ink">{COMODIDADES.quarto(q + 1)}</p>
            {lista.length > 0 && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {lista.map((c, k) => (
                  <div key={k}>
                    <Contador semCaixa id={`q${q + 1}-cama-${k}`} rotulo={rotuloCama(c.tipo)} valor={c.qtd} aoMudar={(n) => p.aoMudar(q, k, n)} />
                    <button
                      type="button"
                      onClick={() => p.aoEscolha({ quarto: q, cama: k })}
                      className="inline-flex min-h-11 items-center text-sm font-semibold text-forest active:text-forest-700"
                      data-testid={`v2-trocar-tipo-q${q + 1}-cama-${k}`}
                    >
                      {COMODIDADES.trocarTipo}
                    </button>
                  </div>
                ))}
              </div>
            )}
            {escolha ? (
              <fieldset className="mt-3" data-testid={`v2-escolha-cama-${q + 1}`}>
                <legend className="text-sm font-semibold text-ink">{COMODIDADES.escolhaTipo}</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {TIPOS_CAMA.map((t) => (
                    <LinhaEscolha
                      key={t.valor}
                      nome={`q${q + 1}-tipo-cama`}
                      valor={t.valor}
                      escolhido={escolha.cama !== null && lista[escolha.cama]?.tipo === t.valor}
                      aoEscolher={() => {
                        if (escolha.cama === null) p.aoAdicionar(q, t.valor);
                        else p.aoMudarTipo(q, escolha.cama, t.valor);
                        p.aoEscolha(null);
                      }}
                      testid={`v2-tipo-cama-${q + 1}-${t.valor}`}
                    >
                      {rotuloCama(t.valor)}
                    </LinhaEscolha>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => p.aoEscolha(null)}
                  className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-ink"
                  data-testid={`v2-cancelar-escolha-${q + 1}`}
                >
                  {COMODIDADES.cancelar}
                </button>
              </fieldset>
            ) : (
              <button
                type="button"
                onClick={() => p.aoEscolha({ quarto: q, cama: null })}
                className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-forest active:text-forest-700"
                data-testid={`v2-adicionar-cama-${q + 1}`}
              >
                <Plus className="h-4 w-4" aria-hidden /> {COMODIDADES.adicionarCama}
              </button>
            )}
            {erroAqui && <ErroCampo id={`q${q + 1}-erro`}>{erroAqui}</ErroCampo>}
          </li>
        );
      })}
    </ol>
  );
}

function PadraoMinimo({ erro }: { erro: string | null }) {
  const { r } = useRascunhoVivo();
  const [marcados, setMarcados] = useState(() => new Set(r.padraoMinimo));
  const [mbps, setMbps] = useState(r.internetMbps ? String(r.internetMbps) : "");
  const [privacidade, setPrivacidade] = useState<Privacidade>({ ...PRIVACIDADE_VAZIA, semCamerasInterior: r.semCamerasInterior });
  const [ficha, setFicha] = useState(() => fichaDoEnsaio(r.quartos, r.camas, r.fichaRespondida));
  return (
    <>
      <PadraoMinimoVista
        marcados={marcados}
        erro={erro}
        aoAlternar={(chave) =>
          setMarcados((s) => {
            const n = new Set(s);
            if (n.has(chave)) n.delete(chave);
            else n.add(chave);
            return n;
          })
        }
      />
      <ObrigatoriosVista mbps={mbps} aoMbps={setMbps} semInternet={false} privacidade={privacidade} aoPrivacidade={setPrivacidade} ficha={ficha} aoFicha={setFicha} />
    </>
  );
}

/** 5.2 — os 12 itens do padrão mínimo (config/conforto-minimo.ts), uma lista de verificar. */
export function PadraoMinimoVista(p: { marcados: ReadonlySet<string>; erro: string | null; aoAlternar: (chave: string) => void; desabilitado?: boolean }) {
  return (
    <div>
      <p className="text-sm text-ink">{COMODIDADES.exigidos}</p>
      <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-white">
        {ITENS_CONFORTO.map((i) => (
          <li key={i.chave}>
            <label className="flex min-h-14 cursor-pointer items-start gap-3 px-4 py-3" data-testid={`v2-padrao-${i.chave}`}>
              <input
                type="checkbox"
                checked={p.marcados.has(i.chave)}
                disabled={p.desabilitado}
                onChange={() => p.aoAlternar(i.chave)}
                className="mt-1 h-6 w-6 shrink-0 accent-forest"
              />
              <span>
                <span className="block text-base text-ink">{i.rotulo}</span>
                <span className="block text-sm text-muted">{i.criterio}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {p.erro && <ErroCampo id="padrao-erro">{p.erro}</ErroCampo>}
    </div>
  );
}

function Extras({ erro }: { erro: string | null }) {
  const { r } = useRascunhoVivo();
  const [escolhidos, setEscolhidos] = useState(() => new Set(r.extras.map((l) => AMENITY_KEY_BY_LABEL[l]).filter(Boolean)));
  // Os grupos que vêm do servidor (o nível, o que há perto, a acessibilidade) precisam do rascunho gravado: no ensaio, a
  // caixa fechada é a mesma e o conteúdo diz onde aparece (PR, "Dúvidas").
  const noRascunho = <p className="pb-4 text-sm text-muted">{COMODIDADES.grupoNoRascunho}</p>;
  return (
    <>
      <ExtrasVista
        grupos={AMENITY_GROUPS}
        escolhidos={escolhidos}
        erro={erro}
        aoAlternar={(k) =>
          setEscolhidos((s) => {
            const n = new Set(s);
            if (n.has(k)) n.delete(k);
            else n.add(k);
            return n;
          })
        }
      />
      <GruposFechados
        grupos={[
          { id: "nivel", titulo: COMODIDADES.grupos.nivel, conteudo: noRascunho },
          { id: "perto", titulo: COMODIDADES.grupos.perto, conteudo: noRascunho },
          { id: "acessibilidade", titulo: COMODIDADES.grupos.acessibilidade, conteudo: noRascunho },
        ]}
      />
    </>
  );
}

/** 5.3 — os extras por categoria, fechados, com "N escolhido(s)" na categoria. */
export function ExtrasVista(p: { grupos: readonly GrupoExtras[]; escolhidos: ReadonlySet<string>; erro: string | null; aoAlternar: (chave: string) => void }) {
  return (
    <div>
      <p className="text-sm text-muted">{COMODIDADES.extrasAjuda}</p>
      <div className="mt-3 divide-y divide-line rounded-lg border border-line bg-white">
        {p.grupos.map((g) => {
          // Mobiliado (11/12): a caixa "Mobiliado completo" sai das extras; é a pergunta obrigatória do 5.2 (uma fonte só).
          const n = g.items.filter((i) => i.key !== "mobiliado" && p.escolhidos.has(i.key)).length;
          return (
            <details key={g.category} className="group px-4" data-testid={`v2-extras-${g.category}`}>
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 text-base font-semibold text-ink">
                <span>
                  {g.label}
                  {n > 0 && <span className="ml-2 text-sm font-normal text-muted">{n} {n === 1 ? "escolhido" : "escolhidos"}</span>}
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-ink group-open:rotate-180" aria-hidden />
              </summary>
              <ul className="grid gap-2 pb-4 sm:grid-cols-2">
                {g.items.filter((i) => i.key !== "mobiliado").map((i) => (
                  <li key={i.key}>
                    <label className="flex min-h-11 items-center gap-3 text-sm text-ink" data-testid={`v2-extra-${i.key}`}>
                      <input type="checkbox" checked={p.escolhidos.has(i.key)} onChange={() => p.aoAlternar(i.key)} className="h-6 w-6 accent-forest" />
                      {i.label}
                    </label>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
      {p.erro && <ErroCampo id="extras-erro">{p.erro}</ErroCampo>}
    </div>
  );
}

/**
 * 5.2 — os outros obrigatórios para publicar, ao lado do padrão mínimo (regra W-1, coordenador 06/12): a velocidade da
 * internet em Mbps (prontidão "internet"; "Não tem internet", E102-B, dispensa), a declaração de privacidade (prontidão
 * "privacidade", PrivacidadeCampos — o mesmo componente do editor) e, desde a decisão do #4425, o resto da ficha "o que
 * tem dentro" (E660, prontidão "ficha"), aberto — item obrigatório nunca fica num grupo fechado. Com a legenda (E608).
 */
export function ObrigatoriosVista(p: {
  /** Mobiliado (coordenador, 11/12): "Sim" ou "Ainda não, vou mobiliar" (com esta, não publica). Uma fonte: furnished.
   *  Sem o valor (o ensaio do protótipo), fica "Sim". */
  mobiliado?: boolean;
  aoMobiliado?: (v: boolean) => void;
  mbps: string;
  aoMbps: (v: string) => void;
  semInternet: boolean;
  privacidade: Privacidade;
  aoPrivacidade: (v: Privacidade) => void;
  ficha: FichaDentro;
  aoFicha: (f: FichaDentro) => void;
  /** Depois de o Publicar recusar a ficha: as faltas aparecem nela. */
  mostrarFaltasFicha?: boolean;
}) {
  return (
    <div className="mt-6 space-y-4" data-testid="v2-obrigatorios">
      <fieldset className="rounded-lg border border-line bg-white p-4" data-testid="v2-mobiliado">
        <legend className="text-sm font-medium text-ink">
          {PERGUNTA_MOBILIADO}
          <MarcaObrigatorio />
        </legend>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {OPCOES_MOBILIADO.map((o) => (
            <LinhaEscolha key={o.rotulo} nome="mobiliado" valor={o.valor ? "sim" : "ainda-nao"} escolhido={(p.mobiliado ?? true) === o.valor} aoEscolher={() => p.aoMobiliado?.(o.valor)} testid={`v2-mobiliado-${o.valor ? "sim" : "ainda-nao"}`}>
              {o.rotulo}
            </LinhaEscolha>
          ))}
        </div>
        {p.mobiliado === false && (
          <p className="mt-3 text-sm text-ink" data-testid="v2-mobiliado-aviso">
            {AJUDA_MOBILIADO}
          </p>
        )}
      </fieldset>
      <div className="rounded-lg border border-line bg-white p-4" data-testid="v2-internet">
        {p.semInternet ? (
          <p className="text-sm font-medium text-ink" data-testid="sem-internet-imovel">{SEM_INTERNET_NO_IMOVEL}</p>
        ) : (
          <label className="block text-sm font-medium text-ink">
            {COMODIDADES.internet}
            <MarcaObrigatorio />
            <span className="mt-2 flex items-center gap-2">
              <input
                inputMode="numeric"
                value={p.mbps}
                onChange={(e) => p.aoMbps(e.target.value.replace(/\D/g, "").slice(0, 5))}
                className="input max-w-40"
                placeholder="500"
                aria-label="Velocidade da internet em Mbps"
              />
              <span className="text-sm text-muted">Mbps</span>
            </span>
          </label>
        )}
      </div>
      <div className="rounded-lg border border-line bg-white p-4">
        <PrivacidadeCampos valor={p.privacidade} onChange={p.aoPrivacidade} obrigatorio />
      </div>
      <div className="rounded-lg border border-line bg-white p-4" data-testid="v2-ficha">
        <FichaDentroCampos ficha={p.ficha} onChange={p.aoFicha} mostrarFaltas={p.mostrarFaltasFicha ?? false} semCamas />
      </div>
      <LegendaObrigatorio />
    </div>
  );
}

/**
 * 5.3 — o que a leitura das fotos sugere (W-3, coordenador, decisão do #4425): cada item aparece POR MARCAR, e só o toque
 * do proprietário marca (aoMarcar); "Não é isso" tira a sugestão. Sem sugestões, não desenha nada.
 */
export function SugeridasDaFotoVista(p: { itens: readonly { chave: string; rotulo: string }[]; aoMarcar: (chave: string) => void; aoDescartar: (chave: string) => void }) {
  if (p.itens.length === 0) return null;
  return (
    <section className="mt-6 rounded-lg border border-line bg-white p-4" data-testid="v2-sugeridas-foto">
      <p className="text-base font-semibold text-ink">{COMODIDADES.sugeridasFoto}</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {p.itens.map((i) => (
          <li key={i.chave} className="flex min-h-11 items-center justify-between gap-3" data-testid={`v2-sugerida-${i.chave}`}>
            <label className="flex items-center gap-3 text-sm text-ink">
              <input type="checkbox" checked={false} onChange={() => p.aoMarcar(i.chave)} className="h-6 w-6 accent-forest" />
              {i.rotulo}
            </label>
            <button type="button" onClick={() => p.aoDescartar(i.chave)} className="text-sm font-medium text-forest underline" data-testid={`v2-sugerida-descartar-${i.chave}`}>
              {COMODIDADES.naoEIsso}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 5.3 — os opcionais fora dos extras, em grupos FECHADOS, na mesma caixa dos extras (regra W-1). */
export function GruposFechados({ grupos }: { grupos: readonly GrupoFechado[] }) {
  return (
    <div className="mt-6 divide-y divide-line rounded-lg border border-line bg-white" data-testid="v2-grupos">
      {grupos.map((g) => (
        <details key={g.id} className="group px-4" data-testid={`v2-grupo-${g.id}`} open={g.aberto || undefined}>
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 text-base font-semibold text-ink">
            <span>{g.titulo}</span>
            <ChevronDown className="h-4 w-4 shrink-0 text-ink group-open:rotate-180" aria-hidden />
          </summary>
          {g.conteudo}
        </details>
      ))}
    </div>
  );
}
