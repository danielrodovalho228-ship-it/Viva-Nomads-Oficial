/*
  E1432 — o bairro vem do NÚMERO, não só do CEP. Caso real do Daniel (rascunho 82eb65d7): Av. Comendador Alexandrino
  Garcia, 3441, CEP 38402-288, Uberlândia/MG. O ViaCEP devolve para esse CEP o bairro "Minas Gerais" (o CEP cobre um
  trecho da avenida e não sabe o número); o certo é Cazeca. A localização do endereço com o número (Mapbox, a mesma que
  já põe o pino) diz o bairro; o do CEP fica de reserva.
  Roda: node --test src/lib/cep/bairro-do-numero.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { bairroDaResposta, bairroQueVale, chaveBairroDoNumero, decidirBairroDoNumero, podeBuscarBairroDoNumero, urlBairroDoNumero } from "./bairro-do-numero.ts";

const CASO = { rua: "Avenida Comendador Alexandrino Garcia", numero: "3441", cidade: "Uberlândia", uf: "MG", cep: "38402-288" };

/** Resposta no formato do Mapbox Geocoding v5 (mapbox.places), como vem para o endereço do caso. */
function resposta(o: { numero?: string; bairro?: string | null; locality?: string; cidade?: string; regiao?: string; rua?: string; tipo?: string } = {}) {
  const contexto = [
    ...(o.bairro === null ? [] : [{ id: "neighborhood.1", text: o.bairro ?? "Cazeca" }]),
    { id: "postcode.1", text: "38402-288" },
    ...(o.locality ? [{ id: "locality.1", text: o.locality }] : []),
    { id: "place.1", text: o.cidade ?? "Uberlândia" },
    { id: "region.1", text: "Minas Gerais", short_code: o.regiao ?? "BR-MG" },
    { id: "country.1", text: "Brasil", short_code: "br" },
  ];
  return {
    type: "FeatureCollection",
    features: [
      { id: "address.1", place_type: [o.tipo ?? "address"], text: o.rua ?? "Avenida Comendador Alexandrino Garcia", address: o.numero ?? "3441", center: [-48.25, -18.9], context: contexto },
    ],
  };
}

test("o caso do Daniel: Alexandrino Garcia 3441 → Cazeca (o 'Minas Gerais' do CEP não vale quando o número diz outro)", () => {
  const doNumero = bairroDaResposta(resposta(), CASO);
  assert.equal(doNumero, "Cazeca");
  assert.equal(bairroQueVale({ doCep: "Minas Gerais", doNumero }), "Cazeca");
});

test("o nome do estado nunca é bairro do número (nem a região do Mapbox, nem a UF, nem a cidade, nem o país)", () => {
  for (const b of ["Minas Gerais", "minas gerais", "MG", "Uberlândia", "Brasil"]) assert.equal(bairroDaResposta(resposta({ bairro: b }), CASO), null, b);
  // Sem bairro no contexto, a região ("Minas Gerais") não é usada no lugar dele — nem escrita de outro jeito.
  assert.equal(bairroDaResposta(resposta({ bairro: null }), CASO), null);
  const outraGrafia = resposta({ bairro: null });
  for (const c of outraGrafia.features[0].context) if (c.id.startsWith("region.")) c.text = "Estado de Minas Gerais";
  assert.equal(bairroDaResposta(outraGrafia, CASO), null, "a região nunca é bairro");
});

test("sem 'neighborhood', a 'locality' serve; sem os dois, nada", () => {
  assert.equal(bairroDaResposta(resposta({ bairro: null, locality: "Cazeca" }), CASO), "Cazeca");
  assert.equal(bairroDaResposta(resposta({ bairro: null }), CASO), null);
});

test("só vale a resposta do MESMO número, da mesma rua e da mesma cidade e UF", () => {
  assert.equal(bairroDaResposta(resposta({ numero: "3400" }), CASO), null, "outro número");
  assert.equal(bairroDaResposta(resposta({ rua: "Rua Tapajós" }), CASO), null, "outra rua");
  assert.equal(bairroDaResposta(resposta({ cidade: "Araguari" }), CASO), null, "outra cidade");
  assert.equal(bairroDaResposta(resposta({ regiao: "BR-SP" }), CASO), null, "outra UF");
  assert.equal(bairroDaResposta(resposta({ tipo: "street" }), CASO), null, "a rua sem número (o Mapbox não achou o número)");
  assert.equal(bairroDaResposta(resposta(), { ...CASO, numero: "3441 A" }), "Cazeca", "o número com letra conta pelos dígitos");
  assert.equal(bairroDaResposta(resposta({ rua: "Av. Comendador Alexandrino Garcia" }), CASO), "Cazeca", "Av. = Avenida");
});

