/*
  CAMPOS-1 — regras da casa estruturadas: migração, formulário e exibição.
  Roda: node --test src/lib/anuncio/regras-casa.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fumoParaSmokingAllowed, horaFalada, linhasRegrasCasa, normalizarRegrasCasa } from "./regras-casa.ts";
import { itensRegrasCasa, linhasBomSaber } from "./resumos-imovel.ts";
import { regrasDaEstadia } from "./regras-estadia.ts";
import type { Property } from "../types.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const imovel = (o: Partial<Property>) => ({ description: "", ...o }) as Property;
const COMPLETA = { silencio: { inicio: "22:00", fim: "08:00" }, fumo: "area_externa", festas: "proibido", visitas: { permitidas: true, ate: "22:00", pernoite: false } };

test("normalizar: aceita o formato, descarta o torto, nada definido = null", () => {
  assert.deepEqual(normalizarRegrasCasa(COMPLETA), COMPLETA);
  assert.equal(normalizarRegrasCasa(null), null);
  assert.equal(normalizarRegrasCasa([]), null);
  assert.equal(normalizarRegrasCasa({}), null);
  assert.equal(normalizarRegrasCasa({ fumo: "às vezes", festas: 1 }), null, "valor fora da lista cai");
  assert.equal(normalizarRegrasCasa({ silencio: { inicio: "22:00" } }), null, "silêncio precisa das duas pontas");
  assert.equal(normalizarRegrasCasa({ silencio: { inicio: "25:00", fim: "08:00" } }), null, "hora inválida");
  assert.equal(normalizarRegrasCasa({ silencio: { inicio: "22:00", fim: "22:00" } }), null, "início = fim não é horário");
  assert.deepEqual(normalizarRegrasCasa({ visitas: { permitidas: false, ate: "22:00", pernoite: true } }), { visitas: { permitidas: false } }, "sem visita, sem horário nem pernoite");
  assert.deepEqual(normalizarRegrasCasa({ visitas: { permitidas: true, ate: "x" } }), { visitas: { permitidas: true } });
});

test("exibição em palavras simples, uma linha por regra definida", () => {
  assert.equal(horaFalada("22:00"), "22h");
  assert.equal(horaFalada("08:00"), "8h");
  assert.equal(horaFalada("22:30"), "22h30");
  assert.deepEqual(linhasRegrasCasa(normalizarRegrasCasa(COMPLETA)).map((l) => l.texto), [
    "Silêncio das 22h às 8h",
    "Não fuma dentro de casa · só na área externa",
    "Festas não são permitidas",
    "Visitas até às 22h · não podem pernoitar",
  ]);
  assert.deepEqual(linhasRegrasCasa({ fumo: "proibido" }).map((l) => l.texto), ["Não é permitido fumar no imóvel"]);
  assert.deepEqual(linhasRegrasCasa({ visitas: { permitidas: false } }).map((l) => l.texto), ["Visitas não são permitidas"]);
  assert.deepEqual(linhasRegrasCasa({ visitas: { permitidas: true, pernoite: true } }).map((l) => l.texto), ["Visitas são permitidas · podem pernoitar"]);
  assert.deepEqual(linhasRegrasCasa(undefined), []);
});

test("folha Regras da casa: fatos de sempre + regras definidas; nada de 'não informado'", () => {
  const antigo = imovel({ maxGuests: 3, petsAllowed: false });
  assert.deepEqual(itensRegrasCasa(antigo).map((i) => i.texto), ["Até 3 pessoas", "Sem pets"], "o print do Daniel continua igual sem regra nova");
  const novo = imovel({ maxGuests: 3, petsAllowed: false, regrasCasa: normalizarRegrasCasa(COMPLETA)! });
  // Asserção alterada (E1454 fatia 1, 12/12): as regras da casa saíram do Bom saber e vivem só no bloco único "Regras da estadia"
  // (regrasDaEstadia); a capacidade já não se repetia (H16) e o resumo de 2 fatos deixou de existir.
  assert.ok(!linhasBomSaber(novo).some((l) => (l.chave as string) === "regras"));
  const regras = regrasDaEstadia(novo);
  assert.deepEqual(regras.map((i) => i.chave).filter((c) => c !== "duracao"), ["pets", "silencio", "fumo", "festas", "visitas"]);
  assert.doesNotMatch(regras.map((r) => r.valor).join(" "), /não informad|não definid/i);
  const soFestas = regrasDaEstadia(imovel({ regrasCasa: { festas: "permitido" } }));
  assert.deepEqual(soFestas.find((r) => r.chave === "festas")?.valor, "Festas e eventos são permitidos");
});

test("fumo estruturado acerta o smoking_allowed antigo; sem fumo, não mexe", () => {
  assert.equal(fumoParaSmokingAllowed({ fumo: "permitido" }), true);
  assert.equal(fumoParaSmokingAllowed({ fumo: "area_externa" }), false);
  assert.equal(fumoParaSmokingAllowed({ fumo: "proibido" }), false);
  assert.equal(fumoParaSmokingAllowed({ festas: "proibido" }), undefined);
  assert.equal(fumoParaSmokingAllowed(null), undefined);
});

test("migração 0233: coluna jsonb objeto, leitura pública, aplicar idempotente e rollback", () => {
  const mig = ler("supabase/migrations/0233_regras_casa.sql");
  assert.match(mig, /add column if not exists regras_casa jsonb/);
  assert.match(mig, /jsonb_typeof\(regras_casa\) = 'object'/);
  assert.match(mig, /grant select \(regras_casa\) on public\.properties to anon, authenticated/);
  const apl = ler("supabase/producao/aplicar-0233.sql");
  assert.match(apl, /^-- [\s\S]*?\nbegin;/);
  assert.match(apl, /commit;\s*$/);
  assert.match(apl, /'20261023000233', '0233_regras_casa'/);
  assert.match(apl, /where not exists/);
  const rb = ler("supabase/producao/rollback/0233_rollback.sql");
  assert.match(rb, /drop column if exists regras_casa/);
  assert.match(rb, /delete from supabase_migrations\.schema_migrations where version = '20261023000233'/);
});

test("formulário e servidor: editor tem o grupo, servidor valida, página lê à parte", () => {
  const editor = ler("src/app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx");
  assert.match(editor, /<RegrasCasaCampos value=\{regrasCasa\}/);
  // E56 + tela 06: cada regra tem o seu toggle; só as ligadas vão.
  assert.match(editor, /regrasCasa: payloadDeRegrasCasa\(regrasCasa\)/);
  const campos = ler("src/components/anuncio/regras-casa-campos.tsx");
  for (const id of ["regras-casa-silencio-inicio", "regras-casa-silencio-fim", "regras-casa-${nome}", "regras-casa-visitas-ate"]) assert.ok(campos.includes(id), id);
  const acoes = ler("src/lib/data/actions.ts");
  assert.match(acoes, /normalizarRegrasCasa\(input\.regrasCasa\)/);
  assert.match(acoes, /\.update\(\{ regras_casa: regras/);
  const dados = ler("src/lib/data/properties.ts");
  assert.match(dados, /select\("regras_casa"\)/);
  // Asserção alterada (E1454 fatia 1, 12/12): a página lê as regras da casa no bloco único "Regras da estadia" (não mais no Bom saber),
  // cada uma com o seu ícone.
  const folha = ler("src/components/property/stay-rules.tsx");
  assert.match(folha, /regrasDaEstadia\(property\)/);
  assert.match(folha, /ICONE\[r\.chave\]/);
});

test("conformidade (mockup cadastro-imovel-06): o Passo 6 do cadastro tem as regras da casa, salvas no rascunho e no anúncio criado", () => {
  const pagina = ler("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  const passo = pagina.slice(pagina.indexOf("{step === ETAPA.regras && ("), pagina.indexOf("{step === ETAPA.descricao &&"));
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 6): o desenho aprovado tem os interruptores "Permite fumar" e "Permite
  // festas"; a convivência (silêncio, visitas, outras regras) fica num grupo fechado, sem repetir o fumo nem as festas.
  assert.match(passo, /<RegrasCasaCampos value=\{regrasCasa\} onChange=\{setRegrasCasa\} omitir=\{\["fumo", "festas"\]\} \/>/, "no Passo 6, sem repetir o fumo nem as festas");
  assert.match(pagina, /regrasCasa: payloadDeRegrasCasa\(regrasCasa\)/, "vai ao publicar");
  assert.match(pagina, /petsRegras, regrasCasa, smokingAllowed/, "entra no rascunho");
  assert.match(pagina, /if \(d\.regrasCasa && typeof d\.regrasCasa === "object"\)/, "volta do rascunho");
  assert.match(pagina, /setRegrasCasa\(formDeRegrasCasa\(p\.regrasCasa\)\)/, "volta do anúncio");
  const acoes = ler("src/lib/data/actions.ts");
  const criar = acoes.slice(acoes.indexOf("export async function createProperty"), acoes.indexOf("export async function updateProperty"));
  assert.match(criar, /normalizarRegrasCasa\(input\.regrasCasa\)[\s\S]*?regras_casa: regras/, "o anúncio criado já grava");
  assert.match(ler("src/components/anuncio/regras-casa-campos.tsx"), /REGRAS_CONVIVENCIA\.map\(\(\{ chave, titulo, descricao \}\) => omitir\.includes\(chave\) \? null :/);
});
