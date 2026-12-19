/*
  E1487, emenda variante A — o trio (ordem do Gerente de 15/12; decisão do coordenador na confirmação da consulta do
  Airbnb; textos fechados pelo coordenador a 15/12): a reputação segue o modo ativo, a etiqueta "Perfil · X" e o ponto de
  atenção no papel inativo do seletor. Trava PURA (node --test) das regras e da ligação às fontes únicas.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import {
  ETIQUETA_DO_MODO,
  NADA_AGUARDANDO,
  aguardandoDosAvisos,
  notaCandidaturas,
  notaDoPapelInativo,
  notaMensagens,
  reputacaoDoModo,
  type FatosDaReputacao,
} from "./reputacao-do-modo.ts";
import { ARRANQUE_A_FRIO, linhaResumoCandidatura, numerosDoPapel, numerosVisiveis, somarEstadias, textoNota, type NumerosDeConfianca } from "./numeros-de-confianca.ts";
import { seletorDeModo, menuUnico, type ContaDoMenu } from "../menu-unico/menu-unico.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const bruto = (rel: string) => readFileSync(join(RAIZ, rel), "utf8");
const fonte = (rel: string) => fonteSemComentarios(bruto(rel));

const n = (estadias: number, dias: number): NumerosDeConfianca => ({ estadias, dias });
const SEM_NADA: FatosDaReputacao = {
  morador: { numeros: n(0, 0), avaliacoes: { media: 0, n: 0 } },
  proprietario: { numeros: n(0, 0), avaliacoes: { media: 0, n: 0 }, imoveisAtivos: 3 },
};
const COM_ESTADIAS: FatosDaReputacao = {
  morador: { numeros: n(2, 95), avaliacoes: { media: 4.8, n: 2 } },
  proprietario: { numeros: n(5, 400), avaliacoes: { media: 4.6, n: 4 }, imoveisAtivos: 3 },
};
/** O espelho (#4815): os números visíveis do papel, sem a nota (que tem a sua linha). */
const espelho = (numeros: NumerosDeConfianca | null, papel: "morador" | "proprietario", imoveisAtivos?: number | null) =>
  numerosVisiveis({ numeros, papel, reputacao: null, imoveisAtivos }).filter((x) => x.chave !== "avaliacoes").map((x) => x.texto);
/** A reputação do modo (o trio, que segue o seletor). */
const doModo = (f: FatosDaReputacao, modo: "morador" | "proprietario") => reputacaoDoModo(modo, f).numeros.map((x) => x.texto);

test("E1487-T1. as frases do modo (a etiqueta e as notas do ponto de atenção), com o singular", () => {
  assert.deepEqual(ETIQUETA_DO_MODO, { morador: "Perfil · Morador", proprietario: "Perfil · Proprietário", parceiro: "Perfil · Avaliador" });
  assert.equal(notaCandidaturas(1), "1 candidatura aguardando no modo Proprietário");
  assert.equal(notaCandidaturas(4), "4 candidaturas aguardando no modo Proprietário");
  assert.equal(notaMensagens(1), "1 mensagem nova no modo Morador");
  assert.equal(notaMensagens(6), "6 mensagens novas no modo Morador");
});

