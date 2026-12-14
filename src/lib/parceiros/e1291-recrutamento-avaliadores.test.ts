/*
  E1291 (ESPEC-E1291 v5) — a página pública de recrutamento de avaliadores (/parceiros/avaliadores): travas na FONTE.
  O que se vê no ecrã com o banco falso está em e1291-recrutamento-avaliadores.render.test.ts; o ecrã real, na t1838.
   • R1  topo claro, sem BannerTopo (a E52 reescrita está em src/lib/vistoria/e52-hero-avaliadores.test.ts)
   • R2  "Como funciona": 4 cartões, título e descrição de hoje letra a letra, 2 colunas no celular e 4 no desktop, nunca 3
   • R3  os desenhos dos cartões (E1370: no lugar das fotos) não se repetem
   • R4  sem R$ nem número de preço na fonte; os preços vêm de tabelaPublicaDePrecos + quadrosPublicosDePreco
   • R7  os 5 requisitos de hoje, letra a letra, pela ordem
   • R11 a chave E563 (PRECOS_VISIVEL) não entra
   • Z1  a página não importa TEXTO_IDENTIDADE_VERIFICADA nem ShieldCheck
   • Z4  a página decide pela pertença ao mapa: passa exatamente grafiaConhecida; nem grafiaDaCidade, nem um mapa próprio
   • Y2  a página é dinâmica: exatamente um `export const dynamic = "force-dynamic";`, sem revalidate nem generateStaticParams
   • E686 a ordem na fonte é preços → requisitos → pagamento → faixa (o recorte da E686 não apanha os preços)
  Roda: node --test src/lib/parceiros/e1291-recrutamento-avaliadores.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const PAGINA = "src/app/(public)/parceiros/avaliadores/page.tsx";
const bruta = readFileSync(PAGINA, "utf8");
const f = fonteSemComentarios(bruta);

const REQUISITOS = [
  // Asserção alterada (varredura pública de 12/12/2026, ordem do Daniel: a verificação de identidade está em preparação e não funciona para contas reais): antes "Identidade verificada na Viva.".
  "Identidade verificada na Viva, quando a verificação estiver disponível (está em preparação).",
  "CNPJ válido (a Viva só trabalha com parceiros que têm CNPJ; CPF não é aceito).",
  "Experiência comprovada em avaliação de imóveis (portfólio, referência ou link).",
  "Aceite do código de conduta da avaliação.",
  "Uma avaliação de teste, num imóvel de teste, revisada pela Viva antes da primeira avaliação real.",
];
const COMO = [
  ["Independente", "O avaliador credenciado não trabalha para o dono nem para o morador. Confere o imóvel pelo checklist da Viva e emite o laudo."],
  ["Escolhido pelo proprietário", "A Viva sugere os avaliadores da cidade e o proprietário escolhe. Você define o seu próprio valor e prazo. Quem tem relação com o dono ou o imóvel fica de fora."],
  ["Laudo assinado por você", "Depois da visita, você emite e assina o laudo pelo modelo da Viva, que guarda o registro (número e hash). O prazo é o que você propôs."],
  ["Critérios públicos de qualidade", "Sem suspensão automática e sem descredenciamento por decisão da Viva: só critérios públicos e iguais para todos abrem uma revisão, com direito de resposta."],
];

test("R1: o topo não usa o BannerTopo (o componente só tem o degradê escuro)", () => {
  assert.doesNotMatch(f, /BannerTopo/);
  assert.doesNotMatch(f, /eyebrow=/);
});

test("R2: 'Como funciona' com os 4 cartões de hoje, letra a letra, em 2 colunas no celular e 4 no desktop (nunca 3)", () => {
  const bloco = f.slice(f.indexOf("const COMO"), f.indexOf("] as const;", f.indexOf("const COMO")));
  for (const [t, d] of COMO) {
    assert.ok(bloco.includes(`t: "${t}"`), `título ${t}`);
    assert.ok(bloco.includes(`d: "${d}"`), `descrição de ${t}`);
  }
  assert.equal((bloco.match(/\bt: "/g) ?? []).length, 4);
  const grelha = f.match(/<ol[^>]*data-testid="recrutamento-como"[^>]*>|<ol[^>]*className="([^"]*)"[^>]*data-testid="recrutamento-como"/)?.[0] ?? "";
  assert.ok(grelha, "a grelha dos cartões tem data-testid=recrutamento-como");
  assert.match(grelha, /\bgrid-cols-2\b/);
  assert.match(grelha, /\blg:grid-cols-4\b/);
  assert.doesNotMatch(grelha, /grid-cols-3/, "os cartões nunca em 3 colunas");
});

// Asserção alterada (E1370, decisão do Daniel de 09/12): os 4 cartões trocam a foto do acervo pelo desenho da Viva (a
// família da Central de Ajuda); continuam 4 e sem repetir. Desenho decorativo: o título do cartão diz o que é.
test("R3: cada cartão com o seu desenho da Viva, nenhum se repete", () => {
  const bloco = f.slice(f.indexOf("const COMO"), f.indexOf("] as const;", f.indexOf("const COMO")));
  const desenhos = [...bloco.matchAll(/ilustracao: "([^"]+)"/g)].map((m) => m[1]);
  assert.equal(desenhos.length, 4);
  assert.equal(new Set(desenhos).size, 4, "sem repetir");
  assert.doesNotMatch(bloco, /foto: |alt: /);
});

test("R4: os preços vêm só da tabela — sem R$ nem número de preço na fonte da página", () => {
  assert.doesNotMatch(f, /R\$/);
  assert.doesNotMatch(f, /\b(?:150|250|350)\b/);
  assert.match(f, /await tabelaPublicaDePrecos\(admin\)/);
  assert.match(f, /quadrosPublicosDePreco\(/);
  assert.match(f, /reaisCurtos\(l\.valor\)/);
  const vitrine = readFileSync("src/lib/vistoria/vitrine-avaliadores.ts", "utf8");
  const funcao = vitrine.slice(vitrine.indexOf("export function quadrosPublicosDePreco"));
  assert.match(funcao.slice(0, funcao.indexOf("\n}\n")), /quadroDePreco\(/, "a vigência é a do ponto partilhado (quadroDePreco → precoVigente)");
});

test("R4: tabelaPublicaDePrecos lê a tabela inteira com o select de tabelaDaCidade, por linhaDaTabela; a falha dá []", () => {
  const s = fonteSemComentarios(readFileSync("src/lib/vistoria/servidor.ts", "utf8"));
  const corpo = s.slice(s.indexOf("export async function tabelaPublicaDePrecos"));
  const fn = corpo.slice(0, corpo.indexOf("\n}\n"));
  assert.match(fn, /from\("vistoria_precos"\)\.select\(COLUNAS_PRECO\)/);
  assert.match(fn, /if \(error\) return \[\];/);
  assert.match(fn, /\.map\(linhaDaTabela\)/);
  assert.doesNotMatch(fn, /\.eq\(/);
});

test("R7: os 5 requisitos de hoje, letra a letra, pela ordem do código", () => {
  const bloco = f.slice(f.indexOf("const REQUISITOS"), f.indexOf("] as const;", f.indexOf("const REQUISITOS")));
  const achados = [...bloco.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(achados, REQUISITOS);
});

test("R11: a chave E563 não entra na página", () => {
  assert.doesNotMatch(f, /PRECOS_VISIVEL|precos-visivel/);
});

test("Z1: a página não importa a linha do escudo nem o seu ícone", () => {
  assert.doesNotMatch(f, /TEXTO_IDENTIDADE_VERIFICADA/);
  assert.doesNotMatch(f, /ShieldCheck/);
});

test("Z4: a página decide pela pertença ao mapa — passa grafiaConhecida de @/lib/cidades, sem grafiaDaCidade nem mapa próprio", () => {
  assert.match(f, /import \{[^}]*\bgrafiaConhecida\b[^}]*\} from "@\/lib\/cidades";/);
  assert.match(f, /quadrosPublicosDePreco\(await tabelaPublicaDePrecos\(admin\), new Date\(\), grafiaConhecida, avisarCidadeSemGrafia\)/);
  assert.doesNotMatch(f, /grafiaDaCidade/);
  assert.doesNotMatch(f, /uberl[aâ]ndia\s*:/i, "nenhum mapa de nomes próprio");
  assert.match(f, /console\.warn\(`\[E1291\] /, "a linha de diagnóstico no registo do servidor");
  const cid = fonteSemComentarios(readFileSync("src/lib/cidades.ts", "utf8"));
  assert.equal((cid.match(/Record<string, string>> = \{/g) ?? []).length, 1, "um só mapa de nomes (o do E782)");
  assert.match(cid, /export function grafiaConhecida\([^)]*\): string \| null \{\s*return GRAFIA_DAS_CIDADES\[chaveCidade\(/);
});

test("Y2: a página é dinâmica (sem ela, seria gerada no build com os preços desse momento)", () => {
  assert.equal((f.match(/^export const dynamic = "force-dynamic";$/gm) ?? []).length, 1);
  assert.doesNotMatch(f, /export const dynamic = "(?!force-dynamic")/);
  assert.doesNotMatch(f, /export const revalidate\b/);
  assert.doesNotMatch(f, /generateStaticParams/);
});

test("E686: a ordem na fonte é preços → requisitos → pagamento → faixa, e o recorte da E686 não apanha os preços", () => {
  const i = (s: string) => {
    const k = bruta.indexOf(s);
    assert.ok(k >= 0, s);
    return k;
  };
  const precos = i('data-testid="recrutamento-precos"');
  const req = i('data-testid="recrutamento-requisitos"');
  const pag = i('data-testid="recrutamento-pagamento"');
  const fim = i("Um só pedido");
  assert.ok(precos < req && req < pag && pag < fim);
  assert.doesNotMatch(bruta.slice(pag, fim), /recrutamento-precos|reaisCurtos/);
});
