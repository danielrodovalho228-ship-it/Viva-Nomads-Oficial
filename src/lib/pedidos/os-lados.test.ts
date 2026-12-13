/*
  E1418 F3 — os lados do pedido de moradia (regras PURAS).
  Roda: node --test --experimental-strip-types src/lib/pedidos/os-lados.test.ts
*/
import { test } from "node:test";
import { createHmac } from "node:crypto";
import assert from "node:assert/strict";
import { motivosParaOsDonos, textoMotivosParaDono } from "./motivos-pedido.ts";
import {
  assinarSaidaInteressado,
  conferirSaidaInteressado,
} from "./interessados-saida.ts";
import {
  cidadeComUf,
  emailDoAvisoDaCidade,
  interessadosParaAvisar,
  TEXTO_LISTA_PARA_ISTO,
  TEXTO_LISTA_TITULO,
  TEXTO_SEM_CONTATOS,
  validarInteresse,
} from "./interessados.ts";

const MUNI = {
  MG: ["Uberlândia", "Bom Jesus do Galho"],
  GO: ["Goiânia"],
  PI: ["Bom Jesus"],
  RS: ["Bom Jesus"],
};

test("OL-1 motivos para os donos: só com partilha; saúde só com autorização; a ordem fica", () => {
  assert.deepEqual(
    motivosParaOsDonos({
      motivos: ["trabalho_remoto", "viagem_longa"],
      partilhar: false,
      saudeAutorizada: false,
    }),
    [],
  );
  assert.deepEqual(
    motivosParaOsDonos({
      motivos: ["viagem_longa", "trabalho_remoto"],
      partilhar: true,
      saudeAutorizada: false,
    }),
    ["viagem_longa", "trabalho_remoto"],
  );
  assert.deepEqual(
    motivosParaOsDonos({
      motivos: ["tratamento_medico", "trabalho_remoto"],
      partilhar: true,
      saudeAutorizada: false,
    }),
    ["trabalho_remoto"],
  );
  assert.deepEqual(
    motivosParaOsDonos({
      motivos: ["tratamento_medico", "trabalho_remoto"],
      partilhar: true,
      saudeAutorizada: true,
    }),
    ["tratamento_medico", "trabalho_remoto"],
  );
  // Lixo na coluna não chega ao dono.
  assert.deepEqual(
    motivosParaOsDonos({
      motivos: ["xpto" as never, "outro"],
      partilhar: true,
      saudeAutorizada: false,
    }),
    ["outro"],
  );
});

test("OL-2 a linha Motivos do dono: 'Não partilhados' sem partilha; saúde nunca vira diagnóstico", () => {
  assert.equal(textoMotivosParaDono([]), "Não partilhados");
  assert.equal(textoMotivosParaDono(["tratamento_medico"]), "Saúde");
  assert.match(
    textoMotivosParaDono(["trabalho_remoto", "tratamento_medico"]),
    /^.+ · Saúde$/,
  );
  assert.doesNotMatch(
    textoMotivosParaDono(["tratamento_medico"]),
    /tratamento|médic/i,
  );
});

test("OL-3 a cidade aparece sempre com o estado", () => {
  assert.equal(cidadeComUf("Uberlândia", "MG"), "Uberlândia · MG");
  assert.equal(cidadeComUf("Uberlândia", null), "Uberlândia");
  assert.match(
    TEXTO_SEM_CONTATOS,
    /Sem telefone, sem e-mail e sem redes sociais/,
  );
});

test("OL-4 entrar na lista: e-mail válido, cidade do IBGE com o estado, nunca adivinhada entre homónimas", () => {
  const ok = validarInteresse(
    { email: "  Ana@Exemplo.COM ", cidade: "Goiânia", uf: "GO" },
    MUNI,
  );
  assert.deepEqual(ok, {
    ok: true,
    v: { email: "ana@exemplo.com", cidade: "Goiânia", uf: "GO" },
  });
  assert.equal(
    validarInteresse({ email: "ana", cidade: "Goiânia", uf: "GO" }, MUNI).ok,
    false,
  );
  assert.equal(
    validarInteresse(
      { email: "a@b.c" + "x".repeat(260), cidade: "Goiânia", uf: "GO" },
      MUNI,
    ).ok,
    false,
  );
  // Homónima sem estado: pede o estado, não escolhe por conta própria.
  const sem = validarInteresse(
    { email: "ana@exemplo.com", cidade: "Bom Jesus", uf: "" },
    MUNI,
  );
  assert.equal(sem.ok, false);
  assert.equal(sem.ok ? "" : sem.erro, "Escolha o estado da cidade.");
  // Estado que não tem essa cidade: recusa.
  assert.equal(
    validarInteresse(
      { email: "ana@exemplo.com", cidade: "Goiânia", uf: "MG" },
      MUNI,
    ).ok,
    false,
  );
  assert.equal(
    validarInteresse(
      { email: "ana@exemplo.com", cidade: "Bom Jesus", uf: "RS" },
      MUNI,
    ).ok,
    true,
  );
  assert.equal(
    validarInteresse(
      { email: "ana@exemplo.com", cidade: "Cidade Inventada", uf: "GO" },
      MUNI,
    ).ok,
    false,
  );
});

