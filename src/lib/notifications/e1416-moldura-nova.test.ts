/*
  E1416, fatia 2: a moldura nova dos e-mails, igual ao mockup aprovado (docs/mockups/emails-pedido-moradia.html no
  ramo claude/mockups-e1416, f9e94fc) com as respostas do Gerente de 13/12:
  - sem barra nem cartão verde; o verde-azulado (#0F766E) só no nome, no botão e nas ligações;
  - imagem de topo real (a de cada e-mail), logótipo oficial, linha social por baixo do logótipo (SÓ o Instagram);
  - resumo numa caixa quase branca, borda fina, etiquetas pequenas por cima dos valores;
  - rodapé com "Viva Nomads · Moradias mobiliadas de 30 a 180 dias", sem CNPJ, e a linha de porque recebeu.
  Vale para TODOS os e-mails da Viva (catálogo, modelos de conta do Supabase e pioneiras). O conteúdo não muda: isso é
  o retrato (e1416-retrato-conteudo.test.ts).
  Roda: node --test src/lib/notifications/e1416-moldura-nova.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { catalogoEmails } from "./catalogo-emails.ts";
import { templatesSupabase } from "./templates-supabase.ts";
import { PIONEIRAS, emailPioneira } from "./pioneiras-e287.ts";
import { blocoDados, rodapeTexto, MARCA_EMAIL } from "./modelo-email.ts";
import { REDES_OFICIAIS } from "../../config/redes.ts";

const SITE = "https://vivanomads.com.br";
const todos: { chave: string; html: string }[] = [
  ...catalogoEmails(SITE).map((e) => ({ chave: e.chave, html: e.html })),
  ...templatesSupabase().map((t) => ({ chave: `supabase:${t.arquivo}`, html: t.html })),
  ...PIONEIRAS.map((p) => ({ chave: `pioneira:${p.chave}`, html: emailPioneira(p, SITE).html })),
];

/** Os verdes da moldura antiga (caixa, borda tracejada, botão, títulos). */
const VERDES_ANTIGOS = ["#f2fbe9", "#8fd63a", "#dcefc5", "#1c6b3a", "#123b26"];

test("E1416-b1: nenhum e-mail leva a caixa, o botão ou o título verde da moldura antiga", () => {
  assert.ok(todos.length >= 200);
  for (const e of todos) {
    const h = e.html.toLowerCase();
    for (const v of VERDES_ANTIGOS) assert.ok(!h.includes(v), `${e.chave}: ainda tem o verde ${v}`);
  }
});

test("E1416-b2: a cor da marca é o verde-azulado do mockup, no botão e nas ligações", () => {
  assert.equal(MARCA_EMAIL, "#0F766E");
  const comBotao = todos.filter((e) => e.html.includes('class="vn-botao"'));
  assert.ok(comBotao.length > 100, `só ${comBotao.length} e-mails com botão`);
  for (const e of comBotao) assert.match(e.html, /<td class="vn-botao" style="border-radius:8px;background:#0F766E;">/, e.chave);
});

