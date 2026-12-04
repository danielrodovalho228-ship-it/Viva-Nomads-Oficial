/*
  E1311 — a tela de entrada nova (ORDEM-DUET-1770; condições do coordenador em resposta-coordenador-03-12-e1311-login.md):
    C1 as caixas do código são UM campo real por baixo: um só <input>, com autocomplete="one-time-code", teclado
       numérico e um nome só para o leitor de ecrã; as caixas são desenho (aria-hidden) e a contagem vem de TAMANHO_CODIGO;
    C2 colar "123 456" ou "123-456" preenche todas as caixas; apagar anda para trás;
    C3 a nota "código de N dígitos" e o nome do campo leem a constante; nenhum 6 desenhado;
    F1 as quatro combinações de flags (só Google, só Apple, as duas, nenhuma): o divisor "ou" só com algum botão, e o
       aviso do e-mail do Google só com o botão do Google;
    L1 os botões sociais com os símbolos oficiais: o "G" de quatro cores do Google e a maçã da Apple no botão preto.
  Roda: node --test src/lib/auth/e1311-entrada.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TAMANHO_CODIGO, normalizarCodigo } from "../seguranca/codigo-acesso.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { ATRIBUTOS_CAMPO_CODIGO, caixaAtiva, caixasDoCodigo } from "./caixas-codigo.ts";
import { blocoSocial, provedoresSociais } from "./provedores-sociais.ts";
import * as PROVEDORES from "./provedores-sociais.ts";
import * as FOTO from "./porta-visual.ts";

const ler = (rel: string) => readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8");

test("C1 — as caixas: tantas quantas TAMANHO_CODIGO, preenchidas pelos dígitos, vazias depois", () => {
  assert.equal(caixasDoCodigo("").length, TAMANHO_CODIGO);
  assert.deepEqual(caixasDoCodigo(""), Array(TAMANHO_CODIGO).fill(""));
  const dois = caixasDoCodigo("12");
  assert.deepEqual(dois.slice(0, 2), ["1", "2"]);
  assert.ok(dois.slice(2).every((c) => c === ""));
  assert.equal(caixaAtiva(""), 0);
  assert.equal(caixaAtiva("12"), 2);
  assert.equal(caixaAtiva("1".repeat(TAMANHO_CODIGO)), TAMANHO_CODIGO - 1, "cheio: a última caixa fica ativa");
});

test("C1 — o campo real: um nome, preenchimento automático do código e teclado numérico", () => {
  assert.equal(ATRIBUTOS_CAMPO_CODIGO.autoComplete, "one-time-code");
  assert.equal(ATRIBUTOS_CAMPO_CODIGO.inputMode, "numeric");
  assert.equal(ATRIBUTOS_CAMPO_CODIGO.name, "codigo");
  assert.equal(ATRIBUTOS_CAMPO_CODIGO["data-testid"], "campo-codigo", "as travas de ponta a ponta continuam a achar o campo");
});

test("C1 — o componente: UM <input> com os atributos; as caixas são desenho escondido do leitor de ecrã", () => {
  const c = ler("src/components/auth/campo-codigo.tsx");
  assert.equal((c.match(/<input\b/g) ?? []).length, 1, "um campo só");
  assert.match(c, /<input\s+\{\.\.\.ATRIBUTOS_CAMPO_CODIGO\}\s+aria-label=\{nome\}/, "um nome só, o que a tela passa");
  assert.match(c, /aria-hidden="true"[^>]*data-testid="caixas-codigo"/);
  assert.match(c, /caixasDoCodigo\(codigo\)\.map\(/);
  assert.match(c, /onChange=\{\(e\) => onCodigo\(normalizarCodigo\(e\.target\.value\)\)\}/);
  assert.ok(!/maxLength/.test(c), "sem comprimento desenhado: a normalização corta pela constante (colar \"123-456\" cabe)");
  assert.ok(!/\b6\b/.test(c), "nenhum 6 desenhado");
  const tela = ler("src/components/auth/login-por-codigo.tsx");
  assert.match(tela, /<CampoCodigo codigo=\{codigo\} onCodigo=\{setCodigo\} aria-label=\{`Código de \$\{TAMANHO_CODIGO\} dígitos`\} \/>/);
  assert.equal((tela.match(/data-testid="campo-codigo"/g) ?? []).length, 0, "o campo antigo saiu");
});

test("C2 — colar com espaço ou hífen preenche tudo; apagar anda para trás", () => {
  for (const colado of ["123 456", "123-456", " 1 2 3 4 5 6 ", "123456789"]) {
    const v = normalizarCodigo(colado);
    assert.equal(v.length, TAMANHO_CODIGO, colado);
    assert.ok(caixasDoCodigo(v).every((c) => /^\d$/.test(c)), colado);
  }
  // apagar: o campo real perde o último dígito; a última caixa preenchida esvazia e a ativa recua
  const cheio = normalizarCodigo("123456");
  const apagado = normalizarCodigo(cheio.slice(0, -1));
  assert.equal(caixasDoCodigo(apagado)[TAMANHO_CODIGO - 1], "");
  assert.equal(caixaAtiva(apagado), TAMANHO_CODIGO - 1);
  assert.equal(caixaAtiva(normalizarCodigo(apagado.slice(0, -1))), TAMANHO_CODIGO - 2);
});

test("C3 — as notas e o nome leem a constante", () => {
  const tela = ler("src/components/auth/login-por-codigo.tsx");
  assert.ok(!/\b6 dígitos/.test(tela), "nenhum \"6 dígitos\" escrito à mão");
  assert.match(tela, /código de \$\{TAMANHO_CODIGO\} dígitos/);
  const caixas = fonteSemComentarios(ler("src/lib/auth/caixas-codigo.ts"));
  assert.ok(!/\b6\b/.test(caixas), "nenhum 6 desenhado nas caixas: só TAMANHO_CODIGO");
});

test("F1 — as quatro combinações de flags: sem \"ou\" órfão", () => {
  const casos = [
    { google: false, apple: false, divisor: false, botoes: [], aviso: false },
    { google: true, apple: false, divisor: true, botoes: ["google"], aviso: true },
    { google: false, apple: true, divisor: true, botoes: ["apple"], aviso: false },
    { google: true, apple: true, divisor: true, botoes: ["google", "apple"], aviso: true },
  ];
  for (const c of casos) {
    const b = blocoSocial(provedoresSociais({ google: c.google, apple: c.apple, noApp: false }));
    assert.deepEqual(b, { divisor: c.divisor, botoes: c.botoes, avisoGoogle: c.aviso }, JSON.stringify(c));
  }
  // no aplicativo e antes de se saber: nada, com as duas ligadas
  for (const noApp of [true, null]) {
    assert.deepEqual(blocoSocial(provedoresSociais({ google: true, apple: true, noApp })), { divisor: false, botoes: [], avisoGoogle: false });
  }
});

test("F1 — o componente desenha só o que o bloco manda; a página passa a lista", () => {
  const c = ler("src/components/auth/bloco-social.tsx");
  assert.match(c, /const bloco = blocoSocial\(sociais\);/);
  assert.match(c, /if \(!bloco\.divisor\) return null;/, "sem botões, nada: nem o \"ou\", nem buraco");
  assert.match(c, /bloco\.botoes\.map\(/);
  assert.match(c, /\{bloco\.avisoGoogle && \(/);
  const pagina = ler("src/app/auth/page.tsx");
  assert.match(pagina, /<BlocoSocial\s+sociais=\{sociais\}/);
  assert.ok(!/<span className="h-px flex-1 bg-sage-200" \/> ou/.test(pagina), "o divisor mora só no bloco");
});

test("L1 — os símbolos oficiais: o \"G\" de quatro cores no botão do Google, a maçã no botão preto da Apple", () => {
  const g = ler("src/components/auth/logo-google.tsx");
  for (const cor of ["#4285F4", "#34A853", "#FBBC05", "#EA4335"]) assert.ok(g.includes(cor), `a cor oficial ${cor}`);
  assert.match(g, /aria-hidden="true"/);
  const c = ler("src/components/auth/bloco-social.tsx");
  assert.match(c, /<LogoGoogle \/>/);
  assert.ok(!/Globe/.test(c) && !/Globe/.test(ler("src/app/auth/page.tsx")), "o globo genérico saiu do botão do Google");
  assert.match(c, /<BotaoApple /);
  assert.match(ler("src/components/auth/botao-apple.tsx"), /variant="night"/);
});

/*
  A4/P1 (ORDEM-DUET-1786, a parte de login): quem chega à entrada pelos botões "Pedir credenciamento" ou "Pedir ajuda
  para publicar" (a rota protegida manda para /auth?redirect=…) lê o que vem a seguir. Textos: PROPOSTA DE TEXTO ao
  coordenador. O ?motivo= explícito continua a mandar.
*/
test("A4/P1 — a entrada diz o que vem a seguir pelo destino do botão", async () => {
  const { motivoDaEntradaComDestino, MOTIVOS_PELO_DESTINO } = await import("./entrada.ts");
  const { DESTINO_PEDIR_AJUDA } = await import("../anuncio/pedir-ajuda.ts");
  assert.equal(motivoDaEntradaComDestino(null, "/dashboard/parceiro/avaliacao"), MOTIVOS_PELO_DESTINO.credenciamento);
  assert.equal(motivoDaEntradaComDestino(null, DESTINO_PEDIR_AJUDA), MOTIVOS_PELO_DESTINO.ajudaParaPublicar);
  assert.equal(motivoDaEntradaComDestino(null, "/dashboard/imoveis/novo?etapa=tipo"), null, "sem ajuda=1, o anúncio de sempre");
  assert.equal(motivoDaEntradaComDestino(null, "/dashboard"), null);
  assert.equal(motivoDaEntradaComDestino(null, null), null);
  assert.equal(motivoDaEntradaComDestino(null, "https://mau.invalid/dashboard/parceiro/avaliacao"), null, "só caminho interno");
  assert.equal(motivoDaEntradaComDestino("pedido", "/dashboard/parceiro/avaliacao"), "Para enviar seu pedido, entre com seu e-mail.", "o ?motivo= explícito manda");
  for (const t of Object.values(MOTIVOS_PELO_DESTINO)) assert.match(t, /entre na sua conta\. Depois, você vai direto ao /);
  const pagina = ler("src/app/auth/page.tsx");
  assert.match(pagina, /setMotivo\(motivoDaEntradaComDestino\(params\.get\("motivo"\), params\.get\("redirect"\)\)\);/);
});

