"use client";

import { TEXTO_ERRO_PERTO, carimboPerto, textoProcurandoPerto } from "@/lib/proximidades/estado-perto";
import { CampoReais } from "@/components/ui/campo-reais";
import { Briefcase, MapPin, Percent, Plus, Trash2 } from "lucide-react";
import type { Proximity } from "@/lib/types";
import { categoriaDoLugarProximo, type LugarProximo } from "@/lib/proximidades/osm";
import { ManualProximities } from "@/components/property/manual-proximities";
import {
  contadorEssenciais,
  essenciaisMarcados,
  ESSENCIAIS_TRABALHO,
  OPCIONAIS_TRABALHO,
  MARCA_SUGERIDO,
} from "@/lib/anuncio/sugestoes-cadastro";
import { itensDisponiveis, MAX_FAIXAS, PCT_MAX, type Negociacao, type LimitesPrivados } from "@/lib/anuncio/negociacao";
import { TEXTO_TETO_RODADAS } from "@/lib/propostas/regras";
import { cn, formatBRL } from "@/lib/utils";
import { MAX_POR_CATEGORIA_PAGINA, ORDEM_CATEGORIAS_PAGINA, ROTULO_CATEGORIA, buscaNaoRespondeu, textoDistancia } from "@/lib/anuncio/proximidades";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { CartaoEscolha } from "@/components/anuncio/escolha-assistente";
import { iconeDaComodidade } from "@/lib/anuncio/comodidades-icones";
import { SkeletonLinhas } from "@/components/ui/skeleton";
import { MedirInternet } from "./medir-internet";
import { aoDesligar } from "@/lib/ui/bloco-opcional";
import { textoConfirmarOcultarLugar } from "@/lib/anuncio/perto-confirmar";
import { SEM_INTERNET_NO_IMOVEL } from "@/lib/anuncio/internet-imovel";
import { MarcaObrigatorio } from "@/components/anuncio/marca-obrigatorio";

/* ── Proximidades automáticas (OSM) ───────────────────────────────────────── */

export const chaveLugar = (l: { tipo?: string | null; nome?: string; name?: string }) => `${l.tipo ?? ""}|${l.nome ?? l.name ?? ""}`;

/**
 * "O que há perto" (prompt 10; PERTO-B; tela do PERTO-A; E1434, mockup aprovado em 11/12/2026): até 3 lugares por
 * categoria achados pelo OpenStreetMap, com a distância CALCULADA (sem minuto estimado), nas categorias do mockup
 * (Saúde, Educação, Mercado, Comer e beber, Corpo e bem-estar, Trabalho e serviços, Transporte, Lazer — fonte única em
 * src/lib/proximidades/osm.ts). Categoria sem lugar: "Nada achado nesta categoria." com "Adicionar um lugar" ali mesmo.
 * Cada lugar tem o interruptor "Mostrar" (desligado = "não mostrar" no anúncio) e "Está errado" (motivo curto que a
 * equipe vê). Três estados, uma mensagem por vez: procurando, a lista por categoria, ou "não achamos" com "Adicionar
 * um lugar". Sem endereço completo, o aviso de completar. Adicionar à mão só o que faltou, com o endereço do lugar.
 * E145: a busca é automática (raio de 2 km) e a tela diz a verdade sobre ela — "não respondeu agora" (provedor fora,
 * limite do dia, sem rede) é diferente de "não há lugares"; o manual é um complemento discreto, nunca o caminho principal.
 */