test("OL-5 a saída a um toque: o link assinado vale só para aquela inscrição", () => {
  const id = "11111111-2222-3333-4444-555555555555";
  const t = assinarSaidaInteressado(id, "segredo");
  assert.equal(conferirSaidaInteressado(id, t, "segredo"), true);
  assert.equal(
    conferirSaidaInteressado(
      "11111111-2222-3333-4444-555555555556",
      t,
      "segredo",
    ),
    false,
  );
  assert.equal(conferirSaidaInteressado(id, t, "outro"), false);
  assert.equal(conferirSaidaInteressado(id, t, ""), false);
  assert.equal(conferirSaidaInteressado("x", t, "segredo"), false);
});

test("OL-6 quem avisar: a cidade com o mesmo estado ganhou o primeiro anúncio ativo", () => {
  const lista = [
    { id: "a", email: "a@x.com", cidade: "Goiânia", uf: "GO" },
    { id: "b", email: "b@x.com", cidade: "Bom Jesus", uf: "PI" },
    { id: "c", email: "c@x.com", cidade: "Bom Jesus", uf: "RS" },
  ];
  const ativos = [
    { city: "goiania", state: "go" },
    { city: "Bom Jesus", state: "RS" },
  ];
  assert.deepEqual(
    interessadosParaAvisar(lista, ativos).map((x) => x.id),
    ["a", "c"],
  );
  assert.deepEqual(interessadosParaAvisar(lista, []), []);
  // Sem estado no anúncio não se adivinha.
  assert.deepEqual(
    interessadosParaAvisar(lista, [{ city: "Bom Jesus", state: "" }]),
    [],
  );
});

test("OL-7 o e-mail do aviso: a cidade com o estado, o link da cidade e a saída", () => {
  const e = emailDoAvisoDaCidade({
    cidade: "Goiânia",
    uf: "GO",
    linkCidade: "https://v.br/cidades/goiania",
    linkSair: "https://v.br/interessados/sair?i=1&t=2",
  });
  assert.match(e.subject, /Goiânia/);
  assert.match(e.text, /Goiânia · GO/);
  assert.match(e.html, /https:\/\/v\.br\/cidades\/goiania/);
  assert.match(e.html, /interessados\/sair\?i=1&amp;t=2/);
  assert.match(e.text, /só para este aviso/i);
  assert.match(TEXTO_LISTA_TITULO, /lista de interessados/);
  assert.match(TEXTO_LISTA_PARA_ISTO, /não é usado para mais nada/);
});

// Pista 3 (#4670): S3, S2, I6 e I7.
test("OL-8 a assinatura: segredo vazio e id fora do formato nunca valem, mesmo assinados assim; o prefixo é deste link", () => {
  const id = "11111111-2222-3333-4444-555555555555";
  assert.equal(conferirSaidaInteressado(id, assinarSaidaInteressado(id, ""), ""), false);
  assert.equal(conferirSaidaInteressado("x", assinarSaidaInteressado("x", "segredo"), "segredo"), false);
  assert.equal(
    assinarSaidaInteressado(id, "segredo"),
    createHmac("sha256", "segredo").update(`interessados-cidade:${id}`).digest("base64url"),
  );
});

test("OL-9 o anúncio sem estado não abre a cidade (não se adivinha)", () => {
  const lista = [{ id: "1", email: "a@b.co", cidade: "Bom Jesus", uf: "GO" }];
  assert.deepEqual(interessadosParaAvisar(lista, [{ city: "Bom Jesus", state: null }]), []);
  assert.deepEqual(interessadosParaAvisar(lista, [{ city: "Bom Jesus", state: "  " }]), []);
});

test("OL-10 o e-mail escapa as aspas dos links", () => {
  const e = emailDoAvisoDaCidade({ cidade: "Goiânia", uf: "GO", linkCidade: 'https://x.co/?a="b"', linkSair: "https://x.co/s" });
  assert.match(e.html, /href="https:\/\/x\.co\/\?a=&quot;b&quot;"/);
});
