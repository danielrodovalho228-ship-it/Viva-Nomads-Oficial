/*
  Os números do avaliador na fonte única e a regra dos três papéis (decisão do coordenador, 16/12; ordem do Gerente).
   • Trabalhos "{n} imóveis avaliados" ("1 imóvel avaliado"); nota "4,8 (5 notas de proprietários)" ("(1 nota de
     proprietário)"); tempo "Na Viva desde {mês/ano}"; o arranque a frio do avaliador; a linha de resumo do perfil público.
   • Para todos os papéis: sem nada para contar, a função devolve a frase do arranque a frio desse papel, nunca uma lista
     vazia.
  Roda: node --test --experimental-strip-types src/lib/perfil/numeros-do-avaliador.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import {
  ARRANQUE_A_FRIO,
  ARRANQUE_A_FRIO_AVALIADOR,
  ARRANQUE_A_FRIO_DO_PAPEL,
  STATUS_AVALIACAO_CONCLUIDA,
  contarImoveisAvaliados,
  linhaResumoAvaliador,
  numerosDoPapel,
  textoImoveisAvaliados,
  textoNotasDeProprietarios,
  type EntradaDosNumeros,
  type NumerosDoAvaliador,
} from "./numeros-de-confianca.ts";
import { reputacaoDoModo, type FatosDaReputacao } from "./reputacao-do-modo.ts";
import { fatosDoEspelho } from "./fatos-do-dono.ts";

const RAIZ = join(import.meta.dirname, "..", "..", "..");
const fonte = (rel: string) => fonteSemComentarios(readFileSync(join(RAIZ, rel), "utf8"));
const DESDE = "2025-03-10T12:00:00Z";
const av = (imoveisAvaliados: number, notas: { media: number; n: number } | null = null, desde: string | null = DESDE): NumerosDoAvaliador => ({ imoveisAvaliados, notas, desde });
const textos = (e: EntradaDosNumeros) => {
  const r = numerosDoPapel(e);
  return r.estado === "numeros" ? r.numeros.map((x) => x.texto) : r;
};

test("avaliador: os textos fechados, com o singular", () => {
  assert.equal(textoImoveisAvaliados(1), "1 imóvel avaliado");
  assert.equal(textoImoveisAvaliados(12), "12 imóveis avaliados");
  assert.equal(textoNotasDeProprietarios({ media: 4.8, n: 5 }), "4,8 (5 notas de proprietários)");
  assert.equal(textoNotasDeProprietarios({ media: 5, n: 1 }), "5,0 (1 nota de proprietário)");
  assert.equal(ARRANQUE_A_FRIO_AVALIADOR, "Ainda não há imóveis avaliados na Viva. Quando você concluir a primeira avaliação, seus números aparecem aqui.");
  // "notas", e não "avaliações": a mesma linha já diz "imóveis avaliados".
  assert.doesNotMatch(textoNotasDeProprietarios({ media: 4.8, n: 5 }), /avalia/);
});

test("avaliador: a linha de resumo do perfil público", () => {
  assert.equal(linhaResumoAvaliador(av(12, { media: 4.8, n: 5 })), "12 imóveis avaliados · 4,8 (5 notas de proprietários) · Na Viva desde março de 2025");
  // DA-2: abaixo de 5 notas, só a contagem (a média só a partir de MINIMO_AVALIACOES_PARA_MEDIA).
  assert.equal(linhaResumoAvaliador(av(1, { media: 5, n: 1 })), "1 imóvel avaliado · 1 nota de proprietário · Na Viva desde março de 2025");
  // Só as peças que existem (EX-4): sem nota, sem a peça e sem separador solto.
  assert.equal(linhaResumoAvaliador(av(3, { media: 0, n: 0 })), "3 imóveis avaliados · Na Viva desde março de 2025");
  assert.equal(linhaResumoAvaliador(av(3, null, null)), "3 imóveis avaliados");
  // Sem trabalhos: nenhum número para os outros (nem zero).
  assert.equal(linhaResumoAvaliador(av(0, { media: 4.8, n: 5 })), null);
  assert.equal(linhaResumoAvaliador(null), null);
});

test("TRAVA 1. um avaliador sem trabalhos vê a frase do arranque a frio", () => {
  assert.deepEqual(numerosDoPapel({ papel: "avaliador", avaliador: av(0) }), { estado: "arranque", frase: ARRANQUE_A_FRIO_AVALIADOR });
  // O cartão "Seu perfil público" no modo Avaliador: a frase do avaliador, não a das estadias.
  const f: FatosDaReputacao = { morador: { numeros: { estadias: 0, dias: 0 }, avaliacoes: null }, proprietario: null, avaliador: av(0) };
  const r = reputacaoDoModo("parceiro", f);
  assert.equal(r.etiqueta, "Perfil · Avaliador");
  assert.deepEqual(r.numeros, []);
  assert.equal(r.arranque, ARRANQUE_A_FRIO_AVALIADOR);
  assert.notEqual(r.arranque, ARRANQUE_A_FRIO);
});

test("TRAVA 2. com 1 trabalho e 1 nota: '1 imóvel avaliado' e '1 nota de proprietário' (DA-2: sem a média abaixo de 5)", () => {
  const r = numerosDoPapel({ papel: "avaliador", avaliador: av(1, { media: 4, n: 1 }) });
  assert.equal(r.estado, "numeros");
  // Asserção alterada (DA-1, Pista 4, cura (a) por ordem do Gerente): o cartão leva as peças do avaliador SEM o "desde"
  // (o cabeçalho do cartão já o diz); a linha pública (linhaResumoAvaliador) mantém-no.
  assert.deepEqual(textos({ papel: "avaliador", avaliador: av(1, { media: 4, n: 1 }) }), ["1 imóvel avaliado", "1 nota de proprietário"]);
  const m = reputacaoDoModo("parceiro", { morador: { numeros: null, avaliacoes: null }, proprietario: null, avaliador: av(1, { media: 4, n: 1 }) });
  assert.deepEqual(m.numeros.map((x) => x.texto), ["1 imóvel avaliado", "1 nota de proprietário"]);
  assert.equal(m.arranque, null);
});

/** Combinações dos três papéis (estadias, dias, notas, imóveis ativos; trabalhos, notas e data do avaliador). */
function todasAsEntradas(): EntradaDosNumeros[] {
  const notas = [null, { media: 0, n: 0 }, { media: 4.5, n: 2 }];
  const entradas: EntradaDosNumeros[] = [];
  for (const papel of ["morador", "proprietario"] as const)
    for (const numeros of [{ estadias: 0, dias: 0 }, { estadias: 1, dias: 0 }, { estadias: 1, dias: 1 }, { estadias: 1, dias: 29 }, { estadias: 2, dias: 95 }])
      for (const reputacao of notas) for (const imoveisAtivos of [null, 0, 2]) entradas.push({ papel, numeros, reputacao, imoveisAtivos });
  for (const imoveis of [0, 1, 7]) for (const n of notas) for (const desde of [null, DESDE]) entradas.push({ papel: "avaliador", avaliador: av(imoveis, n, desde) });
  return entradas;
}

