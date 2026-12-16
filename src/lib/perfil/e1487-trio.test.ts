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
  SELO_DOCUMENTO_DO_IMOVEL,
  SELO_DOCUMENTOS_APROVADOS,
  SELO_LINKEDIN_CONECTADO,
  SELO_TELEFONE_VERIFICADO,
  STATUS_DA_ESTADIA_CONCLUIDA,
  aguardandoDosAvisos,
  mesesDosDias,
  notaCandidaturas,
  notaDoPapelInativo,
  notaMensagens,
  reputacaoDoModo,
  selosDoModo,
  textoDiasEmEstadias,
  textoEstadiasConcluidas,
  textoMesesAlugados,
  textoMesesMorados,
  type FatosDaReputacao,
} from "./reputacao-do-modo.ts";
import { seletorDeModo, menuUnico, type ContaDoMenu } from "../menu-unico/menu-unico.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const bruto = (rel: string) => readFileSync(join(RAIZ, rel), "utf8");
const fonte = (rel: string) => fonteSemComentarios(bruto(rel));

const SEM_NADA: FatosDaReputacao = {
  desde: "2025-03-10T12:00:00Z",
  telefoneVerificado: false,
  smsDisponivel: false,
  linkedinConectado: false,
  linkedinLigado: false,
  documentoDoImovelConferido: false,
  documentosAprovados: false,
  morador: { estadias: 0, dias: 0, avaliacoes: { media: 0, n: 0 } },
  proprietario: { estadias: 0, dias: 0, avaliacoes: { media: 0, n: 0 }, imoveisAtivos: 3 },
};
const COM_ESTADIAS: FatosDaReputacao = {
  ...SEM_NADA,
  morador: { estadias: 2, dias: 95, avaliacoes: { media: 4.8, n: 2 } },
  proprietario: { estadias: 5, dias: 400, avaliacoes: { media: 4.6, n: 4 }, imoveisAtivos: 3 },
};

test("E1487-T1. os textos fechados do coordenador, com o singular, e os meses = dias ÷ 30 para baixo", () => {
  assert.equal(textoEstadiasConcluidas(1), "1 estadia concluída");
  assert.equal(textoEstadiasConcluidas(7), "7 estadias concluídas");
  assert.equal(textoMesesMorados(1), "1 mês morado pela Viva");
  assert.equal(textoMesesMorados(3), "3 meses morados pela Viva");
  assert.equal(textoMesesAlugados(1), "1 mês alugado pela Viva");
  assert.equal(textoMesesAlugados(13), "13 meses alugados pela Viva");
  assert.equal(textoDiasEmEstadias(95, 2), "95 dias em 2 estadias");
  assert.deepEqual(ETIQUETA_DO_MODO, { morador: "Perfil · Morador", proprietario: "Perfil · Proprietário", parceiro: "Perfil · Avaliador" });
  assert.equal(notaCandidaturas(1), "1 candidatura aguardando no modo Proprietário");
  assert.equal(notaCandidaturas(4), "4 candidaturas aguardando no modo Proprietário");
  assert.equal(notaMensagens(1), "1 mensagem nova no modo Morador");
  assert.equal(notaMensagens(6), "6 mensagens novas no modo Morador");
  // A métrica é MESES: dias ÷ 30, arredondado para baixo.
  assert.deepEqual([0, 29, 30, 59, 60, 95, 400].map(mesesDosDias), [0, 0, 1, 1, 2, 3, 13]);
});

