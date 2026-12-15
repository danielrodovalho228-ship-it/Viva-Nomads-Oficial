import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { layoutEmail, rodapeOpcionalHtml, linhaSocialHtml, rodapeTexto, blocoDados, RODAPE_OPCIONAL } from "./modelo-email.ts";
import { REDES_OFICIAIS, REDES_EMAIL } from "../../config/redes.ts";
import { TEMPLATES } from "./eventos-email.ts";
import { instrucoesSupabase, templatesSupabase } from "./templates-supabase.ts";

// ASSERÇÃO ALTERADA (vistoria em tudo, decisão do Daniel de 13/12): "vistoria" sai; "conferência" no sentido da vistoria entra.
const PROIBIDAS = /aluguel|alugu[ée]is|comiss|confer[êe]ncias? (?:de|da|do) (?:entrada|sa[íi]da)|corretagem|intermedia|temporada|art\. ?48/i;
const SITE = "https://vivanomads.com.br";

test("modelo único: logótipo, ajuda, site, avisos, fase de testes e modo escuro", () => {
  const h = layoutEmail("<p>oi</p>", { siteUrl: SITE });
  assert.match(h, /alt="Viva Nomads"/);
  // Asserção alterada (E1416, 13/12): o mockup aprovado não tem a barra do topo nem o "Entrar" dela; o logótipo
  // oficial passa para o rodapé. Antes: assert.ok(h.includes(`href="${SITE}/auth"`) && />Entrar</.test(h));
  assert.ok(!/>Entrar</.test(h));
  assert.ok(h.includes(`href="${SITE}/ajuda"`) && h.includes("Central de Ajuda"));
  assert.ok(h.includes(`href="${SITE}/dashboard/notificacoes"`) && h.includes("Gerenciar avisos"));
  assert.ok(h.includes("Plataforma em fase de testes. Lançamento oficial em 2027."));
  assert.match(h, /prefers-color-scheme: dark/);
  assert.match(h, /name="color-scheme"/);
  assert.doesNotMatch(h, PROIBIDAS);
});

test("rodapé opcional: lojas e endereço prontos mas DESLIGADOS; redes LIGADAS com REDES_EMAIL (35A, item 4; E1416)", () => {
  assert.equal(RODAPE_OPCIONAL.lojas.ativo || RODAPE_OPCIONAL.endereco.ativo, false);
  assert.equal(RODAPE_OPCIONAL.redes.ativo, true);
  // ASSERÇÃO ALTERADA (E1416, decisão do Daniel de 15/12/2026: o YouTube ao lado do Instagram).
  // Antes: assert.deepEqual(RODAPE_OPCIONAL.redes.links, [...REDES_OFICIAIS]);
  assert.deepEqual(RODAPE_OPCIONAL.redes.links, [...REDES_EMAIL]);
  // Asserção alterada (E1416, 13/12): as redes saíram do rodapé opcional para a linha social (símbolo na cor da
  // marca por baixo do logótipo). Antes: rodapeOpcionalHtml() trazia `<a href="${r.url}" rel="noopener"` e `>${r.nome}</a>`.
  const padrao = linhaSocialHtml(SITE);
  for (const r of REDES_OFICIAIS) {
    assert.ok(padrao.includes(`<a href="${r.url}" aria-label="${r.nome} da Viva Nomads" rel="noopener"`), r.url);
    assert.ok(padrao.includes(`alt="${r.nome}"`), r.nome);
  }
  assert.ok(layoutEmail("x", { siteUrl: SITE }).includes("https://www.instagram.com/vivanomads/"));
  assert.doesNotMatch(layoutEmail("x", { siteUrl: SITE }), /App Store|Google Play/);
  const ligado = rodapeOpcionalHtml({
    lojas: { ativo: true, ios: "https://apps.apple.com/x", android: "https://play.google.com/x" },
    redes: { ativo: true, links: [{ nome: "Instagram", url: "https://instagram.com/x" }] },
    endereco: { ativo: true, texto: "Endereço da empresa" },
  });
  assert.match(ligado, /App Store/);
  assert.match(ligado, /Google Play/);
  // Asserção alterada (E1416, 13/12): a rede ligada aparece na linha social. Antes: assert.match(ligado, /Instagram/);
  assert.match(linhaSocialHtml(SITE, { ...RODAPE_OPCIONAL, redes: { ativo: true, links: [{ nome: "Instagram", url: "https://instagram.com/x" }] } }), /Instagram/);
  assert.match(ligado, /Endereço da empresa/);
});

