/*
  E1392 (ORDEM-DUET-2290, resíduo da ronda de prova de 10/12): a página PÚBLICA da simulação compartilhada
  (/simulacoes/[token]) não tinha o botão "Enviar pelo WhatsApp" — ele só existia no painel de quem criou o link
  (CompartilharSimulacao, no /dashboard/simulador). Quem abria o link sem sessão não o via.
  Cura: a página pública mostra o botão a QUALQUER visitante, com ou sem sessão. O link do WhatsApp leva o endereço
  absoluto da própria página (SITE_URL + /simulacoes/<token>), sem número de telefone, e a frase não diz "meu imóvel"
  (quem reencaminha não é o dono).
  O resto da perna fica igual: só leitura, o PDF, o convite e o 404 do link revogado / conta apagada / token inválido.
  Roda: node --test src/lib/e1392-whatsapp-simulacao-publica.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { hrefDaSimulacao, linkWhatsappDaPaginaPublica, linkWhatsappDaSimulacao } from "./simulador-compartilhar.ts";

const PAGINA = join(process.cwd(), "src/app/(public)/simulacoes/[token]/page.tsx");
const pagina = () => fonteSemComentarios(readFileSync(PAGINA, "utf8"));

test("W1 — a página pública desenha o botão do WhatsApp, com o link da própria página", () => {
  const p = pagina();
  assert.match(p, /data-testid="simulacao-whatsapp"/, "o botão existe na página pública");
  assert.match(
    p,
    /data-testid="simulacao-whatsapp"[\s\S]*?href=\{linkWhatsappDaPaginaPublica\(`\$\{SITE_URL\}\$\{hrefDaSimulacao\(token\)\}`\)\}/,
    "o href é o wa.me com o endereço absoluto desta página",
  );
  assert.match(p, /Enviar pelo WhatsApp/);
  assert.match(p, /import \{ SITE_URL \} from "@\/lib\/site"/);
});

test("W2 — o botão não depende de sessão: a página não lê sessão nem esconde nada por ela", () => {
  const p = pagina();
  assert.doesNotMatch(p, /@\/lib\/supabase\/server|getUser\(|getSession\(|auth\.|cookies\(/, "nada de sessão na página pública");
  // o botão não está dentro de nenhuma condição: aparece sempre que a página aparece
  const i = p.indexOf('data-testid="simulacao-whatsapp"');
  assert.ok(i > 0);
  const antes = p.slice(0, i);
  assert.doesNotMatch(antes.slice(antes.lastIndexOf("<div")), /&&|\?\s*\(/, "o botão não está atrás de uma condição");
});

test("W3 — o link do WhatsApp da página pública: wa.me, sem telefone, só com o link, sem 'meu imóvel'", () => {
  const url = `https://vivanomads.com.br${hrefDaSimulacao("AbCdEfGhIjKlMnOpQrStUv")}`;
  const w = linkWhatsappDaPaginaPublica(url);
  assert.match(w, /^https:\/\/wa\.me\/\?text=/);
  assert.doesNotMatch(w, /wa\.me\/\d/, "sem número de telefone");
  const texto = decodeURIComponent(w.split("text=")[1]);
  assert.ok(texto.endsWith(url), "a mensagem leva o link da página");
  assert.doesNotMatch(texto, /meu imóvel/, "quem reencaminha não é o dono");
  // A frase aprovada pelo Gerente (ORDEM-DUET-2292, 10/12/2026), à letra, seguida do endereço completo da página.
  assert.equal(texto, `Veja esta simulação de imóvel na Viva Nomads: ${url}`);
  // o botão do painel do dono continua como era (E1362)
  assert.equal(
    decodeURIComponent(linkWhatsappDaSimulacao(url).split("text=")[1]),
    `Veja a simulação do meu imóvel na Viva Nomads: ${url}`,
  );
});

test("W4 — o resto da perna fica igual: noindex, 404 sem token válido / sem retrato, PDF e convite", () => {
  const p = pagina();
  assert.match(p, /robots: \{ index: false, follow: false \}/);
  assert.match(p, /if \(!TOKEN_RE\.test\(token\)\) notFound\(\);/);
  assert.match(p, /if \(!s\) notFound\(\);/);
  assert.match(p, /if \(!perfil \|\| perfil\.apagada_em\) return null;/);
  assert.match(p, /<BaixarPdfDaFolha folha=\{folha\} \/>/);
  assert.match(p, /data-testid="simulacao-convite"/);
  assert.doesNotMatch(p, /select\("[^"]*(nome|email|full_name)/, "nada da conta de quem simulou");
});
