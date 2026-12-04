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
    { google: true, apple: true, divisor: true, botoes: ["apple", "google"], aviso: true },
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
  for (const t of Object.values(MOTIVOS_PELO_DESTINO)) assert.match(t, /entre com seu e-mail\./);
  const pagina = ler("src/app/auth/page.tsx");
  assert.match(pagina, /setMotivo\(motivoDaEntradaComDestino\(params\.get\("motivo"\), params\.get\("redirect"\)\)\);/);
});
