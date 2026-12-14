import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { criterioDoItemNoCadastro, TEXTO_ESSENCIAL_DECLARADO } from "../niveis/cadastro-passo5.ts";
import { itemNivel } from "../../config/niveis.ts";
import { contadorEssenciais, essenciaisMarcados, ESSENCIAIS_TRABALHO, OPCIONAIS_TRABALHO } from "./sugestoes-cadastro.ts";
import { buscaNaoRespondeu } from "./proximidades.ts";

/*
  Passo 5 do cadastro — levantamento do Daniel, 25/10 (E141–E146 + o subtítulo da internet do E151).
*/
const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const PAGINA = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
const NIVEL = ler("components/niveis/nivel-cadastro.tsx");

test("E141 — o Essencial é declarado e publica sem foto; a foto só sobe o nível, numa cobrança só", () => {
  // E259 (7): sem contradizer o mínimo de 8 fotos do Passo 2.
  assert.match(TEXTO_ESSENCIAL_DECLARADO, /não pede foto de cada item/);
  assert.match(TEXTO_ESSENCIAL_DECLARADO, /8 fotos do anúncio/);
  assert.doesNotMatch(TEXTO_ESSENCIAL_DECLARADO, /sem foto nenhuma/);
  assert.match(NIVEL, /data-testid="nivel-cadastro-declarado"/);
  assert.match(NIVEL, /· opcional/);
  assert.doesNotMatch(PAGINA, /AlertaFaltaFoto|deteccaoLigada/);
});

