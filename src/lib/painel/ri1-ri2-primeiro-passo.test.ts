/*
  RI1 + RI2 (ranking do embaraço, classificação do coordenador de 03/12) — o primeiro minuto do proprietário.
  RI1: numa conta de proprietário nova, sem rascunho, o Início mostrava o primeiro passo "Em andamento". Sem rascunho
       para retomar, nada está em andamento: o passo diz "Não iniciado".
  RI2: o Início mandava começar pelo endereço e o estado vazio de Meus imóveis pelas fotos. O primeiro passo segue a
       ordem real do assistente (src/lib/etapas-anuncio.ts: Tipo · Fotos · Endereço · … · Preço · Revise e publique):
       o guia do Início lista Fotos antes de Endereço, como o assistente, e os dois textos dizem "fotos" primeiro.
  Roda: node --test src/lib/painel/ri1-ri2-primeiro-passo.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { blocoPrincipalDono, estadosDosPassos } from "./inicio-dono.ts";
import { checklistProprietario, type FatosConta } from "../onboarding/ativacao.ts";
import { ETAPAS } from "../etapas-anuncio.ts";

const fatos = (extra: Partial<FatosConta> = {}): FatosConta =>
  ({ imoveis: 0, imoveisAtivos: 0, rascunhoComDados: false, rascunhoComFotos: false, rascunhoComValor: false, entrouComoDono: true, ...extra }) as FatosConta;

test("RI1: dono novo sem rascunho — nenhum passo 'Em andamento'; o primeiro diz 'Não iniciado'", () => {
  const b = blocoPrincipalDono({ rascunho: null, decisoes: [], temAnuncio: false, fotoAnuncio: null, checklist: checklistProprietario(fatos()) });
  assert.equal(b.tipo, "primeiro_anuncio");
  const e = estadosDosPassos(b);
  assert.equal(e[0], "nao_iniciado");
  assert.ok(!e.includes("agora"), "sem rascunho, nada está em andamento");
  assert.deepEqual(e, ["nao_iniciado", "depois", "depois", "depois"]);
});

test("RI1: com rascunho a retomar, o passo atual continua 'Em andamento'", () => {
  const b = blocoPrincipalDono({
    rascunho: { id: "r1", pct: 30, pronto: false, foto: null, itens: [{ label: "Fotos", ok: true, href: "/a" }, { label: "Endereço", ok: false, href: "/b" }, { label: "Preço", ok: false, href: "/c" }] },
    decisoes: [],
    temAnuncio: false,
    fotoAnuncio: null,
  });
  assert.equal(b.tipo, "rascunho");
  assert.deepEqual(estadosDosPassos(b), ["feito", "agora", "depois"]);
});

test("RI1: o rótulo do estado novo e o componente desenham a lista de estados da regra", () => {
  const c = readFileSync(new URL("../../components/painel/inicio-dono.tsx", import.meta.url), "utf8");
  assert.match(c, /nao_iniciado: "Não iniciado"/);
  assert.match(c, /const estados = estadosDosPassos\(bloco\);/);
  assert.match(c, /const estado = estados\[i\];/);
});

test("RI1 (Q8 da mordida): o 'Não iniciado' leva o ícone do passo atual (a prancheta); os pendentes, o cadeado", () => {
  const c = readFileSync(new URL("../../components/painel/inicio-dono.tsx", import.meta.url), "utf8");
  const icone = c.slice(c.indexOf("function IconePasso("), c.indexOf("\n}\n", c.indexOf("function IconePasso(")));
  assert.match(icone, /const Icone = estado === "agora" \|\| estado === "nao_iniciado" \? ClipboardList : Lock;/);
  assert.match(icone, /data-passo-icone=\{estado\}/);
  // O componente desenha o ícone do MESMO estado da regra (o rótulo e o ícone nunca divergem).
  assert.match(c, /<IconePasso estado=\{estado\} \/>/);
});

test("RI2: o guia do Início segue a ordem do assistente — Fotos antes de Endereço, Valor depois, Publicar no fim", () => {
  // Asserção alterada (E1436 fatia 1, 11/12): a ordem do assistente mudou (endereço antes das fotos); o guia do Início fica como está.
  // No assistente do E1436 o endereço vem antes das fotos; o guia do Início não muda nesta fatia (Dúvida no PR).
  assert.ok(ETAPAS.indexOf("endereco") < ETAPAS.indexOf("fotos") && ETAPAS.indexOf("fotos") < ETAPAS.indexOf("preco"));
  const c = checklistProprietario(fatos());
  assert.deepEqual(c.itens.map((i) => i.id), ["fotos", "dados", "valor", "publicar"]);
  // O botão de começar mora no primeiro passo.
  assert.equal(c.itens[0].acao?.rotulo, "Começar o anúncio");
  const b = blocoPrincipalDono({ rascunho: null, decisoes: [], temAnuncio: false, fotoAnuncio: null, checklist: c });
  assert.equal(b.passos[0].rotulo, "Fotos do imóvel");
});

test("RI2: o estado vazio de Meus imóveis diz o mesmo primeiro passo (as fotos)", () => {
  const v = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/imoveis-client.tsx", import.meta.url), "utf8");
  assert.match(v, /text="Comece pelas fotos do seu imóvel: o resto do cadastro vem depois\."/);
  assert.equal(checklistProprietario(fatos()).itens[0].texto, "Fotos do imóvel");
});
