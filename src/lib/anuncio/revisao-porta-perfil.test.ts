/*
  Jornada de teste do cadastro (Gerente, 13/12): a revisão mostrava 100% e "Tudo pronto para publicar", mas o Publicar
  bloqueava no servidor com "Complete seu perfil de proprietário (nome e telefone) em Conta antes de publicar" (F45).
  A revisão não contava essa porta. Cura: a revisão conta a porta do perfil — com o perfil incompleto, o "Tudo pronto"
  não aparece, o motivo nomeia o perfil e o "Publicar anúncio" fica travado, como para o aceite do termo da IA.
  Roda: node --test src/lib/anuncio/revisao-porta-perfil.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { motivoPublicarTravado } from "./passo10-colunas.ts";

const ler = (rel: string) => readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8");
const PAGINA = "src/app/(dashboard)/dashboard/imoveis/novo/page.tsx";

test("o motivo nomeia o perfil de proprietário quando só ele falta (o título da revisão deixa de dizer 'Tudo pronto')", () => {
  assert.equal(
    motivoPublicarTravado({ faltamNaLista: 0, aceitouIa: true, perfilIncompleto: true }),
    "Falta: perfil de proprietário (nome e telefone), em Conta",
  );
  // Com o perfil completo, nada muda.
  assert.equal(motivoPublicarTravado({ faltamNaLista: 0, aceitouIa: true, perfilIncompleto: false }), null);
});

test("o perfil entra na mesma frase do que fica fora da lista, sem repetir os itens", () => {
  assert.equal(
    motivoPublicarTravado({ faltamNaLista: 2, aceitouIa: true, perfilIncompleto: true }),
    "Resolva os 2 itens acima e o perfil de proprietário (nome e telefone), em Conta para publicar.",
  );
  assert.equal(
    motivoPublicarTravado({ faltamNaLista: 0, aceitouIa: false, perfilIncompleto: true }),
    "Falta: aceite do termo da IA e perfil de proprietário (nome e telefone), em Conta",
  );
});

test("a acção do servidor lê o perfil com a mesma regra do publicar (perfilDonoCompleto); falha de leitura = não se sabe", () => {
  const a = ler("src/lib/data/perfil-dono-actions.ts");
  assert.match(a, /^"use server";/);
  assert.match(a, /export async function meuPerfilDonoCompleto\(\): Promise<boolean \| null>/);
  assert.match(a, /from\("profiles"\)\.select\("full_name, phone"\)\.eq\("id", user\.id\)\.maybeSingle\(\)/);
  assert.match(a, /if \(error\) return null;/);
  assert.match(a, /return perfilDonoCompleto\(/);
});

test("o assistente conta a porta do perfil: lê-a ao abrir, trava o Publicar e passa-a ao motivo", () => {
  const p = ler(PAGINA);
  assert.match(p, /import \{ meuPerfilDonoCompleto \} from "@\/lib\/data\/perfil-dono-actions";/);
  assert.match(p, /meuPerfilDonoCompleto\(\)\s*\.then\(\(ok\) => \{\s*if \(vivo\) setPerfilDonoOk\(ok\);/);
  assert.match(p, /const podePublicar = prontidao\.podePublicar && qualificado && aceiteValido && perfilDonoOk !== false;/);
  assert.match(p, /motivoPublicarTravado\(\{[^}]*perfilIncompleto: perfilDonoOk === false[^}]*\}\)/);
});
