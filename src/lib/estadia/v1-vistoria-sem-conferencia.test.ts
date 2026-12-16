/*
  V1 (decisão do coordenador de 16/12): a coisa inteira chama-se "Vistoria de entrada" e "Vistoria de saída"; o passo da
  outra parte chama-se "Conferir a vistoria", e as respostas são "Confere" e "Contesta". "Conferência" deixa de aparecer
  ao utilizador. A cerca é a do #4824: nada que entre num documento já assinado ou emitido muda — o conteúdo canónico do
  fechamento (o texto de que sai o hash gravado) fica congelado aqui. Decisão do coordenador (16/12, fusão parcial do
  #4827): os rótulos de documento (CND, conferir.ts, a secção do pacote de provas) ficam com o texto de antes neste PR e
  mudam no PR "V1-documentos", escolhidos pela data de emissão; aqui só mudam os textos de tela.
  "Conferência" noutro sentido (a conferência de documentos, de matrícula, do código público) não é a vistoria e fica.
  Roda: node --test --experimental-strip-types src/lib/estadia/v1-vistoria-sem-conferencia.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { achadosNoTexto, ROTULO_DOCUMENTO_CND_ANTES, semRotuloDoDocumentoCND } from "../varredura-texto.ts";
import { rotuloDoTipo } from "../fiscal/conferir.ts";
import { PREFIXOS } from "../fiscal/prefixos.ts";
import { ROTULO_CONSULTA } from "../backup/consultas-chave.ts";
import { conteudoCorrecao, conteudoFechamento, type EstadoParaFechar } from "../fiscal/fechamento.ts";

const RAIZ = join(import.meta.dirname, "../../..");
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8"));
const vistoria = (t: string) => achadosNoTexto(t).filter((a) => a.includes("vistoria do imóvel"));

test("V1-1: o verificador reprova a conferência da vistoria nas telas e deixa só o rótulo do documento", () => {
  // Decisão do coordenador (16/12): a exceção é estreita — vale só para o rótulo do documento CND emitido, que a página
  // pública /conferir/[codigo] mostra tal como saiu, e fica MESMO DEPOIS do "V1-documentos" (os documentos antigos
  // continuam a dizer "Conferência"). Qualquer outra "conferência" da vistoria em texto de tela continua reprovada.
  for (const t of [
    "Conferência de entrada",
    "a conferência de saída fechou",
    "Conferências de saída",
    "a conferência do imóvel fechou",
    "Conferências do imóvel",
    "Abra a Conferência do imóvel. A conferência do imóvel fecha amanhã.",
  ]) {
    assert.ok(vistoria(t).length, t);
  }
  for (const t of ["Conferência do imóvel", "Documento: Conferência do imóvel", "Vistoria de entrada", "Vistoria de saída", "Vistoria do imóvel", "Conferir a vistoria", "Fila de conferência", "Código de conferência", "Enviado para conferência"]) {
    assert.deepEqual(vistoria(t), [], t);
  }
  // A exceção lê o rótulo da fonte: é o que o documento CND emitido antes do corte mostra.
  assert.equal(ROTULO_DOCUMENTO_CND_ANTES, rotuloDoTipo("CND", "conferencia_entrada"));
  assert.equal(ROTULO_DOCUMENTO_CND_ANTES, "Conferência do imóvel");
  // Sai do texto só antes de procurar a "conferência" da vistoria; nenhum outro termo ganha a exceção.
  assert.equal(semRotuloDoDocumentoCND("Documento: Conferência do imóvel — comissão"), "Documento:   — comissão");
  assert.ok(achadosNoTexto("Conferência do imóvel com comissão").some((a) => a.includes("comissão")));
  const fonte = readFileSync(join(RAIZ, "src/lib/varredura-texto.ts"), "utf8");
  assert.match(fonte, /const onde = nome === "conferência \(a vistoria do imóvel\)" \? semRotuloDoDocumentoCND\(alvo\) : alvo;/);
  assert.match(fonte, /\(\?:entrada\|sa\[íi\]da\|im\[óo\]vel\)/);
});

test("V1-2 (cerca): os rótulos dos documentos emitidos ficam como estão; o rótulo interno do backup diz vistoria", () => {
  // Mudam só no PR "V1-documentos", pela data de emissão (decisão do coordenador, 16/12).
  assert.equal(rotuloDoTipo("CND", "conferencia_entrada"), "Conferência do imóvel");
  assert.equal(rotuloDoTipo("CND", "conferencia_saida"), "Conferência do imóvel");
  assert.equal(PREFIXOS.CND.rotulo, "Conferência");
  assert.match(ler("src/lib/contrato-provas.ts"), /"CONFERÊNCIAS",\s*\.\.\.linhasConferencias\(d\)/);
  assert.equal(ROTULO_CONSULTA.conferencia, "uma vistoria com respostas");
});

test("V1-5: o aviso ao dono diz que o morador contestou na vistoria de entrada e só pede a correção", () => {
  const avisos = ler("src/lib/conforto/avisos.ts");
  assert.ok(
    avisos.includes('`o morador contestou "${item}" na vistoria de entrada de ${titulo}. Corrija até ${prazo} (horário de Brasília).`'),
    "frase do aviso de pendência aberta",
  );
  // Quem contesta é o morador; o dono corrige.
  assert.doesNotMatch(avisos, /\bconteste\b/iu);
});

// Os ficheiros da vistoria de entrada/saída (telas, avisos, Central). Fora: lib/fiscal/fechamento.ts (o conteúdo com
// hash, congelado no V1-4), lib/contrato-provas.ts (documento emitido, fica para o "V1-documentos") e lib/vistoria
// (a auditoria dos laudos dos avaliadores, outro sentido).
const ALVOS = [
  "src/components/estadia",
  "src/components/conforto",
  "src/components/contrato/conferencia-contrato.tsx",
  "src/components/contrato/linha-do-tempo-estadia.tsx",
  "src/app/(dashboard)/dashboard/estadia",
  "src/lib/estadia",
  "src/lib/conforto",
  "src/lib/conferencia.ts",
  "src/lib/data/conferencia-actions.ts",
  "src/lib/data/estadia-actions.ts",
  "src/lib/admin/central-pendencias.ts",
  "src/lib/fiscal/conferencia-fechamento.ts",
  "src/lib/backup/consultas-chave.ts",
];

test("V1-3: nos ficheiros da vistoria, nenhum texto diz \"conferência\" nem responde \"Não confere\"", () => {
  const fic: string[] = [];
  const andar = (p: string) => {
    assert.ok(existsSync(join(RAIZ, p)), `alvo em falta: ${p}`);
    if (statSync(join(RAIZ, p)).isDirectory()) for (const n of readdirSync(join(RAIZ, p))) andar(join(p, n));
    else if (/\.(ts|tsx)$/.test(p) && !/\.test\.tsx?$/.test(p)) fic.push(p);
  };
  ALVOS.forEach(andar);
  assert.ok(fic.length >= 80, `poucos ficheiros lidos (${fic.length})`);
  const achados: string[] = [];
  for (const f of fic) {
    const s = ler(f);
    for (const re of [/confer[êÊ]ncias?/giu, /\bn[ãa]o confere\b/giu]) {
      for (const m of s.matchAll(re)) {
        const trecho = s.slice(Math.max(0, m.index - 40), m.index + 30).replace(/\s+/g, " ");
        // "Link do Airbnb não confere" é o comparador de preço, não a vistoria.
        if (/Airbnb não confere/.test(trecho)) continue;
        achados.push(`${f}: …${trecho}…`);
      }
    }
  }
  assert.deepEqual(achados, []);
  // As respostas do padrão mínimo na vistoria de entrada: "Confere" e "Contesta".
  const conforto = ler("src/components/conforto/secao-conforto-entrada.tsx");
  assert.match(conforto, /"Confere" : "Contesta"/);
  assert.match(conforto, />\s*Contesta\s*</);
});

// O retrato tirado da main antes do V1 (6e0058568). O hash do fechamento grava-se uma vez e o texto não se guarda: mudar
// uma linha aqui tornaria impossível refazer o texto de uma vistoria já fechada. Mudar este conteúdo é um PR à parte.
const ENTRADA: EstadoParaFechar = {
  conferenciaId: "c1",
  contrato: "VN-CT-11281A61",
  tipo: "entrada",
  itens: [{ parte: "proprietario", comodo: "Sala", descricao: "Sofá novo", fotoPath: "u/f1.webp", criadoEm: "2026-10-01T10:00:00Z" }],
  respostas: [
    { parte: "proprietario", decisao: "confirmou", motivo: null, decididoEm: "2026-10-01T11:00:00Z" },
    { parte: "inquilino", decisao: "contestou", motivo: "Mancha no sofá", decididoEm: "2026-10-01T12:00:00Z" },
  ],
  conforto: [
    { chave: "wifi", confere: true, texto: null, fotoPath: null },
    { chave: "chuveiro_quente", confere: false, texto: "Água fria", fotoPath: null },
  ],
  laudo: null,
  hashes: { "u/f1.webp": "a".repeat(64) },
} as EstadoParaFechar;
const SAIDA = { ...ENTRADA, conferenciaId: "c2", tipo: "saida", conforto: undefined, respostas: [ENTRADA.respostas[0]] } as EstadoParaFechar;
const sha = (t: string) => createHash("sha256").update(t).digest("hex");

test("V1-4 (cerca): o conteúdo do fechamento de uma vistoria não muda — mesmo texto, mesmo hash", () => {
  const ent = conteudoFechamento(ENTRADA, "duas_respostas");
  assert.deepEqual(ent.split("\n"), [
    "Conferência de entrada · contrato VN-CT-11281A61 · c1",
    "Fechada porque as duas partes responderam.",
    "Item (proprietario) Sala: Sofá novo · foto sha256 " + "a".repeat(64),
    "Padrão mínimo (inquilino) chuveiro_quente: não confere · Água fria",
    "Padrão mínimo (inquilino) wifi: confere",
    "Resposta (inquilino) contestou em 2026-10-01T12:00:00Z · motivo: Mancha no sofá",
    "Resposta (proprietario) confirmou em 2026-10-01T11:00:00Z",
    "Sem laudo",
  ]);
  assert.equal(sha(ent), "9bd5fc307950e75b02373cfc48378fe09623a740936b4b810d5da29027b2bc37");
  const sai = conteudoFechamento(SAIDA, "janela_encerrada");
  assert.equal(sai.split("\n")[1], "Fechada porque o prazo de 48 horas da conferência encerrou.");
  assert.equal(sha(sai), "4839118e0e1b7bd10da0d920a0d0e44b298921a91ec57b2f724edd981af09948");
  const cor = conteudoCorrecao({ fechamentoHash: "b".repeat(64), versao: 2, motivo: "Foto trocada", texto: "Item Sala corrigido" });
  assert.equal(sha(cor), "d7f107140e00c6dd86d784da96a87e0fac795734c69ef24b76af81f6f74ba753");
});
