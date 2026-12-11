/* Roda: node --test src/lib/anuncio/revisao-documento-e112.test.ts
   E112 (reprova ao vivo do E104): na Revisão, o aviso do documento apontava "Enviar no passo Endereço", mas desde o
   E104 o Passo 3 é só endereço. O envio mora no "Antes de publicar" da própria Revisão: o botão diz isso e abre ali. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const NOVO = "app/(dashboard)/dashboard/imoveis/novo";
const revisar = ler(`${NOVO}/etapa-revisar.tsx`);
const pagina = ler(`${NOVO}/page.tsx`);
const ondeFica = ler(`${NOVO}/etapa-onde-fica.tsx`);

test("E112: nenhum botão manda o documento para o passo Endereço", () => {
  assert.doesNotMatch(revisar + pagina, /no passo Endereço/);
});

test("E112 → E251: o envio do documento mora no 'Antes de publicar' da Revisão, numa seção que abre no lugar", () => {
  // O envio existe mesmo lá, e o Passo 3 não o desenha.
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10): sem o acordeão "Antes de publicar"; o DocumentoDoImovel (o
  // DocumentoVinculo) vai à Revisão do desenho aprovado, sempre à vista, junto do bloco depois das declarações (W-1).
  assert.match(ondeFica, /export function DocumentoDoImovel[\s\S]*<DocumentoVinculo/);
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 1): o corpo do Passo 3 vai até a primeira peça dos atalhos do Passo 1.
  assert.doesNotMatch(ondeFica.slice(ondeFica.indexOf("export function EtapaOndeFica"), ondeFica.indexOf("export function AtalhoMatricula")), /<DocumentoVinculo/);
  assert.match(pagina, /documentoImovel=\{\s*<DocumentoDoImovel/);
  // MUDANÇA DECLARADA (E1328, decisão do coordenador de 06/12): o documento é item da lista e resolve-se no "Antes de
  // publicar", depois das declarações, com o aceite (a vista desenha o bloco; quem chama dá as peças).
  // Asserção alterada (E1436 fatia 1, 11/12): o documento do imóvel resolve-se na etapa Documentos e confiança (Passo 9); a revisão fica com o aceite.
  assert.match(revisar, /antes=\{\{ aceite \}\}/);
  assert.match(readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/etapa-documentos.tsx", import.meta.url), "utf8"), /<DocumentosVista\s+documento=\{p\.documentoImovel\}/);
  // O aviso solto do documento no topo da Revisão saiu: o estado do documento é a linha da própria seção (sem duplicar).
  assert.doesNotMatch(revisar, /data-testid="revisar-documento"/);
});

test("E112 → E251: 'Resolver' do documento, de quem opera e das declarações abre a seção certa e desce até ela", () => {
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10): os blocos ficam sempre à vista (nada a abrir); o "Resolver" e o
  // motivo descem até o bloco certo pelo testid dele.
  assert.match(pagina, /const secao = secaoDoItem\(item\.key\);\s*if \(secao\) irAoBlocoPasso10\(secao\);/);
  assert.match(pagina, /document\.querySelector\(`\[data-testid="\$\{BLOCO_PASSO10\[secao\]\}"\]`\)\?\.scrollIntoView/);
  const blocos = pagina.match(/const BLOCO_PASSO10[^=]*= \{([^}]*)\}/)![1];
  for (const [secao, testid] of [["operacao", "v2-revisao-operacao"], ["documento", "revisao-documento"], ["declaracoes", "v2-revisao-declaracoes"]]) {
    assert.match(blocos, new RegExp(`${secao}: "${testid}"`));
    assert.match(revisar + ondeFica + ler("components/cadastro-v2/etapa-revisao.tsx"), new RegExp(`data-testid="${testid}"`), testid);
  }
  assert.doesNotMatch(pagina + ondeFica, /EVENTO_ABRIR_SECAO/);
});
