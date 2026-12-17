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
  // ASSERÇÃO ALTERADA (E1487, emenda variante A, Daniel 15/12): o ramo do morador entra a esmaecer na troca de modo (a
  // transição do mockup A). Antes: '<div data-testid="inicio-so-morador">'.
  const ramo = v.slice(v.indexOf('<div key="tenant" className="vn-troca-de-modo-esmaece" data-testid="inicio-so-morador">'), v.indexOf("return (\n    <>\n      <PageTitle"));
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

test("I6: o interruptor Morador | Proprietário do Início fica ESTACIONADO (E1487 variante A): existe, nada o desenha", async () => {
  // ASSERÇÃO ALTERADA (E1487, emenda variante A, decisão do Daniel de 15/12): a troca de modo passou ao seletor do topo do
  // menu único; o interruptor do Início não é apagado, mas sai do topo do Início. Antes: o topo desenhava
  // {!demo && <InterruptorModo modo={…} />}.
  const { MODOS_DO_INICIO } = await regras();
  assert.deepEqual(MODOS_DO_INICIO.map((m) => m.rotulo), ["Morador", "Proprietário"]);
  const v = fonte(VG);
  const topo = v.slice(v.indexOf("export function InicioTopo"), v.indexOf("export function MarcadorSecaoInicio"));
  assert.ok(topo.length > 0);
  assert.doesNotMatch(topo, /InterruptorModo|inicio-modo/, "o topo do Início não desenha o interruptor");
  const i = fonte("src/components/painel/interruptor-modo.tsx");
  assert.match(i, /await salvarModo\(alvo\)/, "o ficheiro estacionado continua inteiro");
  assert.match(i, /aria-pressed=\{ativo\}/);
});

test("I7: o cabeçalho com logótipo, sino com contador e foto volta a todas as telas com sessão, também no celular", async () => {
  await regras();
  // Asserção alterada (E1427, menu único, Daniel 11/12): o cabeçalho das telas com sessão é a faixa do menu único — o
  // mesmo pedido do E1467 (sino com contador e foto em todas as telas, também no celular), sem o topo-celular de antes.
  // Antes: o topo do painel com <Sino px="…-celular"> e <MenuConta> (o avatar abria o menu da Conta).
  const casca = fonte("src/components/layout/dashboard-shell.tsx");
  assert.doesNotMatch(casca, /max-md:hidden/, "o cabeçalho do painel já não some abaixo de 768 px");
  assert.match(casca, /\{menuUnico \?\? <AppHeader /, "fora do /admin, a faixa do menu único");
  const daCasca = fonte("src/components/menu-unico/menu-unico-da-casca.tsx");
  assert.match(daCasca, /sino=\{<SinoAvisos px="faixa" naFaixa \/>\}/, "o sino na faixa");
  const pecas = fonte("src/components/menu-unico/pecas.tsx");
  const faixa = pecas.split("\n").find((l) => l.includes('data-testid="mu-faixa"')) ?? "";
  assert.match(faixa, /<header className=\{cn\("sticky top-0/, "a faixa é o cabeçalho preso em cima");
  assert.doesNotMatch(faixa, /(^|[\s"])(hidden|max-md:hidden|max-lg:hidden|md:hidden)(?=[\s"])/, "a faixa aparece em todas as larguras");
  assert.match(pecas, /data-testid="mu-foto"/, "a foto na faixa");
  const sino = fonte("src/components/painel/sino-avisos.tsx");
  assert.match(sino, /data-testid=\{`sino-\$\{px\}-contagem`\}/, "o sino tem o contador");
});
