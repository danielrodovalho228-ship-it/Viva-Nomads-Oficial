/*
  ORDEM-DUET-2390 (Pista 3): verificador automático de português e vocabulário no site inteiro.
  Lê o texto de tela de todos os arquivos do site (os .ts e .tsx de src fora os testes, os .html de supabase/templates e de public)
  e acusa as formas de Portugal ("contacto", "registo", "ecrã", "equipa", "facto", "teu/tua" e variantes) e o vocabulário
  fora da casa ("comissão" → "taxa de serviço"; "inquilino" → "morador"). O detector está em pt-br-da-casa.ts.

  Duas listas, as duas escritas aqui e nenhuma silenciosa:
    - EXCECOES: legítimas e permanentes, cada uma com o motivo (o texto que proíbe a palavra, textos legais à espera da
      Dra. Beatriz, a própria lista do detector).
    - PENDENTES: achados já reportados ao coordenador, à espera de cura pela pista dona da superfície (Code 1 na busca
      e nos e-mails, Code 4 no resto do site, Code 2 nas regras e textos de sistema). A pista Code N na entrada é a
      proposta da Pista 3; o coordenador classifica.
  A varredura falha (a) com a lista de sítios quando aparece uma forma que nenhuma das listas cobre e (b) quando uma
  entrada de PENDENTES ou de EXCECOES cobre mais do que existe — quem cura um texto baixa (ou tira) a entrada no mesmo
  PR, e a lista nunca guarda folga para uma forma nova voltar sem aviso.
  Roda: node --test src/lib/vocabulario/site-pt-br.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { formasNoTexto, textosDaFonte } from "./pt-br-da-casa.ts";

const RAIZ = fileURLToPath(new URL("../../../", import.meta.url));

type Pista = "Code 1" | "Code 2" | "Code 4";
type Excecao = { arquivo: string; forma: string; vezes: number; contem?: string; motivo: string };
type Pendente = { arquivo: string; forma: string; vezes: number; pista: Pista };

/** Arquivos que não são texto de site, com o motivo. */
const ARQUIVOS_FORA: ReadonlyArray<{ arquivo: string; motivo: string }> = [
  { arquivo: "src/lib/vocabulario/pt-br-da-casa.ts", motivo: "é a própria lista das formas acusadas e das trocas" },
];

const PROMPT_PROIBE =
  "é o texto que PROÍBE a palavra ao assistente (lista do que nunca dizer); a palavra está ali para ser evitada, não dita";
const LEGAL = "texto legal à espera do parecer da Dra. Beatriz (mesma regra das rotas /termos e /privacidade na t118)";

export const EXCECOES: readonly Excecao[] = [
  { arquivo: "src/lib/ai/anuncio-prompt.ts", forma: "inquilino", vezes: 1, contem: "NUNCA use as palavras", motivo: PROMPT_PROIBE },
  { arquivo: "src/lib/ai/anuncio-prompt.ts", forma: "comissão", vezes: 1, contem: "NUNCA use as palavras", motivo: PROMPT_PROIBE },
  { arquivo: "src/lib/atendimento/viva-chat.ts", forma: "inquilino", vezes: 1, contem: "Nunca diga", motivo: PROMPT_PROIBE },
  { arquivo: "src/lib/atendimento/viva-prompt.ts", forma: "inquilino", vezes: 1, contem: "Nunca diga", motivo: PROMPT_PROIBE },
  { arquivo: "src/lib/atendimento/viva-prompt.ts", forma: "comissão", vezes: 1, contem: "Vocabulário ao falar da cobrança", motivo: PROMPT_PROIBE },
  { arquivo: "src/app/(public)/termos/page.tsx", forma: "inquilino", vezes: 6, motivo: LEGAL },
  { arquivo: "src/app/(public)/termos/page.tsx", forma: "comissão", vezes: 6, motivo: LEGAL },
  { arquivo: "src/app/(public)/privacidade/page.tsx", forma: "inquilino", vezes: 6, motivo: LEGAL },
  { arquivo: "src/app/(public)/privacidade/page.tsx", forma: "comissão", vezes: 1, motivo: LEGAL },
];