test("E142 — a detecção é o primeiro bloco do Passo 5 (visível na chegada, sem rolar)", () => {
  const passo = PAGINA.slice(PAGINA.indexOf("{step === ETAPA.comodidades && ("), PAGINA.indexOf("{step === ETAPA.regras && ("));
  // MUDANÇA DECLARADA (E1328, etapa D — regra W-1 do coordenador, 06/12): as sugestões das fotos pertencem ao Passo 2 e
  // mudam para lá quando ele for construído; até lá ficam no FIM da 5.3, depois dos extras e dos grupos fechados. O nível
  // é um dos grupos fechados da 5.3 (opcional), e continua a ler o padrão mínimo.
  // Asserção alterada (E1436 fatia central, 13/12: o Passo 4 é uma tela só, na ordem do mockup e1436): as comodidades vêm antes dos grupos fechados; o nível,
  // aberto, fica na secção v2-parte-3.
  const parte3 = passo.slice(passo.indexOf('data-testid="v2-parte-3"'));
  assert.ok(passo.indexOf("<ExtrasVista") > 0 && passo.indexOf("<GruposFechados") > passo.indexOf("<ExtrasVista"), "os extras e depois os grupos fechados");
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 2): o Passo 2 foi construído; a detecção mudou para lá (grupo aberto "O que
  // achamos nas fotos") e o Passo 5 lê a lista gravada para o nível e as comodidades achadas.
  assert.equal(passo.indexOf("<SugestoesDasFotos"), -1, "a detecção saiu do Passo 5");
  const fotos = PAGINA.slice(PAGINA.indexOf("{step === ETAPA.fotos && ("), PAGINA.indexOf("{step === ETAPA.detalhes && ("));
  // W-3 (decisão do #4425): a lista da leitura das fotos, por marcar, vem por cima do bloco da detecção.
  assert.match(fotos, /sugestoes=\{[\s\S]{0,600}<SugeridasDaFotoVista[\s\S]{0,900}<SugestoesDasFotos/);
  assert.match(PAGINA, /if \(step !== ETAPA\.comodidades \|\| !imovelId\) return;[\s\S]{0,80}listarSugestoesFotos\(imovelId\)/);
  // Asserção alterada (E1436 fatia central, 13/12: o Passo 4 é uma tela só, na ordem do mockup e1436): o nível já não é grupo fechado; está aberto.
  assert.match(parte3, /data-testid="passo4-nivel">[\s\S]{0,400}<NivelNoCadastro propertyId=\{imovelId\} conforto=\{conforto\}/);
});

test("E143 — ruído e extras dentro do passo, com toggles; nenhum link para a página antiga", () => {
  assert.doesNotMatch(NIVEL, /\/dashboard\/imoveis\/\$\{propertyId\}\/nivel/);
  assert.match(NIVEL, /<BlocoOpcional\s+id="nivel-ruido"/);
  assert.match(NIVEL, /<BlocoOpcional\s+id="nivel-extras"/);
  assert.match(NIVEL, /<Ruido propertyId=\{propertyId\}/);
  assert.match(NIVEL, /<Extras propertyId=\{propertyId\}/);
  // A página do nível continua usando os mesmos componentes (sem cópia).
  assert.match(ler("app/(dashboard)/dashboard/imoveis/[id]/nivel/form-nivel.tsx"), /from "@\/components\/niveis\/ruido-extras"/);
});

test("E144 — um caminho por vez: com o QR aberto, o botão de fotografar sai", () => {
  const cam = ler("components/niveis/camera-prova.tsx");
  assert.match(cam, /\{!\(aberto && !celular && modo\) && \(\s*<Button/);
});

test("E145 — 'não respondeu' é diferente de 'não há lugares'; lista vazia guardada busca de novo", () => {
  assert.equal(buscaNaoRespondeu("sem_ponto"), true);
  assert.equal(buscaNaoRespondeu("limite"), true);
  assert.equal(buscaNaoRespondeu("erro"), true);
  assert.equal(buscaNaoRespondeu("sem_lugares"), false);
  assert.equal(buscaNaoRespondeu("osm"), false);
  assert.equal(buscaNaoRespondeu(null), false);
  assert.match(PAGINA, /if \(Array\.isArray\(d\.proxOsm\) && d\.proxOsm\.length > 0\) \{/);
  const blocos = ler("components/anuncio/blocos-cadastro.tsx");
  assert.match(blocos, /data-testid="proximidades-tentar"/);
  assert.doesNotMatch(blocos, /variant="secondary" size="sm" onClick=\{\(\) => setAdicionando\(true\)\}/, "o manual não é botão");
});

test("E146 — o contador conta só os essenciais marcados, chip a chip", () => {
  const todos = Object.fromEntries([...ESSENCIAIS_TRABALHO, ...OPCIONAIS_TRABALHO].map((i) => [i.chave, true]));
  assert.equal(essenciaisMarcados(todos), 4);
  const tres = { home_office: true, mesa_trabalho: true, cadeira_ergonomica: true, ambiente_silencioso: true, iluminacao_boa: true };
  assert.equal(contadorEssenciais(tres), "3 de 4 itens essenciais");
  assert.equal(contadorEssenciais({ internet_fibra: false, home_office: true }), "1 de 4 itens essenciais");
});

test("E151 — o subtítulo do item não repete o título (internet medida no quarto principal)", () => {
  const internet = itemNivel("internet_medida_quarto");
  assert.equal(criterioDoItemNoCadastro(internet), null);
  assert.equal(criterioDoItemNoCadastro({ rotulo: "Ar-condicionado no quarto", criterio: "Ar-condicionado no quarto", prova: "foto" }), null);
  assert.equal(criterioDoItemNoCadastro({ rotulo: "Micro-ondas", criterio: "Funcionando, na cozinha.", prova: "foto" }), "Funcionando, na cozinha.");
});

test("E143 (decisão do Muse) — mapa do nível por contexto; captura e avaliador ficam na página antiga", async () => {
  const { destinoNivel, rotuloVoltaNivel } = await import("../niveis/destino-nivel.ts");
  assert.equal(destinoNivel("p1", "draft"), "/dashboard/imoveis/novo?draft=p1&etapa=comodidades#nivel-cadastro");
  for (const st of ["active", "paused", "pending", null, undefined]) assert.equal(destinoNivel("p1", st), "/dashboard/imoveis/p1/editar#secao-nivel");
  assert.equal(rotuloVoltaNivel("draft"), "Voltar ao cadastro do anúncio");
  assert.equal(rotuloVoltaNivel("active"), "Voltar à edição do anúncio");
  // Entradas que seguem o mapa.
  assert.match(ler("lib/niveis/avisos.ts"), /pushUrl: destinoNivel\(propertyId, p\.status/);
  assert.match(ler("lib/painel/decisoes.ts"), /href: destinoNivel\(f\.propertyId, f\.status\)/);
  assert.match(ler("app/(dashboard)/dashboard/imoveis/[id]/desempenho/page.tsx"), /href=\{destinoNivel\(p\.id, p\.status\)\}/);
  assert.match(ler("app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx"), /testid="secao-nivel" ancora=\{ANCORA_NIVEL_EDICAO\}/);
  // Captura (QR) e avaliador intocados: continuam na página antiga.
  const prova = ler("lib/niveis/prova-camera.ts");
  assert.match(prova, /return `\/dashboard\/imoveis\/\$\{propertyId\}\/nivel\?fotografar=/);
  assert.match(ler("lib/vistoria/servidor.ts"), /rotaDono = \(propertyId: string\) => `\/dashboard\/imoveis\/\$\{propertyId\}\/nivel#avaliacao`/);
  // Depois da captura, o caminho de volta ao destino do caso.
  assert.match(ler("app/(dashboard)/dashboard/imoveis/[id]/nivel/page.tsx"), /data-testid="nivel-captura-voltar"/);
});
