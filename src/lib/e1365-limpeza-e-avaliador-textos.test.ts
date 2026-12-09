/*
  E1365 — textos da FAQ e da Central de Ajuda com a definição validada pelo coordenador (Gerente, 09/12/2026).
  Limpeza: "A limpeza é do proprietário. Ele define se há limpeza de entrada e de saída, ou durante a estadia, e o que cada
  uma inclui. A Viva não oferece limpeza nem inclui no preço."
  Avaliador: avalia o imóvel ANTES de o anúncio ganhar o selo. A verificação do estado à entrada é entre morador e
  proprietário — nenhum texto diz que o avaliador verifica a entrada.
  A trava varre TODAS as respostas da FAQ e os ficheiros da Ajuda, para a limpeza e para o avaliador (cura do Canal, 09/12/2026).
  Roda: node --test src/lib/e1365-limpeza-e-avaliador-textos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { FAQ, LIMPEZA_DO_PROPRIETARIO, respostaPara, type PerfilAjuda } from "./atendimento/faq.ts";

const PERFIS: PerfilAjuda[] = ["visitante", "sem_contrato", "com_contrato"];
const DEFINICAO =
  "A limpeza é do proprietário. Ele define se há limpeza de entrada e de saída, ou durante a estadia, e o que cada uma inclui. A Viva não oferece limpeza nem inclui no preço.";
const SRC = new URL("../", import.meta.url).pathname;

test("E1365 — a definição da limpeza é a validada, palavra por palavra", () => {
  assert.equal(LIMPEZA_DO_PROPRIETARIO, DEFINICAO);
});

test("E1365 — a resposta da FAQ sobre limpeza abre com a definição, em todos os perfis, e não a contradiz", () => {
  const p = FAQ.find((q) => q.id === "limpeza-estadia");
  assert.ok(p);
  assert.equal(p.pergunta, "Quem cuida da limpeza do imóvel?");
  for (const perfil of PERFIS) {
    const r = respostaPara(p, perfil);
    assert.ok(r.startsWith(DEFINICAO), `${perfil}: ${r}`);
    // Nada que ponha a limpeza no preço ou como serviço da Viva.
    assert.doesNotMatch(r, /entra no total|valor do pacote|incluída no valor|a Viva (oferece|faz|cuida da) limpeza/i, perfil);
  }
});

/** Todos os textos que a FAQ e a Central de Ajuda mostram: respostas (todos os perfis) e os ficheiros da Ajuda. */
function textosDaAjuda(): { onde: string; texto: string }[] {
  const out: { onde: string; texto: string }[] = [];
  for (const p of FAQ) for (const perfil of PERFIS) out.push({ onde: `${p.id}/${perfil}`, texto: `${p.pergunta} ${respostaPara(p, perfil)}` });
  const andar = (dir: string) => {
    for (const n of readdirSync(dir)) {
      const f = join(dir, n);
      if (statSync(f).isDirectory()) andar(f);
      else if (/\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n)) out.push({ onde: f.slice(SRC.length), texto: fonteSemComentarios(readFileSync(f, "utf8")) });
    }
  };
  andar(join(SRC, "app/(public)/ajuda"));
  andar(join(SRC, "lib/ajuda"));
  return out;
}

test("E1365 — nenhum texto da FAQ ou da Ajuda contradiz a definição da limpeza", () => {
  // A trava varre todas as respostas da FAQ (todos os perfis) e os ficheiros da Ajuda, não só a pergunta da limpeza:
  // nenhum texto põe a limpeza (ou faxina) como serviço da Viva nem dentro do preço.
  const LIMPEZA = "(limpeza|limpezas|faxina|faxinas)";
  const CONTRADIZ = [
    new RegExp(`\\ba Viva (oferece|faz|cuida da|contrata|providencia|organiza|agenda|inclui)( a| uma)? ${LIMPEZA}`, "i"),
    new RegExp(`${LIMPEZA}[^.]{0,80}\\b(oferecid[ao]s?|feitas?|contratadas?|organizadas?) pela Viva`, "i"),
    new RegExp(`${LIMPEZA}[^.]{0,80}\\b(incluíd[ao]s?|inclusas?|embutid[ao]s?) no (preço|valor|aluguel|total)`, "i"),
    new RegExp(`${LIMPEZA}[^.]{0,80}\\b(entra|entram) no (total|preço|valor)`, "i"),
    new RegExp(`(valor|preço) do pacote[^.]{0,80}${LIMPEZA}|${LIMPEZA}[^.]{0,80}(valor|preço) do pacote`, "i"),
  ];
  const ruins = textosDaAjuda().filter(({ texto }) => CONTRADIZ.some((re) => re.test(texto)));
  assert.deepEqual(ruins.map((r) => r.onde), []);
});

test("E1365 — nenhum texto da FAQ ou da Ajuda diz que o avaliador verifica a entrada", () => {
  const ruins = textosDaAjuda().filter(
    ({ texto }) => /avaliador[^.]{0,120}\b(entrada|chegada|check-?in|vistoria)\b/i.test(texto) || /\b(entrada|chegada|vistoria)\b[^.]{0,120}avaliador/i.test(texto),
  );
  assert.deepEqual(ruins.map((r) => r.onde), []);
});

test("E1365 — o avaliador avalia o imóvel antes de o anúncio ganhar o selo", () => {
  const p = FAQ.find((q) => q.id === "como-ser-avaliador");
  assert.ok(p);
  for (const perfil of PERFIS) {
    assert.match(respostaPara(p, perfil), /^O avaliador credenciado avalia o imóvel pelo checklist da Viva antes de o anúncio ganhar o selo\./, perfil);
  }
});
