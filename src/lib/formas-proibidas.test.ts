/*
  Coordenador (15/12, textos fechados do Perfil, ponto 5): o verificador de português passa a proibir no site as formas
  "Confirmámos", "à espera" e "O seu perfil". Saiu do #4815 (E1498) para PR próprio, por ordem do Gerente (16/12), que
  junta a quarta forma: o particípio de Portugal "aceites" ("propostas aceites", "já aceites"; em pt-BR "aceitas"/"aceitos").
  O substantivo do Brasil fica ("dois aceites", "pré-aceites", "Orçamentos, aceites e entregas"). Duas camadas:
   • a varredura da tela (achadosNoTexto, TERMOS_PROIBIDOS — a do t118);
   • a fonte: nenhum texto de src (fora de comentários e testes) traz as quatro formas.
  Roda: node --test src/lib/formas-proibidas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { achadosNoTexto } from "./varredura-texto.ts";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";

// "Confirmámos" e "à espera" em qualquer caixa; "O seu perfil" só como escrito (o "o seu perfil" no meio da frase fica);
// "aceites" só como particípio (o mesmo padrão de TERMOS_PROIBIDOS, escrito de novo para a trava não seguir o verificador).
const ACEITES =
  /\b(?:j[áa]|foram|s[ãa]o|sejam|ficam|est[ãa]o|estejam|ser|serem|sido|forem)\s+aceites\b|\b(?:propostas?|candidaturas?|condi[çc][õo]es|valores|termos|pedidos|ofertas?|contrapropostas?)\s+(?:j[áa]\s+)?aceites\b/i;
const FORMAS = [/\bconfirmámos\b/iu, /(?<![\p{L}])à\s+espera\b/iu, /\bO seu perfil\b/u, ACEITES];

test("a varredura da tela reprova as quatro formas", () => {
  for (const t of ["Confirmámos o seu número.", "O pedido está à espera do morador.", "À espera da confirmação.", "O seu perfil está completo.", "Propostas aceites ainda por assinar.", "As condições já foram aceites pelo morador.", "Os valores já aceites não mudam."]) {
    assert.ok(achadosNoTexto(t).some((a) => a.startsWith("termo proibido")), t);
  }
  for (const t of ["Confirmamos por código SMS que este número é seu.", "Aguardando a confirmação do banco.", "Seu perfil está completo.", "a sala de espera", "atualize o seu perfil", "Não foi possível abrir o seu perfil agora."]) {
    assert.deepEqual(achadosNoTexto(t).filter((a) => /confirmámos|à espera|O seu perfil/i.test(a)), [], t);
  }
  for (const t of ["Propostas aceitas ainda por assinar.", "Os valores já aceitos não mudam.", "Faltam os dois aceites.", "Pré-aceites para as mesmas datas.", "Orçamentos, aceites e entregas."]) {
    assert.deepEqual(achadosNoTexto(t).filter((a) => a.includes('"aceites"')), [], t);
  }
});

test("nenhum texto do site (src, fora de comentários e testes) traz as quatro formas", () => {
  const raiz = new URL("../", import.meta.url).pathname;
  const achados: string[] = [];
  const andar = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) andar(p);
      else if (/\.(ts|tsx)$/.test(n) && !/\.test\.tsx?$/.test(n) && !p.endsWith("varredura-texto.ts")) {
        const s = fonteSemComentarios(readFileSync(p, "utf8"));
        const m = FORMAS.map((re) => re.exec(s)).find(Boolean);
        if (m) achados.push(`${p.slice(raiz.length)}: …${s.slice(Math.max(0, m.index - 30), m.index + 30)}…`);
      }
    }
  };
  andar(raiz);
  assert.deepEqual(achados, []);
});