test("E1487-T2. a reputação segue o modo ativo; sem estadias concluídas, nenhum número (nem zero)", () => {
  const m = reputacaoDoModo("morador", COM_ESTADIAS);
  assert.equal(m.etiqueta, "Perfil · Morador");
  assert.deepEqual(m.numeros, [
    { id: "estadias", texto: "2 estadias concluídas" },
    { id: "meses", texto: "3 meses morados pela Viva", detalhe: "95 dias em 2 estadias" },
  ]);
  assert.deepEqual(m.avaliacoes, { media: 4.8, n: 2 });
  const p = reputacaoDoModo("proprietario", COM_ESTADIAS);
  assert.deepEqual(p.numeros.map((n) => n.texto), ["5 estadias concluídas", "13 meses alugados pela Viva", "3 imóveis na Viva"]);
  assert.equal(p.numeros[1].detalhe, "400 dias em 5 estadias");
  assert.deepEqual(p.avaliacoes, { media: 4.6, n: 4 }, "as avaliações recebidas COMO proprietário");
  // Sem estadias concluídas: nenhum número (nem as avaliações nem os imóveis), nunca um zero.
  for (const modo of ["morador", "proprietario"] as const) {
    const r = reputacaoDoModo(modo, SEM_NADA);
    assert.deepEqual(r.numeros, [], modo);
    assert.equal(r.avaliacoes, null, modo);
    assert.deepEqual(r.selos, ["Membro desde 2025"], `${modo}: só "Membro desde" e os selos verdadeiros`);
  }
  // Leitura que falhou (null): nada aparece.
  assert.deepEqual(reputacaoDoModo("morador", { ...COM_ESTADIAS, morador: { estadias: null, dias: null, avaliacoes: null } }).numeros, []);
  // EX-4 (coordenador, 18:14 de 15/12): menos de 30 dias → os meses escondem-se (nunca "0 meses"), e o detalhe vai às estadias.
  const curta = reputacaoDoModo("morador", { ...COM_ESTADIAS, morador: { estadias: 1, dias: 20, avaliacoes: null } }).numeros;
  assert.deepEqual(curta, [{ id: "estadias", texto: "1 estadia concluída", detalhe: "20 dias em 1 estadia" }]);
  // Com 30 dias: "1 mês", e o detalhe fica nos meses (as estadias sem detalhe).
  const mes = reputacaoDoModo("proprietario", { ...COM_ESTADIAS, proprietario: { estadias: 1, dias: 30, avaliacoes: null, imoveisAtivos: null } }).numeros;
  assert.deepEqual(mes, [
    { id: "estadias", texto: "1 estadia concluída" },
    { id: "meses", texto: "1 mês alugado pela Viva", detalhe: "30 dias em 1 estadia" },
  ]);
  // Estadias lidas sem os dias: só as estadias, sem meses nem detalhe.
  assert.deepEqual(reputacaoDoModo("morador", { ...COM_ESTADIAS, morador: { estadias: 2, dias: null, avaliacoes: null } }).numeros, [{ id: "estadias", texto: "2 estadias concluídas" }]);
  // Sem papel de proprietário: o modo dono não inventa números.
  assert.deepEqual(reputacaoDoModo("proprietario", { ...COM_ESTADIAS, proprietario: null }).numeros, []);
  // O avaliador: só "Membro desde" e os selos.
  assert.deepEqual(reputacaoDoModo("parceiro", COM_ESTADIAS).numeros, []);
  assert.equal(reputacaoDoModo("parceiro", COM_ESTADIAS).etiqueta, "Perfil · Avaliador");
});

test("E1487-T3. selo sem a fonte que o prova não aparece; 'Identidade verificada' em lado nenhum", () => {
  const tudo: FatosDaReputacao = { ...COM_ESTADIAS, telefoneVerificado: true, smsDisponivel: true, linkedinConectado: true, linkedinLigado: true, documentoDoImovelConferido: true, documentosAprovados: true };
  assert.deepEqual(selosDoModo("proprietario", tudo), ["Membro desde 2025", SELO_TELEFONE_VERIFICADO, SELO_LINKEDIN_CONECTADO, SELO_DOCUMENTO_DO_IMOVEL]);
  assert.deepEqual(selosDoModo("morador", tudo), ["Membro desde 2025", SELO_TELEFONE_VERIFICADO, SELO_LINKEDIN_CONECTADO, SELO_DOCUMENTOS_APROVADOS]);
  assert.equal(SELO_DOCUMENTO_DO_IMOVEL, "Documento do imóvel conferido pela Viva");
  assert.equal(SELO_DOCUMENTOS_APROVADOS, "Documentos aprovados");
  // Sem fornecedor de SMS, sem chave do LinkedIn: sem esses selos, mesmo com a marca gravada.
  assert.ok(!selosDoModo("morador", { ...tudo, smsDisponivel: false }).includes(SELO_TELEFONE_VERIFICADO));
  assert.ok(!selosDoModo("morador", { ...tudo, linkedinLigado: false }).includes(SELO_LINKEDIN_CONECTADO));
  assert.ok(!selosDoModo("morador", { ...tudo, desde: null }).some((s) => s.startsWith("Membro desde")));
  // O documento do imóvel é do proprietário; os documentos aprovados, do morador.
  assert.ok(!selosDoModo("morador", tudo).includes(SELO_DOCUMENTO_DO_IMOVEL));
  assert.ok(!selosDoModo("proprietario", tudo).includes(SELO_DOCUMENTOS_APROVADOS));
  for (const modo of ["morador", "proprietario", "parceiro"] as const) assert.ok(!selosDoModo(modo, tudo).some((s) => /identidade/i.test(s)), modo);
  const lib = fonte("src/lib/perfil/reputacao-do-modo.ts");
  assert.doesNotMatch(lib, /Identidade verificada/);
  // No servidor: os documentos do morador não têm revisão da Viva — a fonte não existe, o selo nunca acende.
  const srv = fonte("src/lib/data/reputacao-do-modo-actions.ts");
  assert.match(srv, /documentosAprovados: false,/);
  assert.doesNotMatch(srv, /estadoIdentidade|identidadeConfirmada/, "o espelho não lê a identidade");
});