export const PENDENTES: readonly Pendente[] = [
  { arquivo: "src/app/(dashboard)/admin/agentes/central-client.tsx", forma: "inquilino", vezes: 1, pista: "Code 4" },
  { arquivo: "src/app/(dashboard)/admin/cidades/page.tsx", forma: "inquilino", vezes: 1, pista: "Code 4" },
  { arquivo: "src/app/(dashboard)/admin/contratos/[id]/page.tsx", forma: "inquilino", vezes: 4, pista: "Code 4" },
  { arquivo: "src/app/(dashboard)/admin/contratos/page.tsx", forma: "inquilino", vezes: 2, pista: "Code 4" },
  { arquivo: "src/app/(dashboard)/admin/documentos/falhas-client.tsx", forma: "inquilino", vezes: 1, pista: "Code 4" },
  { arquivo: "src/app/(dashboard)/dashboard/candidaturas/page.tsx", forma: "inquilino", vezes: 1, pista: "Code 4" },
  { arquivo: "src/app/(dashboard)/dashboard/fechamento/closing-flow.tsx", forma: "inquilino", vezes: 3, pista: "Code 4" },
  { arquivo: "src/app/(dashboard)/dashboard/locacoes/locacoes-client.tsx", forma: "inquilino", vezes: 1, pista: "Code 4" },
  { arquivo: "src/app/(dashboard)/dashboard/pedidos-cidade/pedidos-dono-client.tsx", forma: "inquilino", vezes: 1, pista: "Code 4" },
  { arquivo: "src/app/(dashboard)/dashboard/solicitacoes/page.tsx", forma: "inquilino", vezes: 1, pista: "Code 4" },
  { arquivo: "src/app/api/comissao/route.ts", forma: "comissão", vezes: 1, pista: "Code 2" },
  { arquivo: "src/components/contrato/conferencia-contrato.tsx", forma: "inquilino", vezes: 1, pista: "Code 4" },
  { arquivo: "src/components/financeiro/modelo-financeiro.tsx", forma: "inquilino", vezes: 2, pista: "Code 4" },
  { arquivo: "src/components/modelo-negocio/modelo-negocio.tsx", forma: "inquilino", vezes: 2, pista: "Code 4" },
  { arquivo: "src/config/premissas-financeiras.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/config/retencao.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/admin/contagens.ts", forma: "inquilino", vezes: 2, pista: "Code 2" },
  { arquivo: "src/lib/admin/financeiro.ts", forma: "comissão", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/admin/visao-geral.ts", forma: "inquilino", vezes: 4, pista: "Code 2" },
  { arquivo: "src/lib/agentes/central.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/agentes/painel.ts", forma: "inquilino", vezes: 2, pista: "Code 2" },
  { arquivo: "src/lib/agentes/retrato.ts", forma: "inquilino", vezes: 2, pista: "Code 2" },
  { arquivo: "src/lib/atendimento/copiloto-regras.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/atendimento/viva-cenarios.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/atendimento/viva-prompt.ts", forma: "comissão", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/atendimento/viva-prompt.ts", forma: "inquilino", vezes: 5, pista: "Code 2" },
  { arquivo: "src/lib/atendimento/viva-regras.ts", forma: "comissão", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/atendimento/viva-regras.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/calendario-estadias.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/caucao-estado.ts", forma: "inquilino", vezes: 3, pista: "Code 2" },
  { arquivo: "src/lib/checkin.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/cidades-liberadas/regras.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/closing.ts", forma: "inquilino", vezes: 2, pista: "Code 2" },
  { arquivo: "src/lib/cobranca/regra.ts", forma: "comissão", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/conferencia.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/conta/apagar-conta.ts", forma: "registar", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/contrato-estado.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/contrato-ficha-resumo.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/contrato-provas.ts", forma: "inquilino", vezes: 10, pista: "Code 2" },
  { arquivo: "src/lib/data/agenda-servidor.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/data/carteira-teste-actions.ts", forma: "inquilino", vezes: 3, pista: "Code 2" },
  { arquivo: "src/lib/data/documentos-actions.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/data/fechamento-servidor.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/data/jornada-teste-actions.ts", forma: "inquilino", vezes: 2, pista: "Code 2" },
  { arquivo: "src/lib/data/pedidos-actions.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/data/properties.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/documento-pessoa.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/documentos-inquilino.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/financeiro/projecao.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/fiscal/emitir.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/fiscal/fechamento.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/manutencao-solicitacoes.ts", forma: "inquilino", vezes: 3, pista: "Code 2" },
  { arquivo: "src/lib/notifications/eventos-email.ts", forma: "inquilino", vezes: 5, pista: "Code 1" },
  { arquivo: "src/lib/notifications/imagens-email.ts", forma: "inquilino", vezes: 1, pista: "Code 1" },
  { arquivo: "src/lib/notifications/montar-email.ts", forma: "inquilino", vezes: 1, pista: "Code 1" },
  { arquivo: "src/lib/payments/asaas.ts", forma: "comissão", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/pedidos/mural-dono.ts", forma: "inquilino", vezes: 3, pista: "Code 2" },
  { arquivo: "src/lib/pedidos/notify-templates.ts", forma: "inquilino", vezes: 1, pista: "Code 1" },
  { arquivo: "src/lib/roles.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
  { arquivo: "src/lib/seo/llms.ts", forma: "inquilino", vezes: 2, pista: "Code 2" },
  { arquivo: "src/lib/vistorias.ts", forma: "inquilino", vezes: 1, pista: "Code 2" },
];

type Sitio = { arquivo: string; linha: number; forma: string; base: string; troca: string; texto: string };

function* arquivos(dir: string): Generator<string> {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) {
      if (n !== "node_modules" && !n.startsWith(".")) yield* arquivos(p);
    } else if (/\.(tsx?|html)$/.test(n) && !/\.(test|spec|d)\.tsx?$/.test(n)) yield p;
  }
}

function varrer(): Sitio[] {
  const fora = new Set(ARQUIVOS_FORA.map((a) => a.arquivo));
  const out: Sitio[] = [];
  for (const raiz of ["src", "supabase/templates", "public"]) {
    for (const abs of arquivos(join(RAIZ, raiz))) {
      const arquivo = relative(RAIZ, abs).split("\\").join("/");
      if (fora.has(arquivo) || (raiz === "public" && !arquivo.endsWith(".html"))) continue;
      for (const t of textosDaFonte(readFileSync(abs, "utf8"), arquivo))
        for (const a of formasNoTexto(t.texto)) out.push({ arquivo, linha: t.linha, forma: a.forma, base: a.base, troca: a.troca, texto: t.texto.replace(/\s+/g, " ") });
    }
  }
  return out;
}

const SITIOS = varrer();
const chave = (arquivo: string, forma: string) => `${arquivo} · ${forma}`;
const mostrar = (s: Sitio) => `${s.arquivo}:${s.linha} — "${s.forma}" (troca: ${s.troca}): ${s.texto.slice(0, 120)}`;

/** Separa os sítios cobertos por uma exceção (pelo trecho, quando a exceção o diz) dos restantes. */
function semExcecoes(): { restantes: Sitio[]; usadas: Map<Excecao, number> } {
  const usadas = new Map<Excecao, number>(EXCECOES.map((e) => [e, 0]));
  const restantes: Sitio[] = [];
  for (const s of SITIOS) {
    const e = EXCECOES.find((x) => x.arquivo === s.arquivo && x.forma === s.base && (!x.contem || s.texto.includes(x.contem)) && usadas.get(x)! < x.vezes);
    if (e) usadas.set(e, usadas.get(e)! + 1);
    else restantes.push(s);
  }
  return { restantes, usadas };
}

test("site inteiro: nenhuma forma de Portugal nem vocabulário fora da casa além das listas (sítios novos listados)", () => {
  assert.ok(SITIOS.length > 0, "a varredura não leu texto nenhum — o caminho dos arquivos mudou?");
  const { restantes } = semExcecoes();
  const porChave = new Map<string, Sitio[]>();
  for (const s of restantes) (porChave.get(chave(s.arquivo, s.base)) ?? porChave.set(chave(s.arquivo, s.base), []).get(chave(s.arquivo, s.base))!).push(s);
  const novos: string[] = [];
  for (const [k, sitios] of porChave) {
    const p = PENDENTES.find((x) => chave(x.arquivo, x.forma) === k);
    const cobertos = p?.vezes ?? 0;
    if (sitios.length > cobertos)
      novos.push(`${k}: ${sitios.length} no código, ${cobertos} na lista\n    ${sitios.map(mostrar).join("\n    ")}`);
  }
  assert.deepEqual(novos, [], `Formas fora do português do Brasil ou do vocabulário da casa:\n${novos.join("\n")}`);
});

test("as listas não guardam folga: cada exceção e cada pendente cobre exatamente o que existe", () => {
  const { restantes, usadas } = semExcecoes();
  const folgas: string[] = [];
  for (const [e, n] of usadas) if (n !== e.vezes) folgas.push(`EXCECOES ${chave(e.arquivo, e.forma)}${e.contem ? ` ("${e.contem}")` : ""}: diz ${e.vezes}, há ${n}`);
  for (const p of PENDENTES) {
    const n = restantes.filter((s) => chave(s.arquivo, s.base) === chave(p.arquivo, p.forma)).length;
    if (n < p.vezes) folgas.push(`PENDENTES ${chave(p.arquivo, p.forma)}: diz ${p.vezes}, há ${n} — a cura chegou: baixe ou tire a entrada`);
  }
  assert.deepEqual(folgas, []);
});

test("as listas estão bem escritas: motivo em cada exceção, pista em cada pendente, sem repetidos", () => {
  for (const e of EXCECOES) assert.ok(e.motivo.trim().length >= 20, `exceção sem motivo: ${chave(e.arquivo, e.forma)}`);
  for (const a of ARQUIVOS_FORA) assert.ok(a.motivo.trim().length >= 20, `arquivo fora sem motivo: ${a.arquivo}`);
  for (const p of PENDENTES) assert.ok(["Code 1", "Code 2", "Code 4"].includes(p.pista), `pendente sem pista: ${chave(p.arquivo, p.forma)}`);
  const ks = PENDENTES.map((p) => chave(p.arquivo, p.forma));
  assert.equal(new Set(ks).size, ks.length, "PENDENTES com entrada repetida");
});