export function ProximidadesAutomaticas({
  itens,
  carregando,
  buscou,
  fonte = null,
  onTentarDeNovo,
  desmarcados,
  onAlternar,
  manuais,
  onManuais,
  medir,
  reportar,
  alvo = null,
}: {
  itens: LugarProximo[] | null;
  /** E952: o endereço da busca/lista na tela ("Perto de: …"); null quando ainda não se sabe. */
  alvo?: { cep: string; rua: string } | null;
  carregando: boolean;
  /** A busca já rodou para o endereço atual (com ou sem resultado). */
  buscou: boolean;
  /** E145: de onde veio a última resposta (sem_ponto, limite e erro = a busca não respondeu). */
  fonte?: string | null;
  onTentarDeNovo?: () => void;
  desmarcados: string[];
  onAlternar: (chave: string) => void;
  manuais: Proximity[];
  onManuais: (p: Proximity[]) => void;
  medir: (endereco: string) => Promise<number | null>;
  /** "Está errado": só com o anúncio já salvo (rascunho ou publicado). */
  reportar: ((l: LugarProximo, motivo: string) => Promise<{ ok: boolean; erro?: string }>) | null;
}) {
  const temItens = !carregando && !!itens && itens.length > 0;
  const [adicionando, setAdicionando] = useState(manuais.length > 0);
  const naoRespondeu = buscaNaoRespondeu(fonte);
  const estado = carregando ? "carregando" : temItens ? "achou" : buscou ? (naoRespondeu ? "indisponivel" : "vazio") : "aguardando";
  return (
    <div className="rounded-xl border border-sage-200 p-4" data-testid="proximidades-osm" data-estado={estado}>
      <p className="flex items-center gap-2 text-sm font-semibold text-forest">
        <MapPin className="h-4 w-4" aria-hidden /> O que há perto
      </p>
      {carregando && (
        <div className="mt-2" data-testid="proximidades-carregando">
          <p className="mb-2 text-sm text-muted" data-testid="proximidades-procurando">{alvo ? textoProcurandoPerto(alvo) : "Procurando o que tem por perto do endereço…"}</p>
          <SkeletonLinhas linhas={4} />
        </div>
      )}
      {temItens && (
        <>
          {alvo && (
            <p className="mb-1 text-sm font-semibold text-ink" data-testid="proximidades-carimbo">
              {carimboPerto(alvo)}
            </p>
          )}
          <p className="mb-3 text-xs text-muted" data-testid="proximidades-achamos">
            Achamos pelo endereço, num raio de 2 km. Desligue o que não quiser mostrar no anúncio.
          </p>
          {/* E259: o mapa não respondeu, mas as referências oficiais da cidade (as do "Tempo até") estão aqui. */}
          {fonte === "ancoras" && (
            <div className="mb-3 flex flex-col gap-2 text-xs text-muted sm:flex-row sm:items-center sm:justify-between" data-testid="proximidades-parcial">
              <p>A busca do mapa não respondeu agora: por enquanto, só as referências da cidade.</p>
              {onTentarDeNovo && (
                <Button type="button" variant="secondary" size="sm" onClick={onTentarDeNovo} data-testid="proximidades-tentar">
                  Tentar de novo
                </Button>
              )}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {ORDEM_CATEGORIAS_PAGINA.map((c) => {
              // O mais perto primeiro; até 3 por categoria.
              // E1434: a categoria sai do tipo (a lista em cache de antes do E1434 traz a academia em "saude").
              const daCategoria = itens!.filter((l) => categoriaDoLugarProximo(l) === c).sort((x, y) => (x.distanciaM ?? Infinity) - (y.distanciaM ?? Infinity)).slice(0, MAX_POR_CATEGORIA_PAGINA);
              return (
                <section key={c} aria-label={ROTULO_CATEGORIA[c]} data-testid={`proximidades-cat-${c}`} data-qtd={daCategoria.length}>
                  <h4 className="mb-2 text-sm font-semibold text-ink">{ROTULO_CATEGORIA[c]}</h4>
                  {daCategoria.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-sage-200 px-3 py-2 text-xs text-muted" data-testid="proximidades-vazia-na-cat">
                      Nada achado nesta categoria.{" "}
                      <button type="button" onClick={() => setAdicionando(true)} className="underline underline-offset-2 hover:text-ink" data-testid="proximidades-adicionar-na-categoria">
                        Adicionar um lugar
                      </button>
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {daCategoria.map((l) => (
                        <ItemProximidade key={chaveLugar(l)} lugar={l} marcado={!desmarcados.includes(chaveLugar(l))} onAlternar={() => onAlternar(chaveLugar(l))} reportar={reportar} />
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
      {!carregando && !temItens && buscou && naoRespondeu && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between" data-testid="proximidades-indisponivel">
          {/* E952: falha da busca (rede/servidor) = lista vazia com o aviso e o botão; nunca a lista anterior. */}
          <p className="text-sm text-muted">{fonte === "erro" ? TEXTO_ERRO_PERTO : "A busca automática não respondeu agora. Os lugares num raio de 2 km aparecem aqui assim que ela voltar."}</p>
          {onTentarDeNovo && (
            <Button type="button" variant="secondary" size="sm" onClick={onTentarDeNovo} data-testid="proximidades-tentar">
              Tentar de novo
            </Button>
          )}
        </div>
      )}
      {!carregando && !temItens && buscou && !naoRespondeu && (
        <p className="text-sm text-muted" data-testid="proximidades-vazio">
          Não achamos lugares por perto deste endereço, num raio de 2 km.
        </p>
      )}
      {!carregando && !temItens && !buscou && (
        <p className="text-sm text-muted" data-testid="proximidades-aguardando">
          Os lugares por perto aparecem aqui quando o endereço tiver CEP e rua (Passo 3). O CEP não segura a publicação; sem
          ele, esta parte fica de fora do anúncio.
        </p>
      )}
      {!carregando && (buscou || temItens) && (
        <div className="mt-3">
          {adicionando ? (
            <ManualProximities value={manuais} onChange={onManuais} medir={medir} />
          ) : (
            // E145: complemento discreto — um link, não um botão que disputa com a busca automática.
            <button type="button" onClick={() => setAdicionando(true)} className="inline-flex min-h-11 items-center gap-1 text-sm text-muted underline underline-offset-2 hover:text-ink" data-testid="proximidades-adicionar">
              <Plus className="h-4 w-4" aria-hidden />
              Adicionar um lugar
            </button>
          )}
          {/* E1434 (Tela 2). PERTO-B segue: o lugar adicionado leva o endereço e a distância é calculada, nunca digitada. */}
          <p className="mt-2 text-xs text-muted" data-testid="proximidades-faltou">
            Faltou algum lugar que você conhece? Adicione com o nome e o endereço: a distância é calculada. Ele entra marcado como indicado por você.
          </p>
        </div>
      )}
    </div>
  );
}

function ItemProximidade({
  lugar: l,
  marcado,
  onAlternar,
  reportar,
}: {
  lugar: LugarProximo;
  marcado: boolean;
  onAlternar: () => void;
  reportar: ((l: LugarProximo, motivo: string) => Promise<{ ok: boolean; erro?: string }>) | null;
}) {
  const [aberto, setAberto] = useState(false);
  // E605: desligar "Mostrar" de um lugar que aparece no anúncio pede confirmação na própria tela (padrão TOGGLE, C9/E56)
  // — antes desligava em silêncio. Ligar segue imediato.
  const [confirmandoOcultar, setConfirmandoOcultar] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [estado, setEstado] = useState<"" | "enviando" | "enviado" | string>("");
  async function enviar() {
    if (!reportar || motivo.trim().length < 3) return;
    setEstado("enviando");
    const r = await reportar(l, motivo.trim()).catch(() => ({ ok: false, erro: "Sem conexão. Tente de novo." }));
    setEstado(r.ok ? "enviado" : (r.erro ?? "Não foi possível enviar agora."));
  }
  return (
    <li data-testid="proximidade-item" data-mostrar={marcado ? "1" : "0"}>
      {/* E193 (reteste de 30/10): mostrar/esconder cada lugar no cartão grande (✓ = aparece no anúncio). */}
      <CartaoEscolha
        papel="switch"
        on={marcado}
        onClick={() => (aoDesligar(marcado) === "confirmar" ? setConfirmandoOcultar(true) : onAlternar())}
        aria-label={`Mostrar ${l.nome} no anúncio`}
        testid="proximidade-mostrar"
        rotulo={<span className="block truncate">{l.nome}</span>}
        dica={
          <span data-testid="proximidade-distancia">
            {textoDistancia(l.distanciaM)}
            {marcado ? "" : " · desligado, não aparece"}
          </span>
        }
      />
      {confirmandoOcultar && marcado && (
        <div role="alertdialog" aria-label={`Tirar ${l.nome} do anúncio`} className="mt-2 rounded-xl border border-line bg-white p-3" data-testid="proximidade-ocultar-confirmacao">
          <p className="text-sm text-ink">{textoConfirmarOcultarLugar(l.nome)}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setConfirmandoOcultar(false);
                onAlternar();
              }}
              data-testid="proximidade-ocultar-confirmar"
            >
              Tirar do anúncio
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmandoOcultar(false)} data-testid="proximidade-ocultar-cancelar">
              Cancelar
            </Button>
          </div>
        </div>
      )}
      {reportar && (
        <div className="mt-1">
          {estado === "enviado" ? (
            <p className="text-xs text-muted" data-testid="proximidade-reportada">Obrigado. A equipe vai conferir.</p>
          ) : aberto ? (
            <div className="mt-1 flex flex-col gap-2 sm:flex-row">
              <input
                value={motivo}
                onChange={(e) => setMotivo(e.target.value.slice(0, 200))}
                placeholder="O que está errado? (ex.: fechou)"
                aria-label={`O que está errado em ${l.nome}`}
                className="min-w-0 flex-1 rounded-lg border border-sage-200 px-3 py-2 text-sm"
                data-testid="proximidade-errado-motivo"
              />
              <Button type="button" variant="secondary" size="sm" onClick={enviar} disabled={motivo.trim().length < 3 || estado === "enviando"} data-testid="proximidade-errado-enviar">
                Enviar
              </Button>
              {estado && estado !== "enviando" && <p className="text-xs text-red-700" role="alert">{estado}</p>}
            </div>
          ) : (
            <button type="button" onClick={() => setAberto(true)} className="inline-flex min-h-11 items-center text-xs text-muted underline underline-offset-2 hover:text-ink" data-testid="proximidade-errado">
              Está errado
            </button>
          )}
        </div>
      )}
    </li>
  );
}

/* ── Pronto para trabalhar de casa ────────────────────────────────────────── */

/**
 * Bloco de destaque no topo das comodidades (prompt 10). Os 4 essenciais são os da etiqueta "Para trabalhar de
 * casa" (mesma regra da qualificação); silêncio, iluminação e tomadas são opcionais.
 */
export function ProntoParaTrabalhar({
  marcadas,
  onAlternar,
  sugeridas,
  mbps,
  onMbps,
  imovelId,
  semInternet = false,
  mbpsObrigatorio = false,
}: {
  marcadas: Record<string, boolean>;
  onAlternar: (chave: string) => void;
  sugeridas: string[];
  mbps: string;
  onMbps: (v: string) => void;
  /** Com o rascunho salvo, o dono mede a internet aqui mesmo (Prompt 57). */
  imovelId?: string | null;
  /** E102-B: o dono respondeu "Não tem internet" — a velocidade não é pedida. */
  semInternet?: boolean;
  /** E608: anúncio novo — a velocidade é obrigatória para publicar (asterisco em vez de "(opcional)"). */
  mbpsObrigatorio?: boolean;
}) {
  const n = essenciaisMarcados(marcadas);
  const item = (it: { chave: string; rotulo: string }, essencial: boolean) => {
    const on = !!marcadas[it.chave];
    // E193 (reteste de 30/10): o cartão grande da Qualificação, o mesmo de todas as escolhas do assistente.
    return (
      <CartaoEscolha
        key={it.chave}
        papel="pressed"
        on={on}
        onClick={() => onAlternar(it.chave)}
        testid={`trabalho-${it.chave}`}
        // Conformidade (mockup cadastro-imovel-05): toda comodidade com o seu ícone, como os cartões do resto do passo.
        icone={iconeDaComodidade(it.chave)}
        rotulo={
          <>
            {it.rotulo}
            {sugeridas.includes(it.chave) && on && <span className="sr-only"> ({MARCA_SUGERIDO})</span>}
          </>
        }
        // E257: o grupo é só título por desenho — "Essenciais" e "Opcionais" já dizem o que conta para a etiqueta.
        data-essencial={essencial ? "sim" : undefined}
      />
    );
  };
  return (
    <div className="rounded-xl border-2 border-forest/30 bg-sage-100 p-4" data-testid="pronto-trabalhar">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-title text-base font-semibold text-forest">
          <Briefcase className="h-4 w-4" aria-hidden /> Pronto para trabalhar de casa
        </p>
        <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", n === ESSENCIAIS_TRABALHO.length ? "bg-forest text-white" : "bg-white text-forest")} data-testid="trabalho-contador">
          {contadorEssenciais(marcadas)}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted">Profissionais procuram isso primeiro.</p>
      {/* E146: essenciais e opcionais em linhas separadas — o contador conta só a primeira, chip a chip. */}
      <p className="mt-3 text-xs font-semibold text-ink">Essenciais · contam para a etiqueta</p>
      <div className="grade-par mt-2 grid gap-2 sm:grid-cols-2" data-testid="trabalho-essenciais">
        {ESSENCIAIS_TRABALHO.map((it) => item(it, true))}
      </div>
      <p className="mt-3 text-xs font-semibold text-ink">Opcionais · não contam</p>
      <div className="grade-par mt-2 grid gap-2 sm:grid-cols-2" data-testid="trabalho-opcionais">
        {OPCIONAIS_TRABALHO.map((it) => item(it, false))}
      </div>
      {semInternet ? (
        <p className="mt-3 text-sm font-medium text-ink" data-testid="sem-internet-imovel">
          {SEM_INTERNET_NO_IMOVEL}
        </p>
      ) : marcadas.internet_fibra && (
        <label className="mt-3 block max-w-xs text-sm text-ink">
          {/* E608: para o anúncio NOVO a velocidade é obrigatória (prontidão "internet"); o "(opcional)" contradizia a regra. */}
          Velocidade da internet
          {mbpsObrigatorio ? <MarcaObrigatorio /> : <span className="text-muted"> (opcional)</span>}
          <span className="mt-1 flex items-center gap-2">
            <input inputMode="numeric" value={mbps} onChange={(e) => onMbps(e.target.value.replace(/\D/g, "").slice(0, 5))} className="input" placeholder="500" aria-label="Velocidade da internet em Mbps" />
            <span className="text-xs text-muted">Mbps</span>
          </span>
        </label>
      )}
      {!semInternet && marcadas.internet_fibra && imovelId && <MedirInternet imovelId={imovelId} origem="cadastro" />}
      <p className="mt-3 text-xs text-muted">
        Com os 4 essenciais, o anúncio pode ganhar a etiqueta “Para trabalhar de casa” na qualificação.
      </p>
    </div>
  );
}

/* ── Negociação (prompt 17, §8) ───────────────────────────────────────────── */

/**
 * "Negociação" na etapa Preço e disponibilidade: aceita negociar? o que pode ser negociado; desconto automático por
 * estadia mais longa; e o limite PRIVADO (só o dono vê; nunca vai ao anúncio).
 */
export function BlocoNegociacao({
  valor,
  onValor,
  limites,
  onLimites,
  valorMensal,
}: {
  valor: Negociacao;
  onValor: (n: Negociacao) => void;
  limites: LimitesPrivados;
  onLimites: (l: LimitesPrivados) => void;
  valorMensal: number;
}) {
  const itens = itensDisponiveis();
  const faixas = valor.descontos;
  const setFaixa = (i: number, campo: "mesesMin" | "pct", v: number) =>
    onValor({ ...valor, descontos: faixas.map((f, j) => (j === i ? { ...f, [campo]: v } : f)) });
  return (
    <div className="rounded-xl border border-sage-200 p-4" data-testid="bloco-negociacao">
      <p className="text-sm font-semibold text-ink">Negociação</p>
      <p className="text-xs text-muted">Quem vai ficar mais tempo costuma pedir condições. Você decide o que dá para negociar.</p>
      <p className="mt-1 text-xs text-muted" data-testid="negociacao-rodadas">
        {TEXTO_TETO_RODADAS}
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Aceito negociar?">
        {[
          { v: true, r: "Aceito negociar" },
          { v: false, r: "Valor fixo" },
        ].map((o) => (
          <CartaoEscolha
            key={o.r}
            on={valor.aceita === o.v}
            onClick={() => onValor({ ...valor, aceita: o.v, itens: o.v ? valor.itens : [] })}
            rotulo={o.r}
            testid={o.v ? "negociar-sim" : "negociar-nao"}
          />
        ))}
      </div>
      {!valor.aceita && <p className="mt-2 text-xs text-muted">Quem se interessar só pode aceitar ou recusar. O anúncio mostra “Valor fixo”.</p>}

      {valor.aceita && (
        <fieldset className="mt-3">
          <legend className="text-xs font-semibold text-muted">O que pode ser negociado</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {itens.map((i) => {
              const on = valor.itens.includes(i.chave);
              return (
                <CartaoEscolha
                  key={i.chave}
                  papel="pressed"
                  on={on}
                  onClick={() => onValor({ ...valor, itens: on ? valor.itens.filter((x) => x !== i.chave) : [...valor.itens, i.chave] })}
                  testid={`negociavel-${i.chave}`}
                  rotulo={i.rotulo}
                />
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="mt-4">
        <p className="flex items-center gap-1 text-xs font-semibold text-muted">
          <Percent className="h-3.5 w-3.5" aria-hidden /> Desconto por estadia mais longa (opcional)
        </p>
        <p className="text-xs text-muted">Aplica sozinho na proposta e aparece no anúncio. É sobre o valor mensal.</p>
        <ul className="mt-2 space-y-2" data-testid="faixas-desconto">
          {faixas.map((f, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2 text-sm">
              <span>A partir de</span>
              <input type="number" min={2} max={12} value={f.mesesMin} onChange={(e) => setFaixa(i, "mesesMin", Number(e.target.value))} className="input w-20" placeholder=" " aria-label={`Meses da faixa ${i + 1}`} />
              <span>meses:</span>
              <input type="number" min={1} max={PCT_MAX} value={f.pct} onChange={(e) => setFaixa(i, "pct", Number(e.target.value))} className="input w-20" placeholder=" " aria-label={`Desconto da faixa ${i + 1}`} />
              <span>%</span>
              {valorMensal > 0 && f.pct > 0 && <span className="text-xs text-muted">→ {formatBRL(Math.round(valorMensal * (1 - f.pct / 100)))}/mês</span>}
              <button type="button" onClick={() => onValor({ ...valor, descontos: faixas.filter((_, j) => j !== i) })} className="ml-auto rounded-lg p-1 text-muted hover:text-red-600" aria-label="Remover faixa">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
        {faixas.length < MAX_FAIXAS && (
          <button
            type="button"
            onClick={() => onValor({ ...valor, descontos: [...faixas, { mesesMin: faixas.length ? Math.min(12, faixas[faixas.length - 1].mesesMin + 3) : 3, pct: faixas.length ? faixas[faixas.length - 1].pct + 3 : 3 }] })}
            className="alvo-toque mt-2 inline-flex items-center gap-1 text-sm font-medium text-forest underline"
            data-testid="adicionar-faixa"
          >
            <Plus className="h-4 w-4" aria-hidden /> Adicionar faixa de desconto
          </button>
        )}
      </div>

      {valor.aceita && (
        <div className="mt-4 rounded-lg bg-surface-2 p-3" data-testid="limites-privados">
          <p className="text-xs font-semibold text-ink">Seu limite (privado: só você vê)</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-ink">
              Menor valor mensal que aceito (R$)
              <CampoReais
                semPrefixo
                value={limites.valorMinimo}
                onChange={(v) => onLimites({ ...limites, valorMinimo: v != null && v > 0 ? v : null })}
                className="input mt-1"
                placeholder="Ex.: 2.900"
                testid="limite-valor-minimo"
              />
            </label>
            {/* E193: escolha única numa escala curta → pílulas (antes, lista suspensa). */}
            <fieldset className="text-sm text-ink" data-testid="limite-limpezas">
              <legend>Limpezas por mês que posso incluir</legend>
              <div className="mt-1 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Limpezas por mês que posso incluir">
                {[
                  { v: null, r: "Sem limite" },
                  { v: 0, r: "Nenhuma" },
                  ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ v: n, r: `Até ${n}` })),
                ].map((o) => (
                  <CartaoEscolha key={o.r} on={(limites.limpezasMax ?? null) === o.v} onClick={() => onLimites({ ...limites, limpezasMax: o.v })} testid={`limite-limpezas-${o.v ?? "sem"}`} rotulo={o.r} />
                ))}
              </div>
            </fieldset>
          </div>
          <p className="mt-2 text-xs text-muted">
            Abaixo do mínimo, avisamos o interessado sem mostrar o seu número. Você ainda pode aceitar manualmente.
          </p>
        </div>
      )}
    </div>
  );
}
