/*
  Pista 3, mordida do #4782 (E1486 peça 7, cabeça ea6ecd9a01): a trava FT-1..8 prende a decisão pura, os textos, a
  fiação nas duas telas e os fechos, mas não o miolo do componente nem a leitura do estado. Nove mutantes passavam a
  suíte: pedir() a devolver false sem folha (a candidatura e a publicação param), o código errado a seguir o fluxo, a
  confirmação para outro número, o envio em dobro ao abrir, o reenviar sem relógio, o "em breve" que nunca fica visto,
  e a leitura do estado que deixa de cair em null. Estas travas prendem cada um deles.
  Roda: node --test src/lib/telefone/e4782-folha-portas-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const plano = (p: string) => fonteSemComentarios(readFileSync(p, "utf8")).replace(/\s+/g, " ");
const FOLHA = plano("src/components/telefone/folha-telefone.tsx");
const ACOES = plano("src/lib/data/telefone-actions.ts");
const tem = (f: string, t: string) => assert.ok(f.includes(t), `falta: ${t}`);
const ordem = (f: string, ...trechos: string[]) => {
  let i = -1;
  for (const t of trechos) {
    const j = f.indexOf(t, i + 1);
    assert.ok(j > i, `fora de ordem ou em falta: ${t}`);
    i = j;
  }
};

test("P3-1: a leitura do estado cai em null em qualquer falha (sem sessão, estado que lança, perfil com erro)", () => {
  const ini = ACOES.indexOf("export async function estadoFolhaTelefone(");
  assert.ok(ini >= 0);
  const corpo = ACOES.slice(ini);
  ordem(
    corpo,
    "if (!s) return null;",
    "const estado = await getTelefoneEstado().catch(() => null);",
    "if (!estado) return null;",
    'const { data, error } = await s.supabase.from("profiles").select("phone").eq("id", s.user.id).maybeSingle();',
    "if (error) return null;",
    "return { ...estado, telefone:",
  );
});

test("P3-2: sem folha a subir, pedir() deixa o fluxo seguir (true)", () => {
  tem(FOLHA, 'if (tipo === "nenhuma" || !e?.telefone) return true;');
});

test("P3-3: só o código certo, de 6 dígitos e para o número da folha, segue o fluxo", () => {
  ordem(
    FOLHA,
    "async function confirmar() {",
    "if (codigo.length !== 6) return setErro(ERRO_CODIGO);",
    "const r = await semQuedaDeRede(confirmarCodigoTelefone(numero, codigo));",
    "if (!r.ok) return setErro(r.error);",
    "terminar(true);",
  );
});

test("P3-4: o código vai uma vez só ao abrir; o reenviar espera o relógio", () => {
  ordem(FOLHA, "if (enviouAoAbrir.current) return;", "enviouAoAbrir.current = true;", "void enviar(numero);");
  tem(FOLHA, "disabled={ocupado || faltam > 0}");
});

test("P3-5: o 'em breve' fica visto também quando a pessoa continua (aparece uma vez por aparelho)", () => {
  tem(FOLHA, 'onClick={() => { visto(); terminar(true); }} data-testid="folha-telefone-continuar"');
});