/*
  D — o desenho (ORDEM-DUET-1787, matriz V1 da Pista 3, ORDEM-DUET-1775/1776/1777):
    D1 a ordem no passo do e-mail: título → Google → Apple → "ou" → e-mail → Continuar → nota "Sem senha" → Termos;
    D2 os rótulos oficiais: "Continuar com o Google" (o G de quatro cores) e "Continuar com a Apple" (o botão preto);
    D3 a foto: a sala do acervo, sem pessoas (nunca a da pessoa junto à janela); no telemóvel, o passo do e-mail mostra-a
       num cartão arredondado, e o passo do código não;
    D4 os textos do E1309 ficam: os títulos e a frase literal dos Termos.
*/
test("D1 — a ordem do passo do e-mail", () => {
  const t = fonteSemComentarios(ler("src/components/auth/login-por-codigo.tsx"));
  const passo = t.slice(t.indexOf("{!enviado ? ("), t.indexOf(") : (\n        <form onSubmit={conferir}"));
  const pos = (s: string) => {
    const i = passo.indexOf(s);
    assert.ok(i >= 0, `falta ${s}`);
    return i;
  };
  const ordem = ["{sociais}", 'type="email"', 'data-testid="entrada-continuar"', "`Sem senha: enviamos um código de ${TAMANHO_CODIGO} dígitos", "Ao continuar, você aceita os"];
  for (let i = 1; i < ordem.length; i++) assert.ok(pos(ordem[i - 1]) < pos(ordem[i]), `${ordem[i - 1]} antes de ${ordem[i]}`);
  // o título vem antes do passo
  assert.ok(t.indexOf('"Entre ou crie sua conta"') < t.indexOf("{!enviado ? ("));
  // e no bloco: Google → Apple → "ou" (o divisor depois dos botões)
  assert.deepEqual(provedoresSociais({ google: true, apple: true, noApp: false }), ["google", "apple"]);
  const b = ler("src/components/auth/bloco-social.tsx");
  assert.ok(b.indexOf("bloco.botoes.map(") < b.indexOf('data-testid="divisor-ou"'), "o \"ou\" separa os botões do e-mail");
  const pagina = ler("src/app/auth/page.tsx");
  assert.match(pagina, /sociais=\{\s*<BlocoSocial/);
});

test("D2 — os rótulos oficiais das marcas", () => {
  const b = ler("src/components/auth/bloco-social.tsx");
  assert.match(b, /<LogoGoogle \/> \{ROTULO_GOOGLE\}/);
  const { ROTULO_GOOGLE, ROTULO_APPLE } = PROVEDORES;
  assert.equal(ROTULO_GOOGLE, "Continuar com o Google");
  assert.equal(ROTULO_APPLE, "Continuar com a Apple");
});

test("D3 — a foto: a sala do acervo, sem pessoas; no telemóvel só no passo do e-mail", () => {
  const pagina = ler("src/app/auth/page.tsx");
  assert.ok(!/auth-lateral/.test(pagina), "a foto da pessoa junto à janela saiu");
  assert.match(pagina, /FOTO_DA_PORTA\.src/);
  assert.equal(FOTO.FOTO_DA_PORTA.src, "/media/banner-simulador.webp");
  assert.ok(!/pessoa|mulher|homem/i.test(FOTO.FOTO_DA_PORTA.alt), "o texto alternativo descreve a sala, sem pessoas");
  const t = fonteSemComentarios(ler("src/components/auth/login-por-codigo.tsx"));
  // ORDEM-DUET-1833 (asserção alterada, declarada): a classe da foto sai de classeFotoCelular (conta os botões sociais
  // desenhados); o lg:hidden (só no telemóvel) confere-se na regra, para cada combinação.
  assert.match(t, /\{foto && !enviado && \(\s*<div className=\{classeFotoCelular\(sociaisDesenhados\)\} data-testid="porta-foto-celular">/);
  for (const s of [[], ["google"], ["apple"], ["google", "apple"]] as ("google" | "apple")[][]) assert.ok(FOTO.classeFotoCelular(s).split(" ").includes("lg:hidden"), `lg:hidden (${s})`);
  assert.match(pagina, /foto=\{\s*<BrandImage/);
});

test("D4 — os textos do E1309 ficam (títulos e a frase literal dos Termos)", () => {
  const t = fonteSemComentarios(ler("src/components/auth/login-por-codigo.tsx"));
  assert.match(t, /\{enviado \? "Digite o código" : "Entre ou crie sua conta"\}/);
  assert.match(t, /Ao continuar, você aceita os\{" "\}\s*<a href="\/termos"[^>]*>\s*Termos de Uso\s*<\/a>\{" "\}\s*e a\{" "\}\s*<a href="\/privacidade"[^>]*>\s*Política de Privacidade\s*<\/a>\s*\./);
});

test("A4/P1 — os textos na redação ajustada do coordenador (ORDEM-DUET-1791), à letra", async () => {
  const { MOTIVOS_PELO_DESTINO } = await import("./entrada.ts");
  assert.equal(MOTIVOS_PELO_DESTINO.credenciamento, "Para pedir o credenciamento de avaliador, entre na sua conta. Depois, você vai direto ao pedido de credenciamento.");
  assert.equal(MOTIVOS_PELO_DESTINO.ajudaParaPublicar, "Para pedir ajuda para publicar, entre na sua conta. Depois, você vai direto ao formulário “Publicamos para você”.");
});

/* ORDEM-DUET-1796 — o lote da V1 da Pista 3 (13h23 UTC): D2, D3, M2, M6 e as pílulas. */

test("V1-D2 — as caixas têm três estados distintos (vazia / ativa / cheia); sem foco, só a cheia se distingue", async () => {
  const m = (await import("./caixas-codigo.ts")) as unknown as Record<string, unknown>;
  const estado = m.estadoDaCaixa as ((codigo: string, i: number) => string) | undefined;
  const classe = m.CLASSE_DA_CAIXA as Record<string, string> | undefined;
  assert.equal(typeof estado, "function", "falta estadoDaCaixa");
  assert.deepEqual(Array.from({ length: TAMANHO_CODIGO }, (_, i) => estado!("12", i)), ["cheia", "cheia", "ativa", ...Array(TAMANHO_CODIGO - 3).fill("vazia")]);
  assert.equal(estado!("1".repeat(TAMANHO_CODIGO), TAMANHO_CODIGO - 1), "cheia", "o código cheio: a última caixa é cheia");
  assert.ok(classe, "falta CLASSE_DA_CAIXA");
  const [v, a, c] = [classe!.vazia, classe!.ativa, classe!.cheia];
  assert.equal(new Set([v, a, c]).size, 3);
  // Sem foco, a cheia já se distingue da vazia: borda e fundo diferentes, não só a cor do foco.
  const semFoco = (s: string) => s.split(/\s+/).filter((k) => !k.includes("focus")).sort().join(" ");
  assert.notEqual(semFoco(c), semFoco(v));
  assert.match(c, /\bbg-sage-100\b/);
  assert.match(a, /group-focus-within:ring-2/);
  const comp = fonteSemComentarios(readFileSync(new URL("../../components/auth/campo-codigo.tsx", import.meta.url), "utf8"));
  assert.match(comp, /CLASSE_DA_CAIXA\[estadoDaCaixa\(codigo, i\)\]/);
  assert.match(comp, /data-estado=\{estadoDaCaixa\(codigo, i\)\}/);
});

test("V1-D3 — sem o contorno quadrado à volta das seis caixas: o foco aparece na caixa ativa", () => {
  const comp = fonteSemComentarios(readFileSync(new URL("../../components/auth/campo-codigo.tsx", import.meta.url), "utf8"));
  const input = comp.slice(comp.indexOf("<input"), comp.indexOf("/>", comp.indexOf("<input")));
  assert.match(input, /className="[^"]*\bfoco-na-barra\b/);
  const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
  assert.match(css, /input\.foco-na-barra:focus-visible \{\s*outline: none;/);
});

test("V1-M2 — no computador, formulário sobre branco liso: sem cartão nem borda (o telemóvel fica como está)", () => {
  const f = FOTO as unknown as Record<string, string>;
  assert.match(f.CARTAO_FORMULARIO_PORTA, /\blg:border-0\b/);
  assert.match(f.CARTAO_FORMULARIO_PORTA, /\blg:rounded-none\b/);
  assert.match(f.CARTAO_FORMULARIO_PORTA, /\blg:p-0\b/);
  assert.equal(f.FUNDO_FORMULARIO_PORTA_COMPUTADOR, "lg:bg-white");
  const pag = fonteSemComentarios(readFileSync(new URL("../../app/auth/page.tsx", import.meta.url), "utf8"));
  assert.match(pag, /\$\{FUNDO_FORMULARIO_PORTA\} \$\{FUNDO_FORMULARIO_PORTA_COMPUTADOR\}/);
});

test("V1-M6 — o rótulo visível \"E-mail\" sobre o campo, ligado a ele", () => {
  const comp = fonteSemComentarios(readFileSync(new URL("../../components/auth/login-por-codigo.tsx", import.meta.url), "utf8"));
  const form = comp.slice(comp.indexOf("<form onSubmit={pedirCodigo}"), comp.indexOf('data-testid="entrada-continuar"'));
  assert.match(form, /<label htmlFor="entrada-email" className="[^"]*" data-testid="rotulo-email">\s*E-mail\s*<\/label>/);
  assert.match(form, /id="entrada-email"/);
  assert.ok(form.indexOf('htmlFor="entrada-email"') < form.indexOf('id="entrada-email"'), "o rótulo vem antes do campo");
});

test("V1-pílula — os botões sociais são pílulas (rounded-full), como nos mockups", () => {
  for (const arq of ["bloco-social.tsx", "botao-apple.tsx"]) {
    const s = fonteSemComentarios(readFileSync(new URL(`../../components/auth/${arq}`, import.meta.url), "utf8"));
    assert.match(s, /<Button [^>]*className="w-full rounded-full"/, arq);
  }
});

/* ORDEM-DUET-1807 — delta final: o Continuar do passo do e-mail em pílula, com o mesmo raio dos botões sociais por cima. */
test("V1-pílula (ORDEM-1807) — o Continuar do passo do e-mail é pílula, como os botões sociais", () => {
  const s = fonteSemComentarios(readFileSync(new URL("../../components/auth/login-por-codigo.tsx", import.meta.url), "utf8"));
  const botao = s.slice(s.lastIndexOf("<Button", s.indexOf('data-testid="entrada-continuar"')), s.indexOf(">", s.indexOf('data-testid="entrada-continuar"')));
  assert.match(botao, /className=\{`w-full rounded-full \$\{PRIMARIO_PORTA\}`\}/);
});
