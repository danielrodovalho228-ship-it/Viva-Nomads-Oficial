/*
  CADASTRO-MOLDURA (E89): o assistente sai da casca do painel — topo mínimo (logo sem link + "Precisa de ajuda?" + "Sair"),
  sem lateral, topo do painel, barra inferior nem "Fale com a Viva"; o rodapé é do fluxo, igual nos 10 passos
  ("Passo N de 10" + barra + Voltar + um só primário, "Publicar anúncio" no Passo 10). Sem botão "Salvar".
  Roda: node --test src/lib/anuncio/assistente-moldura.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isFlowRoute } from "../nav-mobile.ts";
import { fonteSemComentarios as semComentario } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const pagina = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
const revisar = semComentario(ler("app/(dashboard)/dashboard/imoveis/novo/etapa-revisar.tsx"));
const moldura = ler("components/layout/moldura-assistente.tsx");
const rodape = ler("app/(dashboard)/dashboard/imoveis/novo/rodape-assistente.tsx");

test("a casca do painel dá lugar à moldura do assistente, depois dos hooks e antes da lateral e do topo do painel", () => {
  const shell = ler("components/layout/dashboard-shell.tsx");
  assert.match(shell, /if \(ehAssistenteCadastro\(pathname\)\) return <MolduraAssistente>\{children\}<\/MolduraAssistente>;/);
  assert.ok(shell.indexOf("ehAssistenteCadastro(pathname)") < shell.indexOf("<aside"));
  assert.match(moldura, /export const ehAssistenteCadastro = \(pathname: string\) => pathname === "\/dashboard\/imoveis\/novo";/);
  assert.doesNotMatch(moldura, /Menu|PapelAtivo|MobileTabBar|aside/);
  assert.ok(isFlowRoute("/dashboard/imoveis/novo"), "a barra inferior não volta no assistente");
  // A proteção de login e de papel continua a do grupo (dashboard): a troca é dentro do layout dele.
  assert.match(ler("app/(dashboard)/layout.tsx"), /DashboardShell/);
});

test("topo mínimo: logo sem link, 'Precisa de ajuda?' e 'Sair' para Meus imóveis com a linha do rascunho salvo", () => {
  assert.match(moldura, /<Logo href=\{null\}[^>]*\/>/);
  assert.match(ler("components/ui/logo.tsx"), /if \(href === null\)/);
  assert.match(moldura, /href="\/ajuda"[\s\S]*?data-testid="assistente-ajuda"[\s\S]*?Precisa de ajuda\?/);
  assert.match(moldura, /export const HREF_SAIR_ASSISTENTE = "\/dashboard\/imoveis\?saiu=assistente";/);
  assert.match(moldura, /export const TEXTO_RASCUNHO_SALVO = "Seu rascunho fica salvo\.";/);
  assert.match(moldura, /href=\{HREF_SAIR_ASSISTENTE\}[\s\S]*?data-testid="assistente-sair"/);
  const meus = ler("app/(dashboard)/dashboard/imoveis/page.tsx");
  assert.match(meus, /\(await searchParams\)\.saiu === "assistente"/);
  assert.match(meus, /data-testid="rascunho-fica-salvo"[\s\S]*?\{TEXTO_RASCUNHO_SALVO\}/);
});

test("sem 'Fale com a Viva' flutuante no assistente (a ajuda é o link do topo)", () => {
  const linha = ler("components/ajuda/viva-chat.tsx").split("\n").find((l) => l.includes("const ESCONDER")) ?? "";
  assert.match(linha, /"\/dashboard\/imoveis\/novo"/);
});

// E1328 (Cadastro v2, etapa C), mudança declarada: os passos usam o rodapé da moldura nova (RodapeCadastro, o mesmo do
// protótipo aprovado) — barra do passo N/10, "Voltar" e "Guardado há 2 s" à esquerda, um só primário à direita. O
// "N de 10 · Nome" sobe para a barra do topo. A Qualificação segue no RodapeAssistente (E194).
const rodapeV2 = ler("components/cadastro-v2/rodape-cadastro.tsx");
test("rodapé do fluxo: barra do passo, Voltar (passos 2–10) e um só primário (Continuar; Publicar anúncio no 10)", () => {
  // Asserção alterada (E1436 fatia 1, 11/12): como no mockup e1436, a revisão (Passo 10) não tem Voltar.
  assert.match(pagina, /<RodapeCadastro\s+n=\{pos \+ 1\}\s+total=\{ORDEM_ETAPAS\.length\}\s+(\/\/[^\n]*\n\s*)*voltar=\{pos > 0 && pos < ULTIMA_ETAPA \? \{ onClick: voltarEtapa \} : null\}/);
  const prim = pagina.slice(pagina.indexOf("<RodapeCadastro"), pagina.indexOf("{/* E193:"));
  // E135: o Continuar reflete o passo (data-pendente quando falta algo) e continua dizendo o que falta ao clicar.
  assert.match(prim, /pos < ULTIMA_ETAPA \? \(\s*<Button[\s\S]*?onClick=\{avancarEtapa\}[\s\S]*?data-pendente=\{faltaNoPasso\.length > 0 \? "1" : undefined\}[\s\S]*?data-testid="cadastro-continuar"/);
  // E133: no Passo 2 o "Continuar" fica desabilitado de verdade só com foto sinalizada.
  assert.match(prim, /disabled=\{step === ETAPA\.fotos && fotosBloqueiamAvanco\(passoFotos\)\}/);
  // Asserção alterada (etapa 10: um só botão de guardar, "Salvar e sair"; o principal continua "Publicar anúncio", 11/12).
  assert.match(prim, /\{publishing \? "Salvando\.\.\." : "Publicar anúncio"\}/);
  assert.doesNotMatch(prim, /Salvar alterações/);
  assert.match(prim, /data-testid="publicar-anuncio"/);
  assert.equal((pagina.match(/data-testid="cadastro-continuar"/g) ?? []).length, 1, "um Continuar só, o do rodapé");
  assert.match(rodapeV2, /role="progressbar" aria-label="Progresso do cadastro"/);
  assert.match(rodapeV2, /vn-rodape-fluxo fixed inset-x-0/, "fixo na largura toda");
  assert.match(ler("app/globals.css"), /\.vn-rodape-fluxo \{\s*bottom: 0;/, "encosta no fim da tela (E107: sem barra de fotos)");
  // Asserção alterada (E1436 fatia 1, 11/12): com a faixa "Guardado automaticamente" o espaçador cresce.
  assert.match(rodapeV2, /aria-hidden className=\{p\.faixa \? "h-40" : "h-32"\} data-testid="assistente-rodape-espaco"/, "o espaçador reserva o lugar do rodapé");
  assert.doesNotMatch(pagina, /Cancelar e voltar|<CabecalhoPassos/);
  assert.match(rodape, /\{p\.texto \?\? textoPasso\(p\.pos, p\.total\)\}/, "a Qualificação segue com o seu rodapé");
});

test("sem botão 'Salvar' no cadastro novo: o rascunho salva sozinho ('Guardado há 2 s'); um Publicar só por tela (E251)", () => {
  // E1328 (etapa C), mudança declarada: "Salvo às HH:MM" passa a "Guardado há N s" no rodapé (a contar); depois de
  // uma hora, "Guardado às HH:MM" (a hora da última gravação, E614).
  assert.match(pagina, /<GuardadoHa key=\{salvoEmMs\} desde=\{salvoEmMs\} hora=\{savedAt \|\| null\} \/>/);
  assert.match(pagina, /setSalvoEmMs\(Date\.now\(\)\)/);
  assert.match(pagina, /setSalvoEmMs\(Date\.parse\(d\.salvoEm as string\)\)/, "E614: retomado, conta da última gravação");
  assert.doesNotMatch(revisar, /Salvar como rascunho|function BotaoPublicar/);
  // E251: um Publicar só por tela.
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10): como no protótipo aprovado, o "Publicar anúncio" mora no rodapé em
  // todas as larguras (a coluna da prévia volta a ser só a prévia); a Revisão não tem outro.
  assert.equal((pagina.match(/data-testid="publicar-anuncio"/g) ?? []).length, 1);
  assert.doesNotMatch(revisar, /publicar-anuncio|telaLarga/);
  assert.doesNotMatch(pagina, /telaLarga/);
  // Asserção alterada (etapa 10: os dois botões de guardar passam a um só, "Salvar e sair", no rascunho e na edição, 11/12).
  assert.match(revisar, /<Button variant="outline" onClick=\{\(\) => p\.publish\(true\)\}[^>]*data-testid="revisao-salvar-e-sair">\s*\{SALVAR_E_SAIR\}/);
});