test("E1487-T2. a reputação segue o modo ativo, com os números e os textos da fonte única; sem estadias, nenhum número", () => {
  // Asserção alterada (FU-1/FU-2 e DP-1 opção A, decisões do coordenador de 16/12): a lista única do cartão é a de
  // numeros-de-confianca.ts (numerosDoCartao) — o detalhe "{d} dias em {e} estadias" nas duas peças (Dúvida 12), a nota
  // recebida NESSE papel e os imóveis, todos com o texto da fonte.
  const m = reputacaoDoModo("morador", COM_ESTADIAS);
  assert.equal(m.etiqueta, "Perfil · Morador");
  assert.deepEqual(m.numeros, [
    { id: "estadias", texto: "2 estadias concluídas", detalhe: "95 dias em 2 estadias" },
    { id: "meses", texto: "3 meses morados pela Viva", detalhe: "95 dias em 2 estadias" },
    { id: "avaliacoes", texto: textoNota({ media: 4.8, n: 2 }) },
  ]);
  // Asserção alterada (a regra dos três papéis — decisão do coordenador, 16/12): o arranque é a frase do papel, ou null.
  assert.equal(m.arranque, null);
  const p = reputacaoDoModo("proprietario", COM_ESTADIAS);
  assert.deepEqual(p.numeros.map((x) => x.id), ["estadias", "meses", "avaliacoes", "imoveis"]);
  assert.equal(p.numeros[2].texto, textoNota({ media: 4.6, n: 4 }), "as avaliações recebidas COMO proprietário");
  assert.deepEqual(
    p.numeros.map((x) => x.texto),
    numerosVisiveis({ numeros: n(5, 400), papel: "proprietario", reputacao: { media: 4.6, n: 4 }, imoveisAtivos: 3 }).map((x) => x.texto),
    "os textos do dono são os da fonte",
  );
  // Leitura que falhou (null) e sem nota: nada aparece (nem o arranque a frio).
  // Asserção alterada (a regra dos três papéis — decisão do coordenador, 16/12): "arranque: false" passa a "arranque: null"; e o avaliador
  // passou a ter números (numerosDoPapel): sem a leitura dele (aqui, ausente), nada — os números dele são da trava
  // src/lib/perfil/numeros-do-avaliador.test.ts.
  assert.deepEqual(reputacaoDoModo("morador", { ...COM_ESTADIAS, morador: { numeros: null, avaliacoes: null } }), { modo: "morador", etiqueta: "Perfil · Morador", numeros: [], arranque: null });
  assert.deepEqual(reputacaoDoModo("proprietario", { ...COM_ESTADIAS, proprietario: null }).numeros, [], "sem papel de dono, nada");
  assert.deepEqual(reputacaoDoModo("parceiro", COM_ESTADIAS), { modo: "parceiro", etiqueta: "Perfil · Avaliador", numeros: [], arranque: null }, "sem a leitura do avaliador, nada");
});

test("DP-1 trava A. o arranque a frio: só a frase fechada, nenhum número, nunca 'Ainda sem avaliações'", () => {
  for (const modo of ["morador", "proprietario"] as const) {
    const r = reputacaoDoModo(modo, SEM_NADA);
    assert.deepEqual(r.numeros, [], `${modo}: nenhum número, nem zero`);
    // Asserção alterada (a regra dos três papéis — decisão do coordenador, 16/12): o arranque é a própria frase do papel.
    assert.equal(r.arranque, ARRANQUE_A_FRIO, `${modo}: a frase do arranque a frio`);
  }
  assert.equal(ARRANQUE_A_FRIO, "Ainda não há estadias concluídas na Viva. Quando você concluir a primeira, seus números aparecem aqui.");
  // Com avaliações e sem estadias concluídas: a linha das avaliações com os números (ponto 5).
  const soNota: FatosDaReputacao = { morador: { numeros: n(0, 0), avaliacoes: { media: 4.5, n: 2 } }, proprietario: null };
  // Asserção alterada (a regra dos três papéis — decisão do coordenador, 16/12): numerosDoCartao deu lugar a numerosDoPapel (que nunca
  // devolve lista vazia), e o cartão mostra a frase do papel que a fonte devolve ({r.arranque}).
  assert.deepEqual(reputacaoDoModo("morador", soNota), { modo: "morador", etiqueta: "Perfil · Morador", numeros: [{ id: "avaliacoes", texto: textoNota({ media: 4.5, n: 2 }) }], arranque: null });
  const soNotaSemLeitura = numerosDoPapel({ numeros: null, papel: "morador", reputacao: { media: 5, n: 1 } });
  assert.deepEqual(soNotaSemLeitura.estado === "numeros" ? soNotaSemLeitura.numeros.map((x) => x.chave) : soNotaSemLeitura, ["avaliacoes"]);
  const c = fonte("src/components/account/reputacao-do-modo.tsx");
  assert.match(c, /if \(r\.arranque\)[\s\S]*\{r\.arranque\}/, "o cartão mostra a frase da fonte");
  for (const rel of ["src/components/account/reputacao-do-modo.tsx", "src/components/account/seu-perfil-publico.tsx", "src/lib/perfil/reputacao-do-modo.ts"]) {
    assert.doesNotMatch(fonte(rel), /Ainda sem avaliações/, `${rel}: sem "Ainda sem avaliações" (a frase fechada é o estado vazio)`);
  }
});

