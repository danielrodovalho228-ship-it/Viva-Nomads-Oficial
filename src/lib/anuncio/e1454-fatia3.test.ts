/*
  E1454 fatia 3 (12/12) — "O que tem por perto" ordenado pelo motivo da estadia (mapa anexo à ordem, os 9 motivos reais).
  Regras puras e ligações, com as cercas da adenda:
   • M1 o mapa: cada motivo real com as categorias que sobem; "Outro motivo" sem prioridade;
   • M2 a categoria do mapa de cada lugar sai do tipo/categoria que já existem (farmácia, academia, salão, hospital…);
   • M3 até 3 motivos por ordem de importância: o grupo "Para o seu motivo" vem primeiro (o 1.º motivo antes do 2.º,
     cada um por distância); o resto ("Também por perto") por distância; as distâncias nunca mudam, só a ordem;
     sem motivo, "Prefiro não dizer" ou só "Outro motivo": nada muda (null);
   • M4 a validação do que se guarda: até 3, sem repetir, só chaves reais; saúde (Tratamento médico) só com o
     consentimento expresso marcado (LGPD art. 11); "Prefiro não dizer" é a lista vazia, escolhida;
   • M5 o pedido ao proprietário leva o motivo SÓ quando o morador marca, pedido a pedido (desmarcado por defeito);
     sem a marca, vai sem motivo, e o servidor já não o tira do perfil;
   • M6 o dono vê o motivo (saúde só como "Saúde") e o que importa para quem pede (as categorias do motivo);
   • M7 a migração 0412 com aplicar e rollback; a ação grava só na própria linha, com a regra única.
  Roda: node --test src/lib/anuncio/e1454-fatia3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { MOTIVOS } from "../pedidos/pedidos.ts";
import { fonteSemComentarios as semComentarios } from "../fonte-sem-comentarios.ts";
import {
  CATEGORIAS_DO_MOTIVO,
  MAX_MOTIVOS,
  ROTULO_MAPA,
  categoriaDoMapa,
  motivoDoPedido,
  motivosGuardados,
  oQueImportaParaDono,
  ordenarPertoPorMotivos,
  rotuloDosMotivos,
  validarMotivosEstadia,
  ERRO_SEM_CONSENTIMENTO,
} from "./perto-motivo.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

type Item = { categoria: string; tipo: string | null; nome: string; distanciaM: number };
const it = (nome: string, categoria: string, tipo: string | null, distanciaM: number): Item => ({ nome, categoria, tipo, distanciaM });

// O cenário do mockup ("Perto por motivo: saúde / família"): mesmo imóvel, mesmas distâncias.
const PERTO: Item[] = [
  it("Ponto de ônibus", "transporte", "onibus", 250),
  it("Supermercado", "mercado", "mercado", 350),
  it("Farmácia", "saude", "farmacia", 400),
  it("Academia", "saude", "academia", 500),
  it("Hospital", "saude", "hospital", 900),
  it("Escola", "educacao", "escola", 1100),
  it("Coworking", "trabalho", "coworking", 1300),
];
const nomes = (l: Item[]) => l.map((i) => i.nome);

test("M1: o mapa dos 9 motivos reais (nomes do código) e as categorias de cada um", () => {
  assert.deepEqual(Object.keys(CATEGORIAS_DO_MOTIVO).sort(), MOTIVOS.map((m) => m.key).sort());
  const rot = (k: keyof typeof CATEGORIAS_DO_MOTIVO) => CATEGORIAS_DO_MOTIVO[k].map((c) => ROTULO_MAPA[c]);
  assert.deepEqual(rot("trabalho_remoto"), ["Trabalho e serviços", "Academia e esporte", "Comer e beber", "Transporte"]);
  assert.deepEqual(rot("tratamento_medico"), ["Saúde", "Farmácia", "Transporte", "Mercado"]);
  assert.deepEqual(rot("relocacao_corporativa"), ["Trabalho e serviços", "Transporte", "Educação", "Mercado"]);
  assert.deepEqual(rot("intercambio_pos"), ["Educação", "Transporte", "Mercado", "Trabalho e serviços"]);
  assert.deepEqual(rot("reforma_transicao"), ["Mercado", "Educação", "Farmácia", "Transporte"]);
  assert.deepEqual(rot("mudanca_familiar"), ["Educação", "Mercado", "Lazer", "Saúde"]);
  assert.deepEqual(rot("aposentadoria_lifestyle"), ["Saúde", "Farmácia", "Lazer", "Mercado"]);
  assert.deepEqual(rot("viagem_longa"), ["Lazer", "Comer e beber", "Academia e esporte", "Beleza"]);
  assert.deepEqual(rot("outro"), []);
  assert.equal(MAX_MOTIVOS, 3);
});

test("M2: a categoria do mapa sai do tipo (e da categoria, para o lugar sem tipo)", () => {
  assert.equal(categoriaDoMapa(it("Drogasil", "saude", "farmacia", 1)), "farmacia");
  assert.equal(categoriaDoMapa(it("Drogaria São Paulo", "saude", null, 1)), "farmacia", "manual sem tipo, nome de farmácia");
  assert.equal(categoriaDoMapa(it("Hospital", "saude", "hospital", 1)), "saude");
  assert.equal(categoriaDoMapa(it("Clínica", "saude", null, 1)), "saude");
  assert.equal(categoriaDoMapa(it("Academia", "saude", "academia", 1)), "academia", "academia gravada em saúde antes do E1434");
  assert.equal(categoriaDoMapa(it("Academia", "bem_estar", "academia", 1)), "academia");
  assert.equal(categoriaDoMapa(it("Salão", "bem_estar", "salao", 1)), "beleza");
  assert.equal(categoriaDoMapa(it("Escola", "educacao", "escola", 1)), "educacao");
  assert.equal(categoriaDoMapa(it("Padaria", "mercado", "padaria", 1)), "mercado");
  assert.equal(categoriaDoMapa(it("Café", "comer_beber", "cafe", 1)), "comer_beber");
  assert.equal(categoriaDoMapa(it("Banco", "trabalho", "banco", 1)), "trabalho");
  assert.equal(categoriaDoMapa(it("Terminal", "transporte", "terminal", 1)), "transporte");
  assert.equal(categoriaDoMapa(it("Parque", "lazer", "parque", 1)), "lazer");
  assert.equal(categoriaDoMapa(it("?", "outra_coisa", null, 1)), null);
});

test("M3: saúde — Farmácia e Hospital sobem (por distância); o resto por distância; as distâncias não mudam", () => {
  const r = ordenarPertoPorMotivos(PERTO, ["tratamento_medico"])!;
  // Mapa: Saúde · Farmácia · Transporte · Mercado — todas sobem; dentro do grupo, por distância.
  assert.deepEqual(nomes(r.doMotivo), ["Ponto de ônibus", "Supermercado", "Farmácia", "Hospital"]);
  assert.deepEqual(nomes(r.tambem), ["Academia", "Escola", "Coworking"]);
  assert.deepEqual([...r.doMotivo, ...r.tambem].map((i) => i.distanciaM).sort((a, b) => a - b), PERTO.map((i) => i.distanciaM));
});

test("M3: família — Mercado, Escola (e Saúde) sobem; mesmo imóvel, mesmas distâncias", () => {
  const r = ordenarPertoPorMotivos(PERTO, ["mudanca_familiar"])!;
  assert.deepEqual(nomes(r.doMotivo), ["Supermercado", "Hospital", "Escola"]);
  assert.deepEqual(nomes(r.tambem), ["Ponto de ônibus", "Farmácia", "Academia", "Coworking"]);
});

test("M3: até 3 motivos, por ordem de importância — o 1.º motivo antes do 2.º, cada um por distância", () => {
  // 1.º Intercâmbio (Educação · Transporte · Mercado · Trabalho), 2.º Viagem longa (Lazer · Comer · Academia · Beleza).
  const r = ordenarPertoPorMotivos(PERTO, ["intercambio_pos", "viagem_longa"])!;
  assert.deepEqual(nomes(r.doMotivo), ["Ponto de ônibus", "Supermercado", "Escola", "Coworking", "Academia"]);
  assert.deepEqual(nomes(r.tambem), ["Farmácia", "Hospital"]);
  // A ordem dos motivos importa: o mesmo par ao contrário põe a Academia (Viagem longa) primeiro.
  const inv = ordenarPertoPorMotivos(PERTO, ["viagem_longa", "intercambio_pos"])!;
  assert.equal(inv.doMotivo[0].nome, "Academia");
  // Categoria partilhada: fica com o motivo MAIS importante (Transporte e Trabalho são do 1.º, Intercâmbio).
  const partilha = ordenarPertoPorMotivos(PERTO, ["intercambio_pos", "trabalho_remoto"])!;
  assert.deepEqual(nomes(partilha.doMotivo), ["Ponto de ônibus", "Supermercado", "Escola", "Coworking", "Academia"]);
  // Um 4.º motivo não conta.
  const quatro = ordenarPertoPorMotivos(PERTO, ["outro", "outro", "outro", "tratamento_medico"]);
  assert.equal(quatro, null);
});

test("M3: sem motivo, 'Prefiro não dizer' (lista vazia) ou só 'Outro motivo' — nada muda (null)", () => {
  assert.equal(ordenarPertoPorMotivos(PERTO, null), null);
  assert.equal(ordenarPertoPorMotivos(PERTO, []), null);
  assert.equal(ordenarPertoPorMotivos(PERTO, ["outro"]), null);
  assert.equal(ordenarPertoPorMotivos(PERTO, ["inventado"]), null);
  // Motivo sem nenhum lugar das suas categorias: também nada muda (sem grupo vazio).
  assert.equal(ordenarPertoPorMotivos([it("Parque", "lazer", "parque", 100)], ["tratamento_medico"]), null);
});

test("M4: guardar — até 3, sem repetir, só chaves reais; 'Prefiro não dizer' é a lista vazia", () => {
  assert.deepEqual(validarMotivosEstadia({ motivos: ["trabalho_remoto"], consentimentoSaude: false }), {
    ok: true,
    valor: { motivos_estadia: ["trabalho_remoto"], motivo_estadia: "trabalho_remoto", saude: false },
  });
  assert.deepEqual(validarMotivosEstadia({ motivos: [], consentimentoSaude: false }), {
    ok: true,
    valor: { motivos_estadia: [], motivo_estadia: null, saude: false },
  });
  assert.equal(validarMotivosEstadia({ motivos: ["a", "b", "c", "d"], consentimentoSaude: false }).ok, false);
  assert.equal(validarMotivosEstadia({ motivos: ["trabalho_remoto", "viagem_longa", "outro", "intercambio_pos"], consentimentoSaude: false }).ok, false);
  assert.equal(validarMotivosEstadia({ motivos: ["viagem_longa", "viagem_longa"], consentimentoSaude: false }).ok, false);
  assert.equal(validarMotivosEstadia({ motivos: ["diagnostico"], consentimentoSaude: false }).ok, false);
  assert.equal(validarMotivosEstadia({ motivos: "trabalho_remoto", consentimentoSaude: false }).ok, false);
  const tres = validarMotivosEstadia({ motivos: ["viagem_longa", "trabalho_remoto", "outro"], consentimentoSaude: false });
  assert.ok(tres.ok && tres.valor.motivo_estadia === "viagem_longa", "o 1.º é o motivo principal (pré-preenche o pedido)");
});

test("M4: saúde é dado sensível — só com o consentimento expresso marcado (true, nada de 'on' nem 1)", () => {
  assert.deepEqual(validarMotivosEstadia({ motivos: ["tratamento_medico"], consentimentoSaude: false }), { ok: false, erro: ERRO_SEM_CONSENTIMENTO });
  assert.deepEqual(validarMotivosEstadia({ motivos: ["viagem_longa", "tratamento_medico"], consentimentoSaude: "on" }), { ok: false, erro: ERRO_SEM_CONSENTIMENTO });
  assert.equal(validarMotivosEstadia({ motivos: ["tratamento_medico"], consentimentoSaude: 1 }).ok, false);
  assert.deepEqual(validarMotivosEstadia({ motivos: ["tratamento_medico"], consentimentoSaude: true }), {
    ok: true,
    valor: { motivos_estadia: ["tratamento_medico"], motivo_estadia: "tratamento_medico", saude: true },
  });
  // Sem saúde, o consentimento não fica guardado (tirar a saúde é tirar o consentimento).
  const sem = validarMotivosEstadia({ motivos: ["viagem_longa"], consentimentoSaude: true });
  assert.ok(sem.ok && sem.valor.saude === false);
});

test("M4: o que se lê do perfil — saúde sem consentimento guardado não ordena nada", () => {
  assert.deepEqual(motivosGuardados({ motivos_estadia: ["tratamento_medico", "viagem_longa"], motivo_saude_consentido_em: null, motivo_estadia: null }), ["viagem_longa"]);
  assert.deepEqual(motivosGuardados({ motivos_estadia: ["tratamento_medico"], motivo_saude_consentido_em: "2026-12-12T10:00:00Z", motivo_estadia: null }), ["tratamento_medico"]);
  assert.deepEqual(motivosGuardados({ motivos_estadia: [], motivo_saude_consentido_em: null, motivo_estadia: "viagem_longa" }), [], "Prefiro não dizer vence o motivo antigo");
  assert.deepEqual(motivosGuardados({ motivos_estadia: null, motivo_saude_consentido_em: null, motivo_estadia: "viagem_longa" }), ["viagem_longa"], "o motivo antigo (0141) vale até haver lista");
  assert.deepEqual(motivosGuardados({ motivos_estadia: null, motivo_saude_consentido_em: null, motivo_estadia: "tratamento_medico" }), [], "saúde antiga sem consentimento");
  assert.equal(motivosGuardados({ motivos_estadia: null, motivo_saude_consentido_em: null, motivo_estadia: null }), null, "nunca respondeu");
  assert.equal(motivosGuardados(null), null);
});

test("M3: o rótulo do bloco — os motivos em linguagem pública; vazio = Prefiro não dizer", () => {
  assert.equal(rotuloDosMotivos(["tratamento_medico"]), "Tratamento de saúde");
  assert.equal(rotuloDosMotivos(["trabalho_remoto", "viagem_longa"]), "Trabalho remoto, Viagem longa");
  assert.equal(rotuloDosMotivos([]), "Prefiro não dizer");
  assert.equal(rotuloDosMotivos(null), "");
  assert.equal(rotuloDosMotivos(["viagem_longa", "viagem_longa"]), "Viagem longa", "o mesmo motivo conta uma vez");
});

test("M5: o pedido leva o motivo SÓ com a marca do morador (true); sem ela, vai sem motivo", () => {
  assert.equal(motivoDoPedido("viagem_longa", true), "viagem_longa");
  assert.equal(motivoDoPedido("viagem_longa", false), null);
  assert.equal(motivoDoPedido("viagem_longa", undefined), null);
  assert.equal(motivoDoPedido("viagem_longa", "true"), null);
  assert.equal(motivoDoPedido("inventado", true), null);
  assert.equal(motivoDoPedido("", true), null);
});

test("M6: o dono vê o que importa para quem pede — as categorias do motivo (até 3), nunca diagnóstico", () => {
  assert.deepEqual(oQueImportaParaDono("tratamento_medico"), ["Saúde", "Farmácia", "Transporte"]);
  assert.deepEqual(oQueImportaParaDono("mudanca_familiar"), ["Educação", "Mercado", "Lazer"]);
  assert.deepEqual(oQueImportaParaDono("outro"), []);
  assert.deepEqual(oQueImportaParaDono(null), []);
  assert.deepEqual(oQueImportaParaDono("inventado"), []);
});

test("M5: servidor — a candidatura leva o motivo só com a marca; acabou a leitura do motivo do perfil", () => {
  const a = semComentarios(ler("src/lib/data/actions.ts"));
  const corpo = a.slice(a.indexOf("export async function requestLead"), a.indexOf("const campos = camposDaCandidatura"));
  assert.match(corpo, /motivoDoPedido\(motivoEstadia, enviarMotivo\)/);
  assert.doesNotMatch(corpo, /select\("motivo_estadia"\)/, "o servidor não tira o motivo do perfil para o pedido");
});

test("M5: tela — a marca 'Enviar o meu motivo' começa desmarcada e só ela manda o motivo", () => {
  // Asserção alterada (fatia 2 da página nova do anúncio, 17/12): o pedido saiu da property-detail.tsx para a peça partilhada
  // components/property/pedido-no-anuncio.tsx, tal e qual; a trava lê as duas.
  const p = semComentarios((ler("src/app/(public)/imoveis/[id]/property-detail.tsx") + "\n" + ler("src/components/property/pedido-no-anuncio.tsx")));
  assert.match(p, /const \[enviarMotivo, setEnviarMotivo\] = useState\(false\)/);
  assert.match(p, /data-testid="candidatura-enviar-motivo"/);
  assert.match(p, /type="checkbox"[\s\S]{0,200}checked=\{enviarMotivo\}/);
  assert.match(p, /kind === "candidatura" && enviarMotivo \? motivoEstadia : undefined/);
  // O pedido de moradia (pedidos/novo) também deixa de vir com o motivo marcado: nada pré-preenchido.
  const n = semComentarios(ler("src/app/(public)/pedidos/novo/page.tsx"));
  assert.doesNotMatch(n, /setMotivo\(\(atual\) => atual \|\| d\.motivoEstadia\)/);
  assert.doesNotMatch(n, /ultimoMotivoParaPedido\(/);
});

test("M6: o dono vê 'O que importa' no pedido que recebe", () => {
  const l = semComentarios(ler("src/lib/data/leads.ts"));
  assert.match(l, /const cats = oQueImportaParaDono\(m\.motivo_estadia\);\s*if \(cats\.length\) importa\.set\(m\.id, cats\);/);
  assert.match(l, /oQueImporta: importa\.get\(r\.id\)/);
  const pg = semComentarios(ler("src/app/(dashboard)/dashboard/leads/[id]/page.tsx"));
  assert.match(pg, /data-testid="lead-o-que-importa"/);
});

// Asserção alterada (ordem do Gerente, 12/12/2026): a migração passa de 0407 a 0412 (a 0407 fica com o #4664, chamados).
test("M7: migração 0412 — lista de até 3 chaves reais, consentimento de saúde obrigatório, grant só das colunas", () => {
  const m = ler("supabase/migrations/0412_motivos_estadia_perfil_e1454.sql");
  assert.match(m, /add column if not exists motivos_estadia text\[\]/i);
  assert.match(m, /add column if not exists motivo_saude_consentido_em timestamptz/i);
  assert.match(m, /cardinality\(motivos_estadia\) <= 3/i);
  for (const k of MOTIVOS.map((x) => x.key)) assert.match(m, new RegExp(`'${k}'`));
  assert.match(m, /'tratamento_medico' = any\(motivos_estadia\)[\s\S]{0,80}motivo_saude_consentido_em is not null/i);
  assert.match(m, /grant update \(motivos_estadia, motivo_saude_consentido_em\) on public\.profiles to authenticated/i);
  assert.doesNotMatch(m, /\bupdate\s+public\.profiles\b/i, "não regrava linhas");
  const ap = ler("supabase/producao/aplicar-0412.sql").replace(/--[^\n]*/g, "");
  assert.match(ap.trim(), /^begin;[\s\S]*commit;$/);
  assert.match(ap, /add column if not exists motivos_estadia text\[\]/i);
  assert.match(ap, /insert into supabase_migrations\.schema_migrations \(version, name\)\s+select '20261212000412', '0412_motivos_estadia_perfil_e1454'\s+where not exists/);
  assert.ok(existsSync(new URL("../../../supabase/producao/rollback/0412_rollback.sql", import.meta.url)));
  assert.match(ler("supabase/producao/rollback/0412_rollback.sql"), /drop column if exists motivos_estadia/i);
});

test("M7: a ação grava só na própria linha, com a regra única (validarMotivosEstadia)", () => {
  const a = semComentarios(ler("src/lib/data/perfil-actions.ts"));
  const corpo = a.slice(a.indexOf("export async function salvarMotivosEstadia"));
  assert.match(corpo, /validarMotivosEstadia\(input\)/);
  assert.match(corpo, /motivo_saude_consentido_em: v\.saude \?/);
  assert.match(corpo, /\.eq\("id", user\.id\)/);
  assert.match(a, /export async function lerMeusMotivos/);
  assert.match(a, /motivosGuardados\(/);
});