test("TRAVA 3. para os três papéis, a função nunca devolve um resultado vazio", () => {
  const entradas = todasAsEntradas();
  const vistos = new Set<string>();
  for (const e of entradas) {
    const r = numerosDoPapel(e);
    vistos.add(e.papel);
    // A leitura respondeu: há números ou há a frase do papel. Nunca lista vazia, nunca "sem-leitura".
    assert.notEqual(r.estado, "sem-leitura", JSON.stringify(e));
    if (r.estado === "numeros") {
      assert.ok(r.numeros.length > 0, JSON.stringify(e));
      for (const x of r.numeros) assert.ok(x.texto.trim().length > 0 && !/(^|\s)0 /.test(x.texto), `${JSON.stringify(e)}: ${x.texto}`);
    } else if (r.estado === "arranque") assert.equal(r.frase, ARRANQUE_A_FRIO_DO_PAPEL[e.papel], JSON.stringify(e));
  }
  assert.deepEqual([...vistos].sort(), ["avaliador", "morador", "proprietario"]);
  // O arranque de cada papel é a frase fechada dele.
  assert.deepEqual(ARRANQUE_A_FRIO_DO_PAPEL, { morador: ARRANQUE_A_FRIO, proprietario: ARRANQUE_A_FRIO, avaliador: ARRANQUE_A_FRIO_AVALIADOR });
  assert.deepEqual(numerosDoPapel({ papel: "morador", numeros: { estadias: 0, dias: 0 }, reputacao: null }), { estado: "arranque", frase: ARRANQUE_A_FRIO });
  assert.deepEqual(numerosDoPapel({ papel: "proprietario", numeros: { estadias: 0, dias: 0 }, reputacao: { media: 0, n: 0 }, imoveisAtivos: 3 }), { estado: "arranque", frase: ARRANQUE_A_FRIO });
  // A leitura que falhou não é "nada para contar": o estado é nomeado, sem frase e sem número inventado.
  assert.deepEqual(numerosDoPapel({ papel: "avaliador", avaliador: null }), { estado: "sem-leitura" });
  assert.deepEqual(numerosDoPapel({ papel: "morador", numeros: null, reputacao: null }), { estado: "sem-leitura" });
});

test("avaliador: os imóveis avaliados vêm só dos pedidos concluídos com o laudo emitido; o mesmo imóvel conta uma vez", () => {
  assert.equal(STATUS_AVALIACAO_CONCLUIDA, "laudo_emitido");
  assert.equal(
    contarImoveisAvaliados([
      { status: "laudo_emitido", property_id: "a" },
      { status: "laudo_emitido", property_id: "a" },
      { status: "laudo_emitido", property_id: "b" },
      { status: "realizada", property_id: "c" },
      { status: "agendado", property_id: "d" },
      { status: "cancelada", property_id: "e" },
      { status: "laudo_emitido", property_id: null },
    ]),
    2,
  );
  assert.equal(contarImoveisAvaliados([]), 0);
});

