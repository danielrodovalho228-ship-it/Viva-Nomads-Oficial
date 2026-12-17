/*
  H17 (auditoria Hallmark das páginas públicas, 05/12; decisão do Gerente, a seguir à comparação com o mockup
  publico-proprietarios aprovado pelo Daniel a 24/10): em /para-proprietarios, logo a seguir ao topo, havia 4 caixas
  seguidas com o mesmo degrau (pedidos, "Publicamos para você", simulador, "Quanto você paga"). A correção segue o
  mockup, que alterna três tratamentos diferentes:
  1. uma fileira de 4 cartões de valor: pedidos, contrato e recebe direto, com os textos do mockup, e "Endereço
     protegido", com a frase aprovada pelo coordenador ("O endereço exato só aparece depois que a candidatura é aceita."). O cartão da identidade do mockup NÃO entra: o coordenador manteve o corte
     de 04/12 (nenhuma promessa de verificação de identidade nesta página);
  2. "Publicamos para você" numa faixa cinzenta SEM borda, com uma foto de imóvel mobiliado da biblioteca à direita
     (nada de fotógrafo: o E718 tirou a promessa de fotos profissionais);
  3. o simulador na faixa verde (igual).
  "Quanto você paga" sai da sequência: vai para depois do simulador, em largura total e sem moldura de caixa, com o
  conteúdo igual (nenhuma palavra muda; a comparação com concorrentes segue por outra via).
  Roda: node --test src/lib/estilo/h17-proprietarios-sem-caixas-iguais.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const pagina = fonteSemComentarios(readFileSync(new URL("../../app/(public)/para-proprietarios/page.tsx", import.meta.url), "utf8"));
const comparativo = fonteSemComentarios(readFileSync(new URL("../../components/precos/comparativo-precos.tsx", import.meta.url), "utf8"));
const blocos = pagina.slice(pagina.indexOf('data-testid="proprietarios-blocos-mockup"'), pagina.indexOf('data-testid="proprietarios-quanto-paga"'));
const componenteCartoes = fonteSemComentarios(readFileSync(new URL("../../components/institucional/cartoes-valor-proprietarios.tsx", import.meta.url), "utf8"));
const cartoes = componenteCartoes.slice(componenteCartoes.indexOf("export const CARTOES_VALOR"), componenteCartoes.indexOf("];", componenteCartoes.indexOf("export const CARTOES_VALOR")));
const elemento = (testid: string) => {
  const i = pagina.indexOf(`data-testid="${testid}"`);
  assert.ok(i > 0, `falta ${testid}`);
  return pagina.slice(pagina.lastIndexOf("<", i), pagina.indexOf(">", i) + 1);
};

test("a fileira de 4 cartões de valor, na ordem: os 3 do mockup e o Endereço protegido (sem o cartão da identidade)", () => {
  // A fileira vive no componente CartoesValorProprietarios (o que ele MOSTRA é provado em
  // src/components/institucional/h17-proprietarios.render.test.ts).
  assert.match(blocos, /<CartoesValorProprietarios \/>/);
  assert.match(componenteCartoes, /<ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="proprietarios-cartoes-valor">/);
  // Asserção alterada (A21, 16/12): o texto do Endereço protegido é a constante única, lida pelo nome.
  const lista = [...cartoes.matchAll(/titulo: "([^"]+)",\s*texto:\s*(?:"([^"]+)"|(TEXTO_ENDERECO_EXATO)\b)/g)].map((m) => [m[1], m[2] ?? m[3]]);
  assert.deepEqual(lista, [
    ["Pedidos de moradia da sua cidade chegam até você", "Receba solicitações compatíveis perto do seu imóvel"],
    // Asserção alterada (regra decidida pelo Gerente, 13/12/2026: o aluguel não é serviço e não tem nota fiscal; o documento
    // de cada pagamento ao proprietário é o recibo de aluguel). O cartão nomeia o recibo de aluguel; guarda: anunciar-aluguel-guardas.
    ["Contrato digital e recibo de aluguel", "Assine tudo digitalmente; cada pagamento confirmado gera o recibo de aluguel"],
    ["Você recebe direto, sem a Viva segurar o pagamento", "Transferência direto para sua conta, de forma segura"],
    // A frase decidida pelo coordenador (05/12, lida no código): pedir visita não exige candidatura; o endereço exato
    // aparece com a candidatura aceita ou com uma visita presencial confirmada.
    // Asserção alterada (A21, 16/12): a frase fechada pelo coordenador, lida da constante única.
    ["Endereço protegido", "TEXTO_ENDERECO_EXATO"],
  ]);
  assert.equal((cartoes.match(/titulo: "/g) ?? []).length, 4, "quatro cartões, todos com texto");
  // O corte do coordenador (04/12) mantém-se: nada de identidade nem de "em breve" na fileira.
  assert.doesNotMatch(cartoes, /identidade|em breve|Perfil validado/i);
  // A porta do E718 segue no cartão dos pedidos (ligação de texto, sem botão cheio).
  assert.match(componenteCartoes, /href="\/dashboard\/pedidos-cidade"[\s\S]*?data-testid="proprietarios-ver-pedidos"/);
});

test('"Publicamos para você" é uma faixa cinzenta sem borda, com uma foto de imóvel mobiliado (sem fotógrafo)', () => {
  const faixa = elemento("proprietarios-publicamos");
  assert.match(faixa, /bg-surface-2/);
  assert.doesNotMatch(faixa, /\bborder\b|border-line/);
  const i = pagina.indexOf('data-testid="proprietarios-publicamos"');
  const bloco = pagina.slice(i, pagina.indexOf('data-testid="proprietarios-simulador"'));
  // A foto só se desenha no computador (no celular não há <img> — provado no teste de renderização e na t2279).
  assert.match(bloco, /<FotoSoNoComputador\s+src="\/images\/imoveis\/placeholder-imovel-sala\.webp"/);
  assert.doesNotMatch(bloco, /fot[oó]graf|c[aâ]mera|profission/i);
});

test("os três blocos seguidos têm tratamentos diferentes (cartões com borda · faixa cinzenta sem borda · faixa verde)", () => {
  assert.match(componenteCartoes, /<li\s+key=\{c\.id\}\s+className="[^"]*rounded-xl border border-line bg-white[^"]*"/);
  assert.match(elemento("proprietarios-simulador"), /bg-forest/);
  assert.doesNotMatch(blocos, /rounded-xl border border-line bg-white p-6 sm:flex-row/, "a caixa larga antiga dos pedidos voltou");
});

test('"Quanto você paga" sai da sequência: depois do simulador, em largura total, sem moldura, com o conteúdo igual', () => {
  const iSim = pagina.indexOf('data-testid="proprietarios-simulador"');
  const iPaga = pagina.indexOf('data-testid="proprietarios-quanto-paga"');
  assert.ok(iPaga > iSim, "o Quanto você paga tem de vir depois do simulador");
  const secao = pagina.slice(pagina.lastIndexOf("<section", iPaga), pagina.indexOf("</section>", iPaga));
  assert.doesNotMatch(secao, /max-w-2xl/);
  assert.match(secao, /<ComparativoPrecos variante="curto" semMoldura \/>/);
  // O componente só ganha a opção de apresentação: as palavras do curto ficam.
  assert.match(comparativo, /semMoldura \? "text-ink" : "rounded-xl border border-sage-200 bg-white p-4 text-ink"/);
  for (const t of ["Quanto você paga", "Viva Nomads (contrato de 3 meses)", "Airbnb (taxa sobre o período)", "QuintoAndar (contrato de 30 meses)", "do total pago, referência"])
    assert.ok(comparativo.includes(t), t);
});