test("E1416-b3: logótipo oficial uma vez, no rodapé, com a linha social por baixo — o Instagram e, ao lado, o YouTube", () => {
  const insta = REDES_OFICIAIS.find((r) => r.nome === "Instagram")!;
  for (const e of todos) {
    const rod = e.html.slice(e.html.indexOf('class="vn-rod"'));
    assert.ok(e.html.indexOf('class="vn-rod"') > 0, `${e.chave}: sem rodapé`);
    assert.equal(e.html.split(`${SITE}/email-mark.png`).length - 1, 1, `${e.chave}: o logótipo tem de aparecer uma vez`);
    assert.ok(rod.includes(`${SITE}/email-mark.png`), `${e.chave}: o logótipo vai no rodapé`);
    const iLogo = rod.indexOf(`${SITE}/email-mark.png`);
    const iInsta = rod.indexOf(`<a href="${insta.url}" aria-label="Instagram da Viva Nomads"`);
    assert.ok(iInsta > iLogo, `${e.chave}: o Instagram vem por baixo do logótipo`);
    assert.ok(rod.includes(`${SITE}/email-instagram.png`), `${e.chave}: o símbolo do Instagram`);
    // ASSERÇÃO ALTERADA (E1416, decisão do Daniel de 15/12/2026: "fica YouTube e Instagram"). Antes:
    // assert.doesNotMatch(e.html, /youtube/i, `${e.chave}: o YouTube não entra sem endereço confirmado`);
    // Agora o símbolo do YouTube vem ao lado do Instagram; sem ligação enquanto o endereço do canal estiver pendente.
    const iYt = rod.indexOf(`${SITE}/email-youtube.png`);
    assert.ok(iYt > iInsta, `${e.chave}: o YouTube vem ao lado do Instagram`);
    assert.doesNotMatch(e.html, /youtube\.com|youtu\.be/i, `${e.chave}: nenhum endereço do YouTube inventado`);
  }
});

test("E1416-b4: o rodapé identifica a empresa sem CNPJ e mantém a linha de porque recebeu", () => {
  for (const e of todos) {
    const rod = e.html.slice(e.html.indexOf('class="vn-rod"'));
    assert.ok(rod.includes("Viva Nomads · Moradias mobiliadas de 30 a 180 dias"), `${e.chave}: falta a identificação`);
    assert.doesNotMatch(e.html, /CNPJ/, `${e.chave}: o CNPJ só entra quando existir`);
    assert.ok(rod.includes("Se você não solicitou este e-mail, pode ignorá-lo com segurança."), `${e.chave}: a linha de porque recebeu`);
  }
  assert.match(rodapeTexto(SITE), /^— Viva Nomads · Moradias mobiliadas de 30 a 180 dias$/m);
  assert.doesNotMatch(rodapeTexto(SITE), /CNPJ|youtube/i);
});

test("E1416-b5: sem barra no topo — a imagem real de topo abre o e-mail (sem cabeçalho com 'Entrar')", () => {
  for (const e of todos) {
    const corpo = e.html.slice(e.html.indexOf('class="vn-card"'));
    const iConteudo = corpo.indexOf("<!--vn:conteudo-->");
    assert.ok(iConteudo > 0, e.chave);
    // Antes do conteúdo (que começa pela imagem de topo) não há linha de cabeçalho nenhuma.
    assert.doesNotMatch(corpo.slice(0, iConteudo), /<tr>/, `${e.chave}: há uma barra antes da imagem de topo`);
    assert.doesNotMatch(e.html, />Entrar<\/a>/, `${e.chave}: o "Entrar" do cabeçalho saiu com a barra`);
  }
});

test("E1416-b6: o resumo é uma caixa quase branca, borda fina, etiqueta pequena POR CIMA do valor", () => {
  const h = blocoDados([{ rotulo: "Cidade", valor: "Uberlândia, MG" }, { rotulo: "Período", valor: "2 meses" }]);
  assert.match(h, /class="vn-box" style="width:100%;margin:0 0 20px;background:#FBFDFD;border:1px solid #DCE7E4;border-radius:12px;"/);
  // Etiqueta numa linha, valor na linha de baixo (mesma célula), nada lado a lado.
  assert.match(
    h,
    /<tr><td style="padding:0 0 10px;"><div class="vn-mut" style="font-size:11px;font-weight:700;letter-spacing:0\.07em;text-transform:uppercase;color:#7A929E;">Cidade<\/div><div class="vn-t" style="margin-top:2px;font-size:15px;font-weight:600;color:#17323F;">Uberlândia, MG<\/div><\/td><\/tr>/,
  );
  assert.doesNotMatch(h, /<\/td><td/, "etiqueta e valor não ficam lado a lado");
});