test("resposta torta ou vazia → null (o bairro do CEP fica)", () => {
  for (const r of [null, undefined, "x", {}, { features: "x" }, { features: [] }, { features: [null, 1, { place_type: "address" }] }]) {
    assert.equal(bairroDaResposta(r as never, CASO), null, JSON.stringify(r));
  }
  assert.equal(bairroQueVale({ doCep: "Santa Mônica", doNumero: null }), "Santa Mônica");
  assert.equal(bairroQueVale({ doCep: "Santa Mônica", doNumero: "  " }), "Santa Mônica");
});

test("só se pergunta com rua, número com dígito, cidade e UF", () => {
  assert.equal(podeBuscarBairroDoNumero(CASO), true);
  assert.equal(podeBuscarBairroDoNumero({ ...CASO, numero: "" }), false);
  assert.equal(podeBuscarBairroDoNumero({ ...CASO, numero: "s/n" }), false);
  assert.equal(podeBuscarBairroDoNumero({ ...CASO, rua: "Av" }), false);
  assert.equal(podeBuscarBairroDoNumero({ ...CASO, cidade: "" }), false);
  assert.equal(podeBuscarBairroDoNumero({ ...CASO, uf: "M" }), false);
});

test("a chave muda com rua, número, cidade ou UF (a resposta de outro endereço não vale), não com acento nem caixa", () => {
  const k = chaveBairroDoNumero(CASO);
  assert.equal(chaveBairroDoNumero({ ...CASO, rua: "avenida comendador alexandrino garcia", cidade: "UBERLANDIA" }), k);
  for (const mudou of [{ rua: "Rua X" }, { numero: "3442" }, { cidade: "Araguari" }, { uf: "SP" }]) assert.notEqual(chaveBairroDoNumero({ ...CASO, ...mudou }), k);
});

test("a consulta: o endereço com o número, só endereços, no Brasil, em português; o token não aparece quebrado", () => {
  const u = new URL(urlBairroDoNumero("https://api.mapbox.com", "pk.teste", CASO));
  assert.equal(u.origin, "https://api.mapbox.com");
  assert.match(decodeURIComponent(u.pathname), /^\/geocoding\/v5\/mapbox\.places\/Avenida Comendador Alexandrino Garcia 3441, 38402-288, Uberlândia - MG, Brasil\.json$/);
  assert.equal(u.searchParams.get("types"), "address");
  assert.equal(u.searchParams.get("country"), "br");
  assert.equal(u.searchParams.get("language"), "pt");
  assert.equal(u.searchParams.get("autocomplete"), "false");
  assert.equal(u.searchParams.get("access_token"), "pk.teste");
});

test("o que fazer com o bairro do número: troca sozinho só no que veio do CEP, no vazio e no nome do estado; o resto pergunta", () => {
  const base = { doNumero: "Cazeca", uf: "MG", doCep: "Minas Gerais", digitado: false };
  assert.equal(decidirBairroDoNumero({ ...base, atual: "Minas Gerais" }), "trocar", "o caso do Daniel: o do CEP");
  assert.equal(decidirBairroDoNumero({ ...base, atual: "" }), "trocar", "vazio");
  assert.equal(decidirBairroDoNumero({ ...base, doCep: null, atual: "Minas Gerais" }), "trocar", "rascunho reaberto com o nome do estado (82eb65d7)");
  assert.equal(decidirBairroDoNumero({ ...base, doCep: "Santa Mônica", atual: "santa monica" }), "trocar", "o do CEP, sem acento/caixa");
  assert.equal(decidirBairroDoNumero({ ...base, atual: "Cazeca" }), "nada", "já é o do número");
  assert.equal(decidirBairroDoNumero({ ...base, doNumero: null, atual: "Minas Gerais" }), "nada", "sem bairro do número, fica o do CEP");
  assert.equal(decidirBairroDoNumero({ ...base, atual: "Minas Gerais", digitado: true }), "perguntar", "a pessoa digitou: nunca troca sozinho");
  assert.equal(decidirBairroDoNumero({ ...base, doCep: null, atual: "Tibery" }), "perguntar", "rascunho reaberto com outro bairro (talvez digitado antes)");
});