test("texto puro e bloco de dados", () => {
  const t = rodapeTexto(SITE);
  assert.ok(t.includes(`${SITE}/ajuda`) && t.includes(`${SITE}/dashboard/notificacoes`) && t.includes("fase de testes"));
  assert.match(blocoDados([{ rotulo: "Imóvel", valor: "Studio" }]), /Imóvel[\s\S]*Studio/);
  assert.equal(blocoDados([]), "");
});

test("eventos: cada um tem botão específico e destino interno, e texto sem termos proibidos", () => {
  const eventos = Object.entries(TEMPLATES);
  assert.ok(eventos.length >= 30);
  for (const [ev, t] of eventos) {
    assert.ok(t.cta.length > 2 && t.cta !== "Abrir no Viva Nomads", `${ev}: botão genérico`);
    assert.match(t.path, /^\/(?!\/)/, `${ev}: destino deve ser caminho interno`);
    assert.doesNotMatch(`${t.subject} ${t.body("Ana")} ${t.cta}`, PROIBIDAS, `${ev}: termo proibido`);
  }
});

test("e-mails de conta do Supabase: 6 modelos, assunto do código, código grande e arquivos em dia", () => {
  const ts = templatesSupabase();
  assert.equal(ts.length, 6);
  const cod = ts.find((t) => t.arquivo === "codigo-de-acesso.html")!;
  assert.equal(cod.assunto, "Seu código de acesso · Viva Nomads");
  assert.match(cod.html, /\{\{ \.Token \}\}/);
  assert.match(cod.html, /font-size:38px/);
  assert.match(cod.html, /ignore este e-mail/i);
  // Prompt 49: vale 10 minutos; o 1º código da conta nova sai pelo "Confirm signup", com o mesmo assunto e o
  // código em destaque; e-mail de código não tem link de login (nem no topo).
  assert.match(cod.html, /10 minutos/);
  const comCodigo = ["codigo-de-acesso.html", "confirmar-cadastro.html", "reautenticacao.html"];
  const conf = ts.find((t) => t.arquivo === "confirmar-cadastro.html")!;
  assert.equal(conf.assunto, "Seu código de acesso · Viva Nomads");
  assert.match(conf.html, /\{\{ \.Token \}\}/);
  for (const t of ts) {
    assert.doesNotMatch(t.html, PROIBIDAS, t.arquivo);
    assert.doesNotMatch(t.html, /1 hora/, t.arquivo);
    assert.ok(t.html.includes("Central de Ajuda"), t.arquivo);
    if (comCodigo.includes(t.arquivo)) {
      assert.ok(!t.html.includes(">Entrar<") && !/\/auth["?]/.test(t.html) && !/TokenHash/.test(t.html), `${t.arquivo}: código sem link de login`);
    } else {
      // Asserção alterada (E1416, 13/12): sem a barra do topo não há "Entrar" em nenhum e-mail; o botão principal
      // de cada modelo continua igual (retrato E1416). Antes: assert.ok(t.html.includes(">Entrar<"), t.arquivo);
      assert.ok(!t.html.includes(">Entrar<"), t.arquivo);
    }
    if (!comCodigo.includes(t.arquivo)) assert.match(t.html, /\{\{ \.SiteURL \}\}\/auth\/confirm\?token_hash=\{\{ \.TokenHash \}\}&type=(signup|recovery|email_change|invite)&next=\//, t.arquivo);
    assert.doesNotMatch(t.html, /ConfirmationURL/, `${t.arquivo}: use token_hash (correção #182)`);
    const emDisco = readFileSync(new URL(`../../../supabase/templates/${t.arquivo}`, import.meta.url), "utf8");
    assert.equal(emDisco, t.html + "\n", `${t.arquivo} desatualizado: rode npm run templates:supabase`);
  }
  assert.equal(readFileSync(new URL("../../../supabase/templates/LEIA-ME.md", import.meta.url), "utf8"), instrucoesSupabase());
  const arquivos = readdirSync(new URL("../../../supabase/templates/", import.meta.url)).filter((f) => f.endsWith(".html"));
  assert.equal(arquivos.length, ts.length);
});
