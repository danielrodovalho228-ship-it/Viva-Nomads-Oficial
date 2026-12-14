/*
  E1328, etapa D — Passo 2 (Fotos): a LIGAÇÃO do assistente real à vista do protótipo (FotosVista), lida na fonte.
  A fidelidade de píxel e texto é da t2296 (laboratório); aqui fica o que a captura não mostra:
  - W-1: o que trava o "Continuar" fica junto da grelha (a foto sinalizada, a trava que não é a contagem); o resto em
    grupos fechados, que só abrem sozinhos com algo à espera (sugestões, aviso de qualidade, vídeo sinalizado, falha da IA).
  - E133/E164: a sinalizada vai marcada para a grelha (data-nao-imovel, nunca o selo "Capa"); "Usar como capa" não aparece
    para ela; confirmada, o passo diz isso.
  - O envio é o de sempre (useEnvioFotos): o botão, o campo escondido e os arquivos soltos na grelha.
  Roda: node --test src/lib/cadastro-v2/e1328-etapa-d-passo2-fiacao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ETAPA = readFileSync("src/app/(dashboard)/dashboard/imoveis/novo/etapa-fotos.tsx", "utf8");
const PAGINA = readFileSync("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx", "utf8");

test("a grelha é a FotosVista, com as fotos do rascunho marcadas (E133) e o envio de sempre", () => {
  assert.match(ETAPA, /<FotosVista\s/);
  assert.match(ETAPA, /fotos=\{photos\.map\(\(x\) => \(\{ id: x\.id, url: x\.url, naoImovel: conteudoPendente\(x\.conteudo\) \}\)\)\}/);
  assert.match(ETAPA, /aoSoltarArquivos=\{\(a\) => void envio\.enviar\(a\)\}/);
  assert.match(ETAPA, /aoAdicionar=\{\(\) => inputRef\.current\?\.click\(\)\}/);
  assert.match(ETAPA, /data-testid="fotos-input"[\s\S]{0,80}void envio\.enviar\(e\.target\.files\)/);
});

test("'Usar como capa' só para a foto que pode ser a capa; remover e fechar sempre", () => {
  assert.match(ETAPA, /podeSerPrincipal\(foto\.conteudo\) && \(\s*<button [^\n]*data-testid="foto-usar-como-capa"/);
  assert.match(ETAPA, /data-testid="foto-remover"/);
  assert.match(ETAPA, /data-testid="foto-fechar"/);
});

test("W-1: a sinalizada e a trava que não é a contagem ficam junto da grelha, ANTES dos grupos", () => {
  const grupos = ETAPA.indexOf("<GruposFechados");
  const aviso = ETAPA.indexOf('data-testid="aviso-foto-nao-imovel"');
  const trava = ETAPA.indexOf('data-testid="fotos-trava"');
  assert.ok(aviso > 0 && aviso < grupos, "o aviso da sinalizada antes dos grupos");
  assert.ok(trava > 0 && trava < grupos, "a trava antes dos grupos");
  assert.match(ETAPA, /\{aviso\.mensagem && aviso\.trava !== "faltam" && \(/);
});

test("W-1: os grupos abrem sozinhos só com algo à espera", () => {
  assert.match(ETAPA, /id: "sugestoes", titulo: FOTOS\.grupos\.sugestoes, aberto: !!sugestoesAbertas/);
  assert.match(ETAPA, /id: "avisos",\s*titulo: FOTOS\.grupos\.avisos,\s*aberto: true/);
  // ASSERÇÃO ALTERADA (E1357, ORDEM-DUET-2168): o grupo do vídeo abre também com o pedido do "Resolver" do Passo 10
  // (abrirVideoPedido); o resto do W-1 fica igual — sem pedido, sem âncora e sem vídeo a confirmar, fechado.
  // Asserção alterada (E1436 fatia central, 13/12: no Passo 3 do mockup e1436 o vídeo (opcional) e a análise das fotos ficam abertos): o vídeo já não é grupo; o pedido do "Resolver" só rola até ele.
  assert.doesNotMatch(ETAPA, /id: "video"/);
  assert.match(ETAPA, /if \(!abrirVideoPedido && window\.location\.hash !== `#\$\{ANCORA_VIDEO_ASSISTENTE\}`\) return;/);
  // W-3 (decisão do #4425): abre também com o que a leitura das fotos viu e espera o toque do dono.
  assert.match(PAGINA, /sugestoesAbertas=\{sugeridasFotos\.length > 0 \|\| comodidadesDetectadas\.length > 0 \|\| sugeridasPorMarcar\.length > 0\}/);
});

test("E133: a confirmação 'é do imóvel' fica dita no grupo dos avisos", () => {
  assert.match(ETAPA, /const confirmada = \(x: PhotoItem\) => !!\(x\.conteudo\?\.naoImovel && x\.conteudo\.confirmadaEm\);/);
  assert.match(ETAPA, /\|\| confirmada\(x\)\);/);
  assert.match(ETAPA, /\{confirmada\(x\) && \(\s*<p[^>]*data-testid="foto-conteudo-confirmada">\s*Você confirmou que esta foto é do imóvel\./);
});