test("DP-1 trava B. uma lista de números só no cartão, a do modo ativo; trocar de modo troca os números", () => {
  const seu = fonte("src/components/account/seu-perfil-publico.tsx");
  assert.equal((seu.match(/<NumerosDoModo \/>/g) ?? []).length, 1, "o cartão tem a lista do modo, uma vez");
  assert.doesNotMatch(seu, /numerosVisiveis|ehDono|perfil-numeros|ARRANQUE_A_FRIO|LinhasDaReputacao|reputacao-numeros/, "nenhuma segunda lista (nem a do papel por ehDono)");
  const c = fonte("src/components/account/reputacao-do-modo.tsx");
  assert.equal((c.match(/data-testid="perfil-numeros"/g) ?? []).length, 1);
  assert.equal((c.match(/data-testid="perfil-numeros-arranque"/g) ?? []).length, 1);
  assert.doesNotMatch(c, /LinhasDaReputacao|reputacao-numeros|reputacao-avaliacoes|<dt/, "a LinhasDaReputacao deixou de mostrar números (saiu)");
  // Na hora, sem recarregar: o modo é o papel da barra (o do seletor), e os fatos dos DOIS papéis já estão lidos.
  const corpo = c.slice(c.indexOf("export function NumerosDoModo"));
  assert.match(corpo, /const modo = useModoDoPerfil\(\);\s*const fatos = useFatosDaReputacao\(\);/);
  assert.match(corpo, /reputacaoDoModo\(modo, fatos\)/);
  // Uma conta que é morador e dono: o modo escolhido decide os números.
  const ambos: FatosDaReputacao = { morador: { numeros: n(1, 45), avaliacoes: null }, proprietario: { numeros: n(3, 215), avaliacoes: null, imoveisAtivos: 2 } };
  assert.deepEqual(doModo(ambos, "morador"), ["1 estadia concluída", "1 mês morado pela Viva"]);
  assert.deepEqual(doModo(ambos, "proprietario"), numerosVisiveis({ numeros: n(3, 215), papel: "proprietario", reputacao: null, imoveisAtivos: 2 }).map((x) => x.texto));
  assert.notDeepEqual(doModo(ambos, "morador"), doModo(ambos, "proprietario"));
  // "estadias? concluídas?" exatamente uma vez no que o cartão mostra, em cada caso.
  for (const f of [ambos, SEM_NADA, COM_ESTADIAS])
    for (const modo of ["morador", "proprietario"] as const) {
      const r = reputacaoDoModo(modo, f);
      const visto = [...r.numeros.map((x) => x.texto), r.arranque ? ARRANQUE_A_FRIO : ""].join(" · ");
      assert.equal((visto.match(/estadias? concluídas?/g) ?? []).length, 1, `${modo}: ${visto}`);
    }
});

test("FU-1/FU-2 trava 1. contrato concluído SEM blocos, de 45 dias: o espelho e o seletor mostram os dois '1 mês morado pela Viva'", () => {
  // A soma é a da fonte (somarEstadias, sobre o contrato): não depende de blocos.
  const numeros = somarEstadias([{ status: "concluido", prazo_total_dias: 45 }]);
  assert.deepEqual(numeros, { estadias: 1, dias: 45 });
  const f: FatosDaReputacao = { morador: { numeros, avaliacoes: null }, proprietario: null };
  assert.ok(espelho(numeros, "morador").includes("1 mês morado pela Viva"), "o espelho");
  assert.ok(doModo(f, "morador").includes("1 mês morado pela Viva"), "o seletor (a reputação do modo)");
  assert.deepEqual(doModo(f, "morador"), espelho(numeros, "morador"), "as mesmas peças, com os mesmos textos");
});