test("E1487-T4. as fontes únicas: estadias só 'concluido' (D-1), dias de datasDaEstadia, avaliações por papel, documento vigente", () => {
  // Asserção alterada (D-1, definições fechadas do coordenador; ordem do Gerente das 18:08 de 15/12): a estadia concluída é o
  // contrato no estado 'concluido', e SÓ esse — antes eram os três estados da função 0149 (os "encerrados" contavam).
  assert.equal(STATUS_DA_ESTADIA_CONCLUIDA, "concluido");
  const srv = fonte("src/lib/data/reputacao-do-modo-actions.ts");
  assert.match(srv, /\.eq\("status", STATUS_DA_ESTADIA_CONCLUIDA\)/, "a leitura filtra só 'concluido'");
  assert.doesNotMatch(srv, /encerrado_(sem_renovacao|em_acerto)|\.in\("status"/, "nenhum estado encerrado entra na leitura");
  // As estadias do dono já não vêm da função 0149 (três estados): saem da MESMA leitura dos dias, por isso o detalhe bate.
  assert.doesNotMatch(srv, /dono\.estadiasConcluidas/);
  assert.match(srv, /estadias: estadiasDono\?\.estadias \?\? null/);
  assert.match(srv, /dias: estadiasDono\?\.dias \?\? null/);
  assert.match(srv, /imoveisAtivos: dono\.imoveisAtivos/, "os imóveis do dono vêm da fonte da página pública");
  assert.match(srv, /datasDaEstadia\(c\.contrato_blocos\)/, "os dias saem da fonte única das datas");
  assert.match(srv, /diasInclusivos\(d\.entrada, d\.fim\)/);
  assert.match(srv, /getReputacao\(uid, "morador"\)/);
  assert.match(srv, /getReputacao\(uid, "proprietario"\)/);
  assert.match(srv, /statusPorImovel\(/, "o documento do imóvel: o estado vigente por imóvel");
  assert.match(srv, /smsDisponivel\(\)/);
  assert.match(srv, /configLinkedin\(\) !== null/);
  // getReputacao com o papel: como morador, as dos proprietários; como dono, as dos moradores.
  const aval = fonte("src/lib/data/avaliacoes-actions.ts");
  assert.match(aval, /eq\("papel_autor", papel === "morador" \? "proprietario" : "inquilino"\)/);
});

test("E1487-T5. a etiqueta e o espelho leem o MESMO modo do menu; o espelho mostra as linhas do modo", () => {
  const c = fonte("src/components/account/reputacao-do-modo.tsx");
  assert.match(c, /useBarraDoPapel\("tenant", false\)\.papel \?\? "morador"/, "o papel da barra, o mesmo de modoDaBarra no menu");
  assert.match(c, /reputacaoDoModo\(modo, fatos\)/);
  assert.match(c, /\{ETIQUETA_DO_MODO\[modo\]\}/);
  assert.match(c, /aria-expanded=\{aberto\}/, "os meses abrem os dias ao toque");
  assert.match(fonte("src/components/menu-unico/menu-unico-da-casca.tsx"), /const modoDaBarra: ModoDoMenu = barra\.papel \?\? "morador";/);
  const como = fonte("src/components/account/como-os-outros-te-veem.tsx");
  assert.ok(como.indexOf("<EtiquetaDoModo />") >= 0 && como.indexOf("<EtiquetaDoModo />") < como.indexOf("<h2"), "a etiqueta junto ao título do bloco");
  assert.doesNotMatch(como, /onClick|trocar/, "a etiqueta só informa (a troca é no menu)");
  const seu = fonte("src/components/account/seu-perfil-publico.tsx");
  assert.match(seu, /<LinhasDaReputacao \/>/);
  assert.doesNotMatch(seu, /p\.selos|p\.avaliacoes|Nenhum ainda|Ainda sem avaliações/, "o espelho não mostra a reputação fora do modo");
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
  assert.match(comp, /\{o\.ponto && <span aria-hidden className=\{EST_SELETOR\.ponto\} data-testid=\{`mu-seletor-ponto-\$\{o\.papel\}`\} \/>\}/);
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
  const frases = [/estadias? concluídas?/, /mes(es)? morados? pela Viva/, /mes(es)? alugados? pela Viva/, /dias em \$\{e\}/, /Perfil · (Morador|Proprietário|Avaliador)/, /aguardando no modo/, /novas? no modo Morador/, /Membro desde/, /Documento do imóvel conferido pela Viva/, /Documentos aprovados/];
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

test("E1487-T9. D-1, arranque a frio: o cartão do dono e a página pública nunca mostram '0 estadias concluídas'", () => {
  for (const [rel, expr] of [
    ["src/components/property/owner-card.tsx", /if \(proprietario\.estadiasConcluidas > 0\) fatos\.push\(\{ icone: UserRound, texto: textoEstadiasConcluidas\(proprietario\.estadiasConcluidas\) \}\)/],
    ["src/app/(public)/proprietario/[id]/page.tsx", /p\.estadiasConcluidas > 0 && \{ icone: UserRound, texto: textoEstadiasConcluidas\(p\.estadiasConcluidas\) \}/],
  ] as const) {
    const f = fonte(rel);
    assert.match(f, expr, `${rel}: as estadias só a partir de 1`);
  }
});
