/*
  Camada de dados (Estadia e Mensagens): a casca não relê ao abrir o que o layout acabou de ler.
  Na carga completa de uma tela do painel, o layout já lê os contadores no servidor (PROP-0, contadoresIniciaisDoPainel)
  e entrega-os à casca. Logo a seguir, a casca pedia GET /api/painel/contadores e o servidor lia tudo outra vez: 11
  pedidos ao Supabase por carga, medidos no laboratório (o mesmo conjunto de contagens, duas vezes).
  Agora a 1.ª leitura da casca é dispensada só quando o valor do servidor veio completo (sem campos "não lidos", E1093)
  e só uma vez por carga. O foco, o minuto, os avisos das telas e a área de imóveis continuam a reler como antes.
  Roda: node --test src/lib/painel/contadores-sem-releitura-ao-abrir.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CONTADORES_VAZIOS, dispensaPrimeiraLeitura } from "./contadores.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const DONA = { ...CONTADORES_VAZIOS, temImovel: true, imoveisAtivos: 2, propostasAguardando: 1 };

test("valor do servidor completo, 1.ª montagem da carga: a leitura pela rota é dispensada", () => {
  assert.equal(dispensaPrimeiraLeitura(DONA, false), true);
  assert.equal(dispensaPrimeiraLeitura(CONTADORES_VAZIOS, false), true, "conta nova lida pelo servidor também é leitura real");
});

test("sem valor do servidor (atrasou, falhou, sem sessão): lê pela rota, como antes", () => {
  assert.equal(dispensaPrimeiraLeitura(null, false), false);
  assert.equal(dispensaPrimeiraLeitura(undefined, false), false);
});

test("E1093: o servidor não leu um campo do contexto: lê pela rota logo", () => {
  assert.equal(dispensaPrimeiraLeitura({ ...DONA, naoLidos: ["temImovel"] }, false), false);
  assert.equal(dispensaPrimeiraLeitura({ ...DONA, naoLidos: ["parceiro"] }, false), false);
  assert.equal(dispensaPrimeiraLeitura({ ...DONA, naoLidos: [] }, false), true, "lista vazia = tudo lido");
});

test("só uma vez por carga: depois da 1.ª montagem, a casca lê sempre pela rota", () => {
  assert.equal(dispensaPrimeiraLeitura(DONA, true), false);
});

test("a casca consulta a regra antes do GET, consome-a uma vez e só depois de haver conta", () => {
  const f = fonteSemComentarios(ler("src/components/layout/dashboard-shell.tsx"));
  const i = f.indexOf("fetch(ROTA_CONTADORES");
  assert.ok(i > 0, "o GET dos contadores continua na casca");
  const efeito = f.slice(f.lastIndexOf("useEffect(", i), i);
  const conta = efeito.indexOf("if (!displayUser?.id) return;");
  const regra = efeito.search(/dispensaPrimeiraLeitura\(\s*iniciaisDaCarga\.current\s*,\s*iniciaisConsumidos\s*\)/);
  const consome = efeito.indexOf("iniciaisConsumidos = true");
  assert.ok(conta >= 0 && regra > conta, "a regra só corre depois de haver conta");
  assert.ok(consome > conta, "o valor do servidor é consumido no 1.º efeito com conta");
  assert.match(efeito, /if\s*\(\s*dispensar\s*\)\s*return\s*;/, "dispensada, não há GET nesta montagem");
  assert.match(f, /^let iniciaisConsumidos = false;$/m, "a marca é da carga (módulo), não da montagem");
  assert.match(f, /const iniciaisDaCarga = useRef\(contadoresIniciais\);/, "o valor que a regra lê é o que o layout entregou");
});

test("as outras releituras ficam: foco, minuto, avisos e área de imóveis", () => {
  const f = fonteSemComentarios(ler("src/components/layout/dashboard-shell.tsx"));
  assert.match(f, /\}, \[displayUser\?\.id, naAreaDeImoveis, releitura\]\);/);
  assert.match(f, /window\.addEventListener\("focus", aoVoltar\)/);
  assert.match(f, /window\.setInterval\(aoVoltar, INTERVALO_CONTADORES_MS\)/);
  assert.match(f, /for \(const e of eventos\) window\.addEventListener\(e, aoMudar\)/);
});
