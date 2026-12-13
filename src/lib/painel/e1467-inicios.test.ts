/*
  E1467, fatia 1 (painéis da área logada, desenho aprovado em 12/12/2026): os dois Inícios, e o defeito E1468.
  Vermelho antes (na main não há inicio-morador.ts: os testes das regras caem no import; os das telas não acham o que
  procuram); verde depois.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const regras = () => import("./inicio-morador.ts");
const RAIZ = new URL("../../../", import.meta.url);
const fonte = (p: string) => fonteSemComentarios(readFileSync(new URL(p, RAIZ), "utf8"));
const VG = "src/app/(dashboard)/dashboard/visao-geral-client.tsx";

test("I1: o cartão da decisão — a mais urgente à vista, as outras recolhidas; sem decisão, sem cartão", async () => {
  const { cartaoDaDecisao, rotuloDoResto, TITULO_CARTAO_DECISAO } = await regras();
  assert.equal(TITULO_CARTAO_DECISAO, "Pede a sua decisão");
  assert.equal(cartaoDaDecisao([]), null);
  assert.deepEqual(cartaoDaDecisao(["a"]), { primeira: "a", resto: [] });
  assert.deepEqual(cartaoDaDecisao(["a", "b", "c"]), { primeira: "a", resto: ["b", "c"] });
  assert.equal(rotuloDoResto(2), "Mais 2 a decidir");
});

test("I2: a jornada com números que dizem alguma coisa — em andamento, não lidas; leitura falhada é '—', nunca 0", async () => {
  const { jornadaDoMorador } = await regras();
  const c = (chave: string) => ({ situacao: { chave } });
  const j = jornadaDoMorador({ candidaturas: [c("enviada"), c("em_analise"), c("aceita"), c("nao_seguiu")], conversas: [{ naoLidas: 2 }, {}, { naoLidas: 1 }], favoritos: 4, buscas: 1 });
  assert.deepEqual(j.map((l) => [l.rotulo, l.valor, l.href]), [
    ["Candidaturas", "2 em andamento", "/dashboard/candidaturas"],
    ["Mensagens", "3 não lidas", "/dashboard/mensagens"],
    ["Favoritos", "4", "/dashboard/favoritos"],
    ["Buscas salvas", "1", "/dashboard/buscas"],
  ]);
  const um = jornadaDoMorador({ candidaturas: [c("aceita")], conversas: [{ naoLidas: 1 }], favoritos: 0, buscas: 0 });
  assert.equal(um[0].valor, "nenhuma em andamento");
  assert.equal(um[1].valor, "1 não lida");
  const vazio = jornadaDoMorador({ candidaturas: [], conversas: [{ naoLidas: 0 }], favoritos: 0, buscas: 0 });
  assert.equal(vazio[0].valor, "nenhuma ainda");
  assert.equal(vazio[1].valor, "todas lidas");
  assert.equal(jornadaDoMorador({ candidaturas: [], conversas: [], favoritos: 0, buscas: 0 })[1].valor, "nenhuma ainda");
  const falhou = jornadaDoMorador({ candidaturas: null, conversas: null, favoritos: null, buscas: null });
  assert.deepEqual(falhou.map((l) => l.valor), ["—", "—", "—", "—"]);
});

test("I3: E1468 — cada modo mostra só as estadias dele (no modo morador, nunca as do dono)", async () => {
  const { estadiasDoModo } = await regras();
  const lista = [
    { contratoId: "a", papel: "proprietario" as const },
    { contratoId: "b", papel: "inquilino" as const },
  ];
  assert.deepEqual(estadiasDoModo(lista, "tenant").map((e) => e.contratoId), ["b"]);
  assert.deepEqual(estadiasDoModo(lista, "owner").map((e) => e.contratoId), ["a"]);
  const v = fonte(VG);
  const morador = v.slice(v.indexOf('data-testid="inicio-so-morador"'), v.indexOf('data-testid="inicio-morador"'));
  assert.match(morador, /<CartaoEstadias estadias=\{estadiasDoModo\(estadias, "tenant"\)\} \/>/);
  assert.doesNotMatch(morador, /<CartaoEstadias estadias=\{estadias\} \/>/, "a lista inteira (com os contratos de dono) não entra no modo morador");
});

test("I4: o Início do morador abre com a decisão, depois a porta, a jornada e o perfil numa frase no fim", async () => {
  await regras();
  const v = fonte(VG);
  const ramo = v.slice(v.indexOf('<div data-testid="inicio-so-morador">'), v.indexOf("return (\n    <>\n      <PageTitle"));
  const pos = (s: string) => ramo.indexOf(s);
  assert.ok(pos("<CartaoDecisao decisoes={doMorador} />") > 0);
  assert.ok(pos("<CartaoDecisao ") < pos("<PecaNaVivaMorador />"), "decisão antes da porta");
  assert.ok(pos("<PecaNaVivaMorador />") < pos("<TenantDashboard"), "porta antes da jornada");
  assert.ok(pos("<TenantDashboard") < pos('<ConviteFotoPerfil className="mt-6" />'), "o perfil fecha a tela");
  assert.match(ramo, /jornada=\{\{ candidaturas, conversas \}\}/);
  assert.match(v, /jornadaDoMorador\(\{ \.\.\.jornada, favoritos: favoritosProntos \? favoritos\.length : null, buscas: totalBuscasSalvas \}\)/);
  const dados = fonte("src/app/(dashboard)/dashboard/inicio-dados.tsx");
  assert.match(dados, /candidaturas=\{candidaturas\}/);
  assert.match(dados, /conversas=\{conversas \? separarAdiadas\(conversas\)\.ativas : null\}/);
});

test("I5: o cartão da decisão vive SÓ no Início — nenhuma outra tela o repete", async () => {
  await regras();
  const achados: string[] = [];
  const andar = (dir: string) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) andar(p);
      else if (/\.tsx$/.test(n) && /CartaoDecisao|TITULO_CARTAO_DECISAO|inicio-cartao-decisao/.test(readFileSync(p, "utf8"))) achados.push(p.slice(p.indexOf("src/")));
    }
  };
  andar(new URL("src", RAIZ).pathname);
  assert.deepEqual(achados, [VG]);
});

test("I6: o interruptor Morador | Proprietário no topo do Início, nos dois modos (fora da demonstração)", async () => {
  const { MODOS_DO_INICIO } = await regras();
  assert.deepEqual(MODOS_DO_INICIO.map((m) => m.rotulo), ["Morador", "Proprietário"]);
  const v = fonte(VG);
  const topo = v.slice(v.indexOf("export function InicioTopo"), v.indexOf("export function MarcadorSecaoInicio"));
  assert.match(topo, /\{!demo && <InterruptorModo modo=\{mode === "owner" \? "owner" : "tenant"\} \/>\}/);
  const i = fonte("src/components/painel/interruptor-modo.tsx");
  assert.match(i, /await salvarModo\(alvo\)/, "a mesma troca da Conta: grava o modo no perfil");
  assert.match(i, /aria-pressed=\{ativo\}/);
});

test("I7: o cabeçalho com logótipo, sino com contador e foto volta a todas as telas com sessão, também no celular", async () => {
  await regras();
  const casca = fonte("src/components/layout/dashboard-shell.tsx");
  assert.doesNotMatch(casca, /max-md:hidden/, "o topo do painel já não some abaixo de 768 px");
  // ASSERÇÃO ALTERADA (E1427): o sino e a foto vêm na faixa do menu único (o "Conta ▾" do avatar saiu para o ≡).
  assert.match(casca, /<FaixaDaSessao px=\{`\$\{prefixoPapel\(papelTopo\)\}-celular`\} nome=\{nomeAvatar\} foto=\{fotoNav\}/);
  const sino = fonte("src/components/painel/sino-avisos.tsx");
  assert.match(sino, /data-testid=\{`sino-\$\{px\}-contagem`\}/, "o sino tem o contador");
});