test("FU-1/FU-2 trava 2. contrato de 20 dias: nenhuma superfície mostra meses, todas mostram '1 estadia concluída'", () => {
  const numeros = somarEstadias([{ status: "concluido", prazo_total_dias: 20 }]);
  const f: FatosDaReputacao = { morador: { numeros, avaliacoes: null }, proprietario: { numeros, avaliacoes: null, imoveisAtivos: null } };
  const superficies: [string, string][] = [
    ["espelho morador", espelho(numeros, "morador").join(" · ")],
    ["espelho proprietário", espelho(numeros, "proprietario").join(" · ")],
    ["seletor morador", doModo(f, "morador").join(" · ")],
    ["seletor proprietário", doModo(f, "proprietario").join(" · ")],
    ["candidatura", linhaResumoCandidatura({ numeros, reputacao: null }) ?? ""],
  ];
  for (const [nome, t] of superficies) {
    assert.match(t, /(^| · )1 estadia concluída( · |$)/, `${nome}: "1 estadia concluída"`);
    assert.doesNotMatch(t, /m[eê]s(es)?/i, `${nome}: nenhum mês`);
  }
});

test("FU-1/FU-2 trava 3. o seletor e o espelho dão o MESMO número para qualquer soma: a soma é uma só", () => {
  // Um mutante na soma de numeros-de-confianca.ts muda as duas superfícies ao mesmo tempo (prova à parte, com mutantes):
  // aqui, para cada soma, as peças do seletor são exatamente as do espelho.
  for (const [e, d] of [[1, 0], [1, 29], [1, 30], [1, 45], [2, 95], [3, 215], [5, 400]] as const) {
    for (const papel of ["morador", "proprietario"] as const) {
      const f: FatosDaReputacao = { morador: { numeros: n(e, d), avaliacoes: null }, proprietario: { numeros: n(e, d), avaliacoes: null, imoveisAtivos: 2 } };
      assert.deepEqual(doModo(f, papel), espelho(n(e, d), papel, papel === "proprietario" ? 2 : null), `${papel} ${e}/${d}`);
      const detalhes = reputacaoDoModo(papel, f).numeros.filter((x) => x.id !== "imoveis").map((x) => x.detalhe);
      const doEspelho = numerosVisiveis({ numeros: n(e, d), papel, reputacao: null }).filter((x) => x.chave !== "avaliacoes" && x.chave !== "imoveis").map((x) => x.detalhe);
      assert.deepEqual(detalhes, doEspelho, `${papel} ${e}/${d}: o detalhe ao toque`);
    }
  }
});

