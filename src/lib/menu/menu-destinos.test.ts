/*
  Destinos do menu (ordem do Gerente, 12/12/2026; mockup menu-destinos-celular.html, aprovado pelo Daniel), a parte do
  Code 1: as telas 8 (Imóveis favoritos), 9 (Buscas salvas) e 14 (a entrada do Anuncie o seu imóvel). Só o que faltava:
   • D14a o menu "Anunciar meu imóvel" abre a entrada (/dashboard/anunciar), e o "Começar o cadastro" dela leva ao
     cadastro com ?novo=1;
   • D14b com ?novo=1 o cadastro NÃO mostra a Qualificação: cai no passo 1 (o primeiro da ordem); a cópia local de um
     rascunho antigo nunca se aplica sozinha (fica a oferta de continuar), e o ?novo sai da URL depois de lido;
   • D14c a regra pura: só ?novo=1, sem ?id nem ?draft, é cadastro direto; o link de continuar um rascunho;
   • D9 cada busca salva com o alerta ligado diz o que o alerta faz, com a verdade de hoje (e-mail, não o sino);
   • D8 os favoritos com casas guardadas oferecem "Voltar à busca".
  Roda: node --test src/lib/menu/menu-destinos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(p, "utf8");
const CADASTRO = ler("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx");

test("D14a: o menu abre a entrada, e a entrada começa o cadastro direto", async () => {
  const E = await import("../anuncio/entrada-anunciar.ts");
  const { ANUNCIAR } = await import("../../config/menu-por-papel.ts");
  assert.equal(E.HREF_ENTRADA_ANUNCIAR, "/dashboard/anunciar");
  assert.equal(ANUNCIAR.href, E.HREF_ENTRADA_ANUNCIAR);
  assert.equal(E.HREF_COMECAR_CADASTRO, "/dashboard/imoveis/novo?novo=1");
  assert.equal(E.hrefContinuarRascunho("ab c"), "/dashboard/imoveis/novo?draft=ab%20c");
});

test("D14b: com ?novo=1 a Qualificação não aparece e o cadastro abre no passo 1", () => {
  assert.match(CADASTRO, /const \[novoDireto\] = useState\(\(\) => cadastroDireto\(searchParams\)\);/);
  const cond = CADASTRO.slice(CADASTRO.indexOf("const mostrarQualificacao ="), CADASTRO.indexOf("// E615"));
  // As duas portas da Qualificação (anúncio novo e "Qualificação" do cartão do rascunho) ficam fechadas com ?novo=1.
  assert.equal((cond.match(/!novoDireto/g) ?? []).length, 1);
  assert.match(cond, /^const mostrarQualificacao =\s*!novoDireto &&/);
  const local = CADASTRO.slice(CADASTRO.indexOf("const aplicarLocal = () => {"), CADASTRO.indexOf("getLatestDraft()"));
  const ramo = local.slice(local.indexOf("if (novoDireto) {"), local.indexOf("if (etapaParam !== null) {"));
  assert.ok(ramo.length > 0, "o ramo do cadastro direto vem antes da retomada por ?etapa=");
  assert.match(ramo, /setStep\(ORDEM_ETAPAS\[0\]\)/);
  assert.match(ramo, /setRascunhoLocal\(d\)/, "a cópia local vira só a oferta de continuar");
  assert.doesNotMatch(ramo, /aplicarDraft\(/, "a cópia local nunca se aplica sozinha num anúncio novo");
  // O ?novo sai da URL só quando foi lido (cadastro direto), uma vez ao abrir.
  assert.match(
    CADASTRO,
    /useEffect\(\(\) => \{\s*if \(novoDireto\) window\.history\.replaceState\(window\.history\.state, "", semNovoNaUrl\(window\.location\.pathname, window\.location\.search\)\);\s*\}, \[novoDireto\]\);/,
  );
});

test("D14c: regra pura do cadastro direto e da URL sem ?novo", async () => {
  const { cadastroDireto, semNovoNaUrl } = await import("../anuncio/entrada-anunciar.ts");
  const p = (s: string) => new URLSearchParams(s);
  assert.equal(cadastroDireto(p("novo=1")), true);
  assert.equal(cadastroDireto(p("novo=1&etapa=tipo")), true);
  for (const s of ["", "novo=0", "novo=true", "novo=1&id=x", "novo=1&draft=y"]) assert.equal(cadastroDireto(p(s)), false, s);
  assert.equal(semNovoNaUrl("/dashboard/imoveis/novo", "?novo=1"), "/dashboard/imoveis/novo");
  assert.equal(semNovoNaUrl("/dashboard/imoveis/novo", "?novo=1&etapa=tipo"), "/dashboard/imoveis/novo?etapa=tipo");
  assert.equal(semNovoNaUrl("/dashboard/imoveis/novo", "?etapa=tipo"), "/dashboard/imoveis/novo?etapa=tipo");
});

test("D9: o alerta diz o que faz (e-mail), ligado e desligado", async () => {
  const { explicaAlertaBusca } = await import("../busca/buscas-salvas.ts");
  // Asserção alterada (prova das 18h ao #4691, Gerente, 14/12): antes só o ligado tinha frase ("Casas novas … chegam por e-mail.") e o desligado nenhuma (null); a prova
  // apanhou o "Alerta desligado" sem texto. Agora os dois, com o rótulo à frente, como no mockup.
  assert.equal(explicaAlertaBusca(true), "Alerta ligado: casas novas que combinam com esta busca chegam por e-mail.");
  assert.match(explicaAlertaBusca(false), /^Alerta desligado: /);
  const lista = ler("src/components/busca/lista-buscas-salvas.tsx");
  assert.match(lista, /<p data-testid="alerta-busca-explica" className="w-full text-sm text-muted">\s*\{explicaAlertaBusca\(b\.alertaAtivo\)\}\s*<\/p>/);
  assert.doesNotMatch(lista, /sino/i, "o alerta da busca não passa pelo sino hoje");
});

test("D8: com casas guardadas, os favoritos oferecem Voltar à busca (secundário; o primário continua o Comparar)", () => {
  const fav = ler("src/app/(dashboard)/dashboard/favoritos/page.tsx");
  const lista = fav.slice(fav.lastIndexOf(") : ("));
  assert.match(lista, /<ButtonLink href="\/buscar" variant="secondary" data-testid="favoritos-voltar-busca">\s*Voltar à busca\s*<\/ButtonLink>/);
  assert.equal((fav.match(/variant="(gold|primary|accent)"/g) ?? []).length, 1);
});

test("D14d: o menu único (tela 14, \"Anuncie o seu imóvel\") também abre a entrada, não o cadastro", async () => {
  // Depois da junção com a main (#4618, menu único), o item da tela 14 é o do menuUnico, não só o ANUNCIAR.
  // SM-4 (coordenador 15/12): o item solto está estacionado (ANUNCIE_ESTACIONADO) e /dashboard/anunciar leva ao cadastro.
  const E = await import("../anuncio/entrada-anunciar.ts");
  const { DESTINOS_DO_MAPA } = await import("../menu-unico/menu-unico.ts");
  assert.equal(DESTINOS_DO_MAPA.anunciar, E.HREF_ENTRADA_ANUNCIAR);
  const fonte = ler("src/lib/menu-unico/menu-unico.ts");
  assert.match(fonte, /\{ id: "anunciar", rotulo: "Anuncie o seu imóvel", icone: "anunciar", href: D\.anunciar, saida: true \}/);
});