/** Os ficheiros .ts/.tsx de src (sem testes). */
function fontesDoSite(dir = join(RAIZ, "src")): string[] {
  const out: string[] = [];
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome);
    if (statSync(p).isDirectory()) out.push(...fontesDoSite(p));
    else if (/\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome)) out.push(relative(RAIZ, p));
  }
  return out;
}

test("ligações: a leitura do avaliador e o cartão leem a fonte única; nenhuma superfície lê a peça interna", () => {
  const srv = fonte("src/lib/data/confianca-do-perfil.ts");
  const corpo = srv.slice(srv.indexOf("export async function numerosDoAvaliador"), srv.indexOf("export async function fatosDosSelos"));
  assert.match(corpo, /from\("vistoria_pedidos"\)\.select\("status, property_id"\)\.in\("avaliador_id", creds\)\.eq\("status", STATUS_AVALIACAO_CONCLUIDA\)\.eq\("teste", false\)/);
  assert.match(corpo, /from\("vistoria_conduta"\)[^;]*\.eq\("autor", "dono"\)\.not\("publicada_em", "is", null\)/, "só as notas dos proprietários já publicadas");
  assert.match(corpo, /contarImoveisAvaliados\(/);
  assert.match(corpo, /notaConduta\(linhas\)/, "a média da página pública");
  assert.match(corpo, /if \(ped\.error \|\| cond\.error\) return null;/, "a falha não vira zero");
  assert.match(fonte("src/lib/data/reputacao-do-modo-actions.ts"), /numerosDoAvaliador\(admin, uid\)/);
  assert.match(fonte("src/lib/perfil/reputacao-do-modo.ts"), /numerosDoPapel\(\{ papel: "avaliador", avaliador: f\.avaliador \}\)/);
  const cartao = fonte("src/components/account/reputacao-do-modo.tsx");
  assert.match(cartao, /\{r\.arranque\}/, "o cartão mostra a frase do papel, da fonte");
  assert.doesNotMatch(cartao, /ARRANQUE_A_FRIO/, "nunca a frase das estadias fixa no cartão");
  // As superfícies não leem a peça interna das estadias (numerosVisiveis): só numerosDoPapel, que nunca dá lista vazia.
  for (const rel of fontesDoSite()) {
    if (rel === join("src", "lib", "perfil", "numeros-de-confianca.ts")) continue;
    assert.doesNotMatch(fonte(rel), /\bnumerosVisiveis\b|\bnumerosDoCartao\b/, rel);
  }
});

test("DA-1 (Pista 4, cura (a)). 'Na Viva desde' aparece uma vez no cartão, nos três modos: só no cabeçalho", () => {
  // As peças do cartão (numerosDoPapel → reputacaoDoModo) nunca trazem o "desde", em papel nenhum.
  for (const e of todasAsEntradas()) {
    const r = numerosDoPapel(e);
    const visto = r.estado === "numeros" ? r.numeros.map((x) => x.texto).join(" · ") : r.estado === "arranque" ? r.frase : "";
    assert.doesNotMatch(visto, /Na Viva desde/, JSON.stringify(e));
    if (r.estado === "numeros") assert.ok(!r.numeros.some((x) => x.chave === "desde"), JSON.stringify(e));
  }
  for (const modo of ["morador", "proprietario", "parceiro"] as const) {
    const f: FatosDaReputacao = {
      morador: { numeros: { estadias: 2, dias: 95 }, avaliacoes: { media: 4.8, n: 2 } },
      proprietario: { numeros: { estadias: 5, dias: 400 }, avaliacoes: { media: 4.6, n: 4 }, imoveisAtivos: 3 },
      avaliador: av(12, { media: 4.8, n: 5 }),
    };
    assert.doesNotMatch(reputacaoDoModo(modo, f).numeros.map((x) => x.texto).join(" · "), /Na Viva desde/, modo);
  }
  // O cabeçalho do cartão diz o "desde" uma vez; a lista do modo (NumerosDoModo) não o escreve.
  // Asserção alterada (item 54, ronda de prova das 03h do Gerente, 19/12): o cabeçalho escreve o "desde" pela fonte da
  // página pública (FatosDoEspelho → fatosDoEspelho → desdeLabel), uma vez; o cartão não o escreve à mão em lado nenhum.
  const cartao = fonte("src/components/account/seu-perfil-publico.tsx");
  assert.equal((cartao.match(/<FatosDoEspelho publico=\{p\} \/>/g) ?? []).length, 1);
  assert.doesNotMatch(cartao, /Na Viva desde \{/);
  assert.deepEqual(
    fatosDoEspelho({ desde: "2025-03-10T12:00:00Z", imoveisAtivos: 3, resposta: null, ehDono: true }).filter((f) => /Na Viva desde/.test(f.texto)).map((f) => f.chave),
    ["desde"],
  );
  assert.doesNotMatch(fonte("src/components/account/reputacao-do-modo.tsx"), /Na Viva desde|desdeLabel/);
  // A linha pública (sem cabeçalho com a data) mantém-no.
  assert.match(linhaResumoAvaliador(av(12, { media: 4.8, n: 5 })) ?? "", / · Na Viva desde março de 2025$/);
});