test("FU-1/FU-2 trava 4. não existe no #4813 nenhuma soma de dias nem texto dos números fora da fonte", () => {
  const nossos = ["src/lib/perfil/reputacao-do-modo.ts", "src/lib/data/reputacao-do-modo-actions.ts", "src/components/account/reputacao-do-modo.tsx"];
  for (const rel of nossos) {
    const s = fonte(rel);
    assert.doesNotMatch(s, /prazo_total_dias|contrato_blocos|datasDaEstadia|diasInclusivos|from\("contratos"\)|STATUS_(DA_)?ESTADIA/, `${rel}: nenhuma leitura própria dos contratos`);
    assert.doesNotMatch(s, /dias\s*\+=|\/\s*30\b|Math\.floor|DIAS_(DO|POR)_MES/, `${rel}: nenhuma soma nem conta de meses`);
    assert.doesNotMatch(s, /estadias? concluídas?|mes(es)? (morados?|alugados?)|dias? em \$|imóve(l|is) (ativos?|na Viva)/, `${rel}: nenhum texto dos números`);
  }
  const srv = fonte("src/lib/data/reputacao-do-modo-actions.ts");
  assert.match(srv, /numerosDeConfianca\(admin, \[uid\], "morador"\)/, "o morador lê a fonte única");
  assert.match(srv, /numerosDeConfianca\(admin, \[uid\], "proprietario"\)/, "o dono lê a fonte única");
  // Asserção alterada (a regra dos três papéis — decisão do coordenador, 16/12): numerosDoCartao → numerosDoPapel.
  assert.match(fonte("src/lib/perfil/reputacao-do-modo.ts"), /numerosDoPapel\(\{ numeros: papel\.numeros, papel: modo, reputacao: papel\.avaliacoes,/, "o modo usa as peças e os textos da fonte");
  assert.doesNotMatch(fonte("src/components/account/reputacao-do-modo.tsx"), /textoNota|Star/, "a nota vem já como texto da fonte, na lista");
});

test("E1487-T4. as outras fontes: avaliações por papel e imóveis da página pública", () => {
  const srv = fonte("src/lib/data/reputacao-do-modo-actions.ts");
  assert.match(srv, /getReputacao\(uid, "morador"\)/);
  assert.match(srv, /getReputacao\(uid, "proprietario"\)/);
  assert.match(srv, /imoveisAtivos: dono\.imoveisAtivos/, "os imóveis do dono vêm da fonte da página pública");
  // getReputacao com o papel: como morador, as dos proprietários; como dono, as dos moradores.
  const aval = fonte("src/lib/data/avaliacoes-actions.ts");
  assert.match(aval, /eq\("papel_autor", papel === "morador" \? "proprietario" : "inquilino"\)/);
});

test("E1487-T5. a etiqueta e o espelho leem o MESMO modo do menu; o espelho mostra as linhas do modo", () => {
  const c = fonte("src/components/account/reputacao-do-modo.tsx");
  assert.match(c, /useBarraDoPapel\("tenant", false\)\.papel \?\? "morador"/, "o papel da barra, o mesmo de modoDaBarra no menu");
  assert.match(c, /reputacaoDoModo\(modo, fatos\)/);
  assert.match(c, /\{ETIQUETA_DO_MODO\[modo\]\}/);
  assert.match(c, /<ComExplicacao frase=\{n\.detalhe\} testid="numero-explicado">/, "os números abrem os dias ao toque (o mesmo botão do espelho)");
  assert.match(fonte("src/components/menu-unico/menu-unico-da-casca.tsx"), /const modoDaBarra: ModoDoMenu = barra\.papel \?\? "morador";/);
  const como = fonte("src/components/account/como-os-outros-te-veem.tsx");
  assert.ok(como.indexOf("<EtiquetaDoModo />") >= 0 && como.indexOf("<EtiquetaDoModo />") < como.indexOf("<h2"), "a etiqueta junto ao título do bloco");
  assert.doesNotMatch(como, /onClick|trocar/, "a etiqueta só informa (a troca é no menu)");
  // Asserção alterada (FU-2 e DP-1 opção A): os selos ficam numa linha só (E1499, com a frase); os números, na lista do modo.
  const seu = fonte("src/components/account/seu-perfil-publico.tsx");
  assert.equal((seu.match(/<dt className="text-muted">Selos<\/dt>/g) ?? []).length, 1, "uma linha de selos");
  assert.doesNotMatch(c, /Selos/, "a reputação do modo não repete os selos");
});

test("E1487-T6. o ponto de atenção: a mesma leitura do sino, só no papel inativo e sempre com a nota", () => {
  const avisos = [
    { evento: "candidatura_nova", ref_id: "l1", lido_em: null, resolvido_em: null },
    { evento: "candidatura_nova", ref_id: "l2", lido_em: null, resolvido_em: null },
    { evento: "candidatura_nova", ref_id: "l3", lido_em: "2026-12-01", resolvido_em: null },
    { evento: "new_message", ref_id: "c-morador", lido_em: null, resolvido_em: null },
    { evento: "new_message", ref_id: "c-dono", lido_em: null, resolvido_em: null },
    { evento: "new_message", ref_id: "c-desconhecida", lido_em: null, resolvido_em: null },
    { evento: "new_message", ref_id: "c-morador", lido_em: null, resolvido_em: "2026-12-02" },
  ];
  const papeis = new Map([["c-morador", "inquilino"], ["c-dono", "proprietario"]]);
  assert.deepEqual(aguardandoDosAvisos(avisos, papeis), { candidaturas: 2, mensagensMorador: 1 });
  const dono: ContaDoMenu = { morador: true, proprietario: true, avaliador: false, equipe: false, estadiaAtiva: false, imoveisAtivos: 2, indicacoes: false };
  const ag = { candidaturas: 2, mensagensMorador: 3 };
  // No modo Morador: o ponto no Proprietário (candidaturas); o Morador, ativo, sem ponto.
  const sm = seletorDeModo(dono, "morador", ag);
  assert.deepEqual(sm.opcoes.map((o) => [o.papel, !!o.ponto]), [["morador", false], ["proprietario", true]]);
  assert.deepEqual(sm.notas, ["2 candidaturas aguardando no modo Proprietário"]);
  // No modo Proprietário: o ponto no Morador (mensagens).
  const sp = seletorDeModo(dono, "proprietario", ag);
  assert.deepEqual(sp.opcoes.map((o) => [o.papel, !!o.ponto]), [["morador", true], ["proprietario", false]]);
  assert.deepEqual(sp.notas, ["3 mensagens novas no modo Morador"]);
  // Nada aguardando (ou sem a leitura): nenhum ponto, nenhuma nota.
  for (const a of [NADA_AGUARDANDO, null, undefined]) {
    const s = seletorDeModo(dono, "morador", a);
    assert.ok(s.opcoes.every((o) => !o.ponto));
    assert.deepEqual(s.notas, []);
  }
  assert.equal(notaDoPapelInativo("parceiro", ag), null);
  // A conta sem imóvel não tem Proprietário: nada de ponto nem nota de candidaturas.
  assert.deepEqual(seletorDeModo({ ...dono, proprietario: false, imoveisAtivos: 0 }, "morador", ag).notas, []);
  // O menu passa o que aguarda ao seletor.
  assert.deepEqual(menuUnico({ ...dono, modo: "morador", aguardando: ag }).seletor!.notas, ["2 candidaturas aguardando no modo Proprietário"]);
});

test("E1487-T7. o ponto lê a fonte do sino: o resumo do sino, a rota e a loja", () => {
  const acts = fonte("src/lib/data/avisos-actions.ts");
  const resumo = acts.slice(acts.indexOf("export async function resumoDoSino"), acts.indexOf("export async function meusAvisos"));
  assert.match(resumo, /\.from\("avisos"\)\.select\("evento, ref_id, prioridade, lido_em, resolvido_em"\)\.eq\("usuario_id", s\.userId\)\.is\("lido_em", null\)\.is\("resolvido_em", null\)/, "a MESMA leitura do número do sino");
  assert.match(resumo, /aguardando/);
  const telas = fonte("src/lib/data/avisos-telas.ts");
  assert.match(telas, /aguardandoPorPapel\(resumo\.aguardando\)/);
  assert.match(telas, /papelDaConversa\(/, "o papel da conversa pela regra das Mensagens");
  assert.match(telas, /aguardandoDosAvisos\(avisos, papeis\)/);
  assert.match(fonte("src/app/api/painel/avisos/route.ts"), /aguardando: t\.aguardando/);
  const sino = fonte("src/components/painel/sino-avisos.tsx");
  assert.match(sino, /aguardando: normalizarAguardando\(j\.aguardando\)/);
  assert.match(sino, /naoLidas: 0, aguardando: NADA_AGUARDANDO/, "marcar tudo lido apaga o ponto junto com o número do sino");
  const casca = fonte("src/components/menu-unico/menu-unico-da-casca.tsx");
  assert.match(casca, /const sino = useAvisos\(\);/);
  assert.match(casca, /menuUnico\(\{ \.\.\.conta, modo, aguardando: sino\.aguardando \}\)/);
  const comp = fonte("src/components/menu-unico/seletor-de-modo.tsx");
  // Item 31 (asserção alterada): na pílula compacta (três papéis) o ponto vai ao canto de cima, fora do nome (pontoCompacto).
  assert.match(comp, /\{o\.ponto && <span aria-hidden className=\{compacta \? EST_SELETOR\.pontoCompacto : EST_SELETOR\.ponto\} data-testid=\{`mu-seletor-ponto-\$\{o\.papel\}`\} \/>\}/);
  assert.match(comp, /seletor\.notas\.map\(/);
});

/** Os ficheiros de produção (sem testes nem specs). */
function producao(dir: string): string[] {
  const out: string[] = [];
  for (const n of readdirSync(join(RAIZ, dir))) {
    const rel = `${dir}/${n}`;
    if (statSync(join(RAIZ, rel)).isDirectory()) out.push(...producao(rel));
    else if (/\.(ts|tsx)$/.test(n) && !/\.test\.tsx?$/.test(n)) out.push(rel);
  }
  return out;
}

test("E1487-T8. cada frase é uma constante única; as formas proibidas não entram", () => {
  const casa = "src/lib/perfil/reputacao-do-modo.ts";
  // Asserção alterada (FU-1/FU-2): os textos dos números moram na fonte única (numeros-de-confianca.ts); aqui, só os do modo.
  const frases = [/Perfil · (Morador|Proprietário|Avaliador)/, /aguardando no modo/, /novas? no modo Morador/];
  for (const rel of producao("src")) {
    if (rel === casa) continue;
    const s = fonte(rel);
    for (const f of frases) assert.doesNotMatch(s, f, `${rel}: a frase ${f} mora em ${casa}`);
  }
  // As formas que o verificador de português proíbe nunca entram nos textos do trio.
  for (const rel of [casa, "src/components/account/reputacao-do-modo.tsx", "src/lib/data/reputacao-do-modo-actions.ts", "src/components/menu-unico/seletor-de-modo.tsx", "src/lib/menu-unico/menu-unico.ts"]) {
    for (const proibida of ["Confirmámos", "à espera", "O seu perfil"]) assert.ok(!bruto(rel).includes(proibida), `${rel}: ${proibida}`);
  }
});

test("E1487-T9. arranque a frio: a página pública e o cartão do dono nunca mostram '0 estadias concluídas' (fonte única)", () => {
  // Asserção alterada (FU-2): a linha das estadias é a da fonte única (#4815), uma só por superfície.
  // Asserção alterada (#4826, prova ao vivo de 16/12): a página pública desenha os fatos de fatosDoDono, que só leva as
  // estadias com 1 ou mais, com o texto da fonte única (textoEstadias).
  assert.match(fonte("src/app/(public)/proprietario/[id]/page.tsx"), /fatosDoDono\(\{[^}]*numeros: p\.numeros,/);
  assert.match(fonte("src/lib/perfil/fatos-do-dono.ts"), /if \(p\.numeros && p\.numeros\.estadias > 0\) \{\s*out\.push\(\{ chave: "estadias", texto: textoEstadias\(p\.numeros\.estadias\)/);
  const card = fonte("src/components/property/owner-card.tsx");
  assert.match(card, /linhaResumoAnuncio\(\{ numeros: proprietario\.numeros,/, "o cartão: a linha de resumo da fonte");
  assert.doesNotMatch(card, /proprietario\.estadiasConcluidas|textoEstadiasConcluidas/, "nenhum segundo número de estadias no cartão");
});
