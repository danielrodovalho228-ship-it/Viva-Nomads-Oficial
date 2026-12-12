/*
  E1368 (decisão do Daniel, 09/12, coordenador validado; emenda do mesmo dia): o site público deixa de apontar para os
  parceiros de SERVIÇOS (limpeza, mudança, reparos). O cabeçalho (computador e celular, os dois montados de PUBLIC_NAV)
  e o rodapé de TODAS as páginas públicas já não têm link "Parceiros" nem nenhum destino de /parceiros que não seja a
  entrada do avaliador; a entrada do avaliador (/parceiros/avaliadores) FICA no cabeçalho e no rodapé.
  Os fluxos logados de parceiro e avaliador não mudam (não é este cromo).
  Roda: node --test src/lib/e1368-chrome-sem-parceiros-servico.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { FAQ, respostaPara } from "./atendimento/faq.ts";
import { DESTINOS_REMISSAO, pedacosComRemissoes } from "./ajuda/remissoes.ts";
import { SYSTEM_VIVA } from "./atendimento/viva-prompt.ts";
import {
  BUSCA_FOTOGRAFOS,
  CADASTRO_PARCEIRO,
  CONTATO_NO_ACEITE,
  EMPRESAS_E_GESTORES,
  MODOS_CONTA,
  REGRAS_ENTREGA,
  TAXA_PARCERIA_TEXTO,
  TIPOS_PARCEIRO,
} from "./atendimento/parceiros-texto.ts";
import { TEMAS_AJUDA } from "./ajuda/temas.ts";
import { TEXTO_TAXA_SERVICO_PARCEIROS } from "../config/taxa-servico-parceiros.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const constantes = ler("lib/constants.ts");
const nav = constantes.match(/export const PUBLIC_NAV = comPortasDePrecos\(\[([\s\S]*?)\] as/)![1];
const navbar = ler("components/layout/navbar.tsx");
const rodape = ler("components/layout/footer.tsx");

const AVALIADOR = "/parceiros/avaliadores";
/** No texto corrido não há aspas: qualquer /parceiros (e o seu complemento) que o leitor veja escrito. */
const caminhosNoTexto = (t: string) => [...t.matchAll(/(?<![\w/])(\/parceiros(?:\/[\w-]+)*)/g)].map((m) => m[1]);
/** Qualquer destino de /parceiros (a porta geral, a busca, fotógrafos, ativar, a página de um parceiro) menos o avaliador. */
const destinosParceiros = (s: string) => [...s.matchAll(/["'`](\/parceiros(?:\/[^"'`#?]*)?)/g)].map((m) => m[1]);

test("E1368 (a): o menu público não tem 'Parceiros' nem destino de serviços; tem a entrada do avaliador", () => {
  assert.doesNotMatch(nav, /label: "Parceiros"/);
  assert.deepEqual(destinosParceiros(nav), [AVALIADOR]);
  // O cabeçalho do computador e o do celular montam-se da mesma lista e não somam links próprios a /parceiros.
  assert.equal(navbar.match(/PUBLIC_NAV\.map/g)?.length, 2);
  assert.deepEqual(destinosParceiros(navbar), []);
});

test("E1368 (b): o rodapé não tem 'Parceiros' nem destino de serviços; tem a entrada do avaliador", () => {
  assert.doesNotMatch(rodape, />\s*Parceiros\s*</);
  assert.deepEqual(destinosParceiros(rodape), [AVALIADOR]);
});

test("E1368 (c): a entrada do avaliador no cromo leva à página do avaliador, que existe", () => {
  // Rótulo (Gerente, 09/12): "Para avaliadores" no menu, no padrão de "Para proprietários"; "Ser avaliador" no rodapé.
  assert.match(nav, /\{ href: "\/parceiros\/avaliadores", label: "Para avaliadores" \}/);
  assert.match(rodape, /<FooterLink href="\/parceiros\/avaliadores">Ser avaliador<\/FooterLink>/);
  assert.ok(ler("app/(public)/parceiros/avaliadores/page.tsx").length > 0);
});

// Extensão da ordem (Gerente, 09/12): os mesmos parceiros de serviços saem da ajuda "Fale com a Viva", de /empresas e
// do sitemap. As páginas /parceiros que ainda abrem por URL directo são da flag do E1368 (Code 2), não desta trava.
const SERVICOS = /parceiros de serviços|serviços? de parceiros|limpeza, mudança|oferecer um serviço|Conheça Parceiros/i;

test("E1368 (d): Fale com a Viva aponta só para a entrada do avaliador, sem convite a oferecer serviços", () => {
  const fale = ler("app/(public)/ajuda/fale-com-a-viva/page.tsx");
  assert.deepEqual(destinosParceiros(fale), [AVALIADOR]);
  assert.match(fale, /É avaliador de imóveis\?\{" "\}\s*<Link href="\/parceiros\/avaliadores"[^>]*data-testid="fale-avaliador"[^>]*>\s*Ser avaliador credenciado\s*<\/Link>/);
  assert.doesNotMatch(fale, SERVICOS);
});

test("E1368 (e): /empresas não fala de serviços de parceiros nem aponta para eles", () => {
  const empresas = ler("app/(public)/empresas/page.tsx");
  assert.doesNotMatch(empresas, SERVICOS);
  assert.deepEqual(destinosParceiros(empresas), []);
  // Asserção alterada (decisão do Daniel de 11/12/2026, varredura pública de 12/12): "O valor mensal da estadia" no lugar de "O pagamento da estadia" — a caução, que
  // também se paga na estadia, passou a ser paga dentro da Viva; o que vai direto ao proprietário é o valor mensal.
  assert.match(empresas, /O valor mensal da estadia vai direto ao proprietário; a\s+plataforma nunca toca nesse dinheiro\.\s*<\/p>/);
});

test("E1368 (f): o sitemap público não lista /parceiros nem /parceiros/fotografos; o avaliador fica", () => {
  const mapa = ler("app/sitemap.ts");
  const rotas = mapa.slice(mapa.indexOf("const staticRoutes = ["), mapa.indexOf("]", mapa.indexOf("const staticRoutes = [")));
  assert.deepEqual(destinosParceiros(rotas), [AVALIADOR]);
});

// Remissões do FAQ (Gerente, 09/12): as respostas "contratar fotógrafo" e "como virar parceiro" deixam de remeter a
// /parceiros/buscar, /parceiros/fotografos e /parceiros. Virar parceiro remete à entrada do avaliador; o fotógrafo
// perde a remissão a parceiros (fotografia é serviço, fora do lançamento).
test("E1368 (g): as respostas do FAQ não remetem a parceiros de serviços; virar parceiro leva ao avaliador", () => {
  const resposta = (id: string) => respostaPara(FAQ.find((p) => p.id === id)!, "visitante");
  const remissoes = (t: string) => pedacosComRemissoes(t).filter((p) => p.href).map((p) => p.href);
  const fotografo = resposta("contratar-fotografo");
  assert.deepEqual(caminhosNoTexto(fotografo), []);
  assert.deepEqual(remissoes(fotografo).filter((h) => h!.startsWith("/parceiros")), []);
  const virar = resposta("como-virar-parceiro");
  assert.deepEqual(caminhosNoTexto(virar), [AVALIADOR]);
  assert.deepEqual(remissoes(virar).filter((h) => h!.startsWith("/parceiros")), [AVALIADOR]);
  assert.doesNotMatch(`${fotografo} ${virar}`, SERVICOS);
  // Nenhuma outra resposta ou guia vira link para os serviços: das remissões a /parceiros, só a do avaliador.
  assert.deepEqual(DESTINOS_REMISSAO.filter((d) => d.startsWith("/parceiros")), [AVALIADOR]);
});

// Chat da Viva (Gerente, 09/12): é superfície pública e segue a mesma regra. O prompt deixa de explicar a parceria de
// serviços e de indicar /parceiros e /parceiros/fotografos; a entrada do avaliador fica.
test("E1368 (h): o chat da Viva não explica a parceria de serviços nem indica /parceiros além do avaliador", () => {
  assert.deepEqual([...new Set(caminhosNoTexto(SYSTEM_VIVA))], [AVALIADOR]);
  // A entrada do avaliador fica no próprio guia de parcerias do chat e na lista de páginas que ele pode indicar.
  assert.match(SYSTEM_VIVA, /como virar parceiro[^\n]*avaliador credenciado → \/parceiros\/avaliadores/);
  assert.match(SYSTEM_VIVA, /Páginas do site que você pode indicar[^\n]*\n[^\n]*\/parceiros\/avaliadores \(avaliador credenciado\)/);
  for (const bloco of [TIPOS_PARCEIRO, MODOS_CONTA, CADASTRO_PARCEIRO, EMPRESAS_E_GESTORES, BUSCA_FOTOGRAFOS]) {
    assert.ok(!SYSTEM_VIVA.includes(bloco), bloco.slice(0, 60));
  }
  assert.doesNotMatch(SYSTEM_VIVA, /fotógrafo parceiro|outros serviços|Seja parceiro|Quero ser parceiro|Categorias abertas/);
});

// Taxa dos parceiros (Gerente, 09/12): o artigo "Taxa de serviço dos parceiros" descrevia publicamente um modelo (10%
// sobre o serviço) que não existe no lançamento. Sai da Central de Ajuda e do prompt do chat, sem excepção por não ter link.
const TEMA_TAXA_PARCEIROS = /taxa de serviço dos parceiros|sobre o valor do serviço|vai direto para o parceiro|taxa de parceria/i;

test("E1368 (i): o artigo e o tema da taxa dos parceiros saem da Central de Ajuda e do chat", () => {
  assert.equal(FAQ.some((p) => p.id === "taxa-parceria"), false);
  assert.equal(TEMAS_AJUDA.some((t) => t.perguntas.includes("taxa-parceria")), false);
  for (const p of FAQ) {
    const textos = [p.pergunta, p.resposta, ...Object.values(p.porPerfil ?? {}), ...p.termos];
    for (const t of textos) assert.doesNotMatch(t ?? "", TEMA_TAXA_PARCEIROS, `${p.id}: ${t}`);
  }
  for (const bloco of [TAXA_PARCERIA_TEXTO, TEXTO_TAXA_SERVICO_PARCEIROS, CONTATO_NO_ACEITE, REGRAS_ENTREGA]) {
    assert.ok(!SYSTEM_VIVA.includes(bloco), bloco.slice(0, 60));
  }
  assert.doesNotMatch(SYSTEM_VIVA, TEMA_TAXA_PARCEIROS);
});
