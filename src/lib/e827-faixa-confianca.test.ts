/*
  E827 — a faixa de confiança da home só afirma o que é verdade para TODO anúncio.
  Roda: node --test src/lib/e827-faixa-confianca.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SELO_DOCUMENTO_CONFERIDO_PELA_VIVA, SELO_DOCUMENTO_IMOVEL } from "../config/textos-regulados.ts";
import { perfilDonoCompleto } from "./anuncio/perfil-dono.ts";

const home = readFileSync(new URL("../app/(public)/page.tsx", import.meta.url), "utf8");
const acoes = readFileSync(new URL("./data/actions.ts", import.meta.url), "utf8");

test("a faixa não promete 'Perfil verificado' para todos: publicar NÃO exige a identidade verificada", () => {
  // O portão de publicação pede nome e telefone válidos — não verificação de identidade.
  assert.equal(perfilDonoCompleto({ full_name: "Rafael Teixeira", phone: "(34) 99999-1234" }), true);
  const faixa = home.slice(home.indexOf('data-testid="faixa-confianca"'), home.indexOf("</section>", home.indexOf('data-testid="faixa-confianca"')));
  assert.doesNotMatch(faixa, /SELO_PERFIL_VERIFICADO|Perfil verificado/);
  // Asserção alterada (A15, 16/12): "Verificações do anunciante à vista em cada anúncio" sai da home; o lugar passa à
  // frase fechada do documento conferido pela Viva.
  assert.match(faixa, /text=\{SELO_DOCUMENTO_CONFERIDO_PELA_VIVA\}/);
  assert.equal(SELO_DOCUMENTO_CONFERIDO_PELA_VIVA, "O documento de cada imóvel é conferido pela Viva antes de o anúncio ir ao ar.");
});

test("o documento do imóvel: verdade para todo anúncio publicado (o servidor exige aprovado) e dito como regra", () => {
  // ASSERÇÃO ALTERADA (Central, fatia 1c): o anúncio novo vai à revisão com o documento em análise, mas só vai ao ar
  // (publicado) com o documento aprovado: a função que aprova confere-o no banco (0397). A frase continua verdadeira.
  assert.match(acoes, /if \(!input\.asDraft && !documentoPermiteEnviar\(qualificacao\.status\)\)/);
  assert.match(
    readFileSync(new URL("../../supabase/migrations/0397_revisao_anuncios.sql", import.meta.url), "utf8"),
    /if public\.documento_vigente_status\(p_property, r\.owner_id\) <> 'approved' then/
  );
  const faixa = home.slice(home.indexOf('data-testid="faixa-confianca"'));
  assert.match(faixa, /text=\{SELO_DOCUMENTO_IMOVEL\}/);
  assert.equal(SELO_DOCUMENTO_IMOVEL, "Documento do imóvel conferido antes de publicar");
  assert.doesNotMatch(home, /"Documentação do imóvel conferida"/);
});

test("o lastro de 'à vista em cada anúncio': o cartão do dono mostra só os selos reais (e-mail, telefone, identidade)", async () => {
  const { selosReais } = await import("./perfil/perfil-publico.ts");
  // Rafael T. (ube-004): e-mail + telefone, sem identidade → a página mostra exatamente isso.
  assert.deepEqual(selosReais({ emailConfirmado: true, telefoneVerificado: true }), ["E-mail confirmado", "Telefone verificado"]);
  assert.deepEqual(selosReais({}), []);
  const cartao = readFileSync(new URL("../components/property/owner-card.tsx", import.meta.url), "utf8");
  assert.match(cartao, /data-testid="proprietario-selos"/);
  // Asserção alterada (E1105 → E1106, ORDEM-DUET-478): o selo de identidade do dono sai SÓ da fonte única
  // (estadoIdentidade: confirmada ou conferida pela equipa). Selo só com verificação real; nada lê is_verified na tela.
  assert.match(cartao, /const selo = seloDoDono\(property, proprietario\?\.identidadeConfirmada\);/);
  assert.match(cartao, /selo\?\.tipo === "identidade" &&/);
  assert.match(cartao, /d\.selos\.map/);
});
