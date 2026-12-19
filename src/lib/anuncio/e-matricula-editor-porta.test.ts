/*
  Item da Pista 3 (#4692, laboratório ens-2504), ronda do Gerente de 14/12: com a matrícula obrigatória (chave
  MATRICULA_OBRIGATORIA), o editor do anúncio dizia "100% · Pronto para publicar" e deixava o Publicar ativo; só depois do
  clique o servidor dizia o que faltava. É a classe do Z-080: a superfície conta a porta ANTES do clique.
  Causa: o editor monta os fatos campo a campo e deixava cair as portas que só o servidor conhece. Agora elas passam
  por portasDoServidor (as que o editor não muda na própria tela: matrícula, foto repetida, caução pendente).
  Roda: node --test --experimental-strip-types src/lib/anuncio/e-matricula-editor-porta.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import type { FatosAnuncio } from "./prontidao.ts";
import { pendenciasParaPublicar } from "./pendencias-para-publicar.ts";
import { portasDoServidor } from "./portas-do-servidor.ts";

const RAIZ = join(import.meta.dirname, "../../..");
const EDITOR = "src/app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx";

// Um anúncio com tudo o que o editor vê completo.
const base: FatosAnuncio = {
  enderecoOk: true,
  detalhesOk: true,
  periodoOk: true,
  fotos: 12,
  titulo: "Apartamento claro perto do metrô",
  preco: 4100,
  garantiaOk: true,
  sublocacaoOk: true,
  privacidadeOk: true,
  documento: "approved",
  descricao: "Apartamento mobiliado, claro, com varanda e internet rápida, a dois minutos do metrô e do mercado do bairro.",
  selo: false,
  video: false,
};

test("MP-1: as portas do servidor passam; o que o editor muda na tela não", () => {
  const servidor: FatosAnuncio = {
    ...base,
    matriculaObrigatoria: true,
    matriculaEnviada: false,
    fotoRepetidaAberta: true,
    caucaoDevolucaoPendente: true,
    confortoFaltam: 2,
    fotos: 3,
  };
  assert.deepEqual(portasDoServidor(servidor), {
    matriculaObrigatoria: true,
    matriculaEnviada: false,
    fotoRepetidaAberta: true,
    caucaoDevolucaoPendente: true,
  });
  assert.deepEqual(portasDoServidor(null), {});
  // Ausente no servidor = ausente aqui (o publicado não tem o item).
  assert.deepEqual(portasDoServidor({ ...base }), {});
});

test("MP-1b: com a chave desligada, a matrícula entra no editor como melhoria, sem barrar", () => {
  // Asserção alterada (prova ao vivo do Gerente, 15/12): antes, com a chave desligada, a matrícula não entrava no editor
  // ({}); ao vivo, a porta do #4793 ficava invisível. O contrato da chave (E633) é "desligada = opcional, aparece como
  // melhoria", e é assim que o servidor já a conta.
  assert.deepEqual(portasDoServidor({ ...base, matriculaObrigatoria: false, matriculaEnviada: false }), { matriculaObrigatoria: false, matriculaEnviada: false });
  assert.deepEqual(portasDoServidor({ ...base, matriculaObrigatoria: false, matriculaEnviada: false, fotoRepetidaAberta: true }), { matriculaObrigatoria: false, matriculaEnviada: false, fotoRepetidaAberta: true });
  const p = pendenciasParaPublicar({ fatos: { ...base, ...portasDoServidor({ ...base, matriculaObrigatoria: false, matriculaEnviada: false }) } });
  assert.ok(p.prontidao.opcionais.some((o) => o.key === "matricula_atualizada"), "com o item opcional");
  assert.equal(p.podePublicar, true);
});

test("MP-2: com a matrícula obrigatória e não enviada, não está pronto e diz o que falta", () => {
  const editor = { ...base, ...portasDoServidor({ ...base, matriculaObrigatoria: true, matriculaEnviada: false }) };
  const p = pendenciasParaPublicar({ fatos: editor });
  assert.equal(p.podePublicar, false);
  assert.ok(p.pct < 100, `pct ${p.pct}`);
  assert.ok(p.prontidao.faltam.some((f) => /matr[íi]cula/i.test(f)), JSON.stringify(p.prontidao.faltam));
  // Enviada: a porta abre.
  const ok = { ...base, ...portasDoServidor({ ...base, matriculaObrigatoria: true, matriculaEnviada: true }) };
  assert.equal(pendenciasParaPublicar({ fatos: ok }).podePublicar, true);
  // Chave desligada: não barra.
  const opcional = { ...base, ...portasDoServidor({ ...base, matriculaObrigatoria: false, matriculaEnviada: false }) };
  assert.equal(pendenciasParaPublicar({ fatos: opcional }).podePublicar, true);
});

test("MP-3: o editor junta as portas do servidor aos fatos que julga", () => {
  const f = fonteSemComentarios(readFileSync(join(RAIZ, EDITOR), "utf8"));
  assert.match(f, /import \{[^}]*\bportasDoServidor\b[^}]*\} from "@\/lib\/anuncio\/portas-do-servidor"/);
  const i = f.indexOf("pendenciasParaPublicar({");
  assert.ok(i > 0);
  const chamada = f.slice(i, f.indexOf("respostas:", i));
  assert.match(chamada, /fatos:\s*\{\s*\.\.\.portasDoServidor\(fatos\),/, "as portas entram nos fatos do editor");
});
