/*
  §44 (fecho do menu, frente (a)) — um teste por regra (1, 3 e 4) e a cura da troca silenciosa nas ferramentas
  partilhadas. As provas ao vivo com as contas de teste: tests/e2e/specs/t9622-e44-regras-do-modo.spec.ts.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  avisoJaVisto,
  decidirModoInicial,
  maisRecente,
  FERRAMENTAS_PARTILHADAS,
  ehFerramentaPartilhada,
  modoDaPrimeiraEntrada,
  modoGuardadoComPapel,
  mostraSeletorDeModo,
} from "./modo-da-entrada.ts";
import { AREA_PROPRIETARIO, AREA_MORADOR } from "../../config/areas-por-papel.ts";
import { papelDaRota } from "./papel-ativo.ts";
import { modoDaRota } from "./modo-da-rota.ts";
import { menuUnico, seletorDeModo, type ContaDoMenu } from "../menu-unico/menu-unico.ts";

const ler = (f: string) => readFileSync(new URL(`../../../${f}`, import.meta.url), "utf8");

test("§44 regra 1: primeira entrada pela intenção do cadastro, depois a atividade mais recente, depois Morador", () => {
  // A intenção decide quando é de um lado só (vence a atividade).
  assert.equal(modoDaPrimeiraEntrada({ intencao: ["anunciar"], atividadeDono: null, atividadeMorador: "2026-12-18T10:00:00Z" }), "owner");
  assert.equal(modoDaPrimeiraEntrada({ intencao: ["morar"], atividadeDono: "2026-12-18T10:00:00Z", atividadeMorador: null }), "tenant");
  // As duas (ou nenhuma) não decidem: a atividade mais recente.
  assert.equal(modoDaPrimeiraEntrada({ intencao: ["morar", "anunciar"], atividadeDono: "2026-12-18T10:00:00Z", atividadeMorador: "2026-12-17T10:00:00Z" }), "owner");
  assert.equal(modoDaPrimeiraEntrada({ intencao: ["morar", "anunciar"], atividadeDono: "2026-12-16T10:00:00Z", atividadeMorador: "2026-12-17T10:00:00Z" }), "tenant");
  assert.equal(modoDaPrimeiraEntrada({ intencao: null, atividadeDono: "2026-12-16T10:00:00Z", atividadeMorador: null }), "owner");
  assert.equal(modoDaPrimeiraEntrada({ intencao: ["servicos"], atividadeDono: null, atividadeMorador: "2026-12-16T10:00:00Z" }), "tenant");
  // Sem intenção que decida e sem atividade (ou empate): Morador.
  assert.equal(modoDaPrimeiraEntrada({ intencao: [], atividadeDono: null, atividadeMorador: null }), "tenant");
  assert.equal(modoDaPrimeiraEntrada({ intencao: null, atividadeDono: "2026-12-16T10:00:00Z", atividadeMorador: "2026-12-16T10:00:00Z" }), "tenant");
  // O servidor só lê e chama a decisão pura (os casos dela: o teste "decisão do servidor" abaixo).
  const m = ler("src/lib/data/mode-actions.ts");
  const corpo = m.slice(m.indexOf("export async function resolverModoInicial"));
  assert.match(corpo, /select\("preferred_mode, role, intencao, papel_ativo"\)/);
  assert.match(corpo, /return decidirModoInicial\(p, \{/);
  assert.match(corpo, /from\("pedidos_moradia"\)/);
  // Cada leitura chega à decisão no seu lugar (sem isto, o pedido de moradia podia ser lido e não contar).
  assert.match(corpo, /imovelMaisNovo: \(\(imovel\.data \?\? \[\]\)\[0\][^\n]*\?\.created_at \?\? null,/);
  assert.match(corpo, /interesseMaisNovo: \(\(interesse\.data \?\? \[\]\)\[0\][^\n]*\?\.created_at \?\? null,/);
  assert.match(corpo, /pedidoMaisNovo: \(\(pedido\.data \?\? \[\]\)\[0\][^\n]*\?\.criado_em \?\? null,/);
});

test("§44 regra 3: modo guardado sem o papel cai para o papel ativo, com aviso uma vez", () => {
  assert.deepEqual(modoGuardadoComPapel("owner", false), { modo: "tenant", caiu: true });
  assert.deepEqual(modoGuardadoComPapel("owner", true), { modo: "owner", caiu: false });
  assert.deepEqual(modoGuardadoComPapel("tenant", false), { modo: "tenant", caiu: false });
  assert.deepEqual(modoGuardadoComPapel(null, true), { modo: null, caiu: false });
  // O aviso: uma vez (chave local + a queda gravada no perfil), nunca em silêncio (sem aviso, nada é gravado).
  const a = ler("src/components/papel/aviso-modo-sem-papel.tsx");
  assert.match(a, /if \(!vivo \|\| !caiu\) return;/);
  assert.match(a, /setPreferredMode\("tenant"\)/);
  assert.match(a, /if \(!visto\) setAberto\(true\)/);
  assert.match(ler("src/app/(dashboard)/layout.tsx"), /<AvisoModoSemPapel \/>/);
});

const conta = (o: Partial<ContaDoMenu>): ContaDoMenu => ({
  morador: true, proprietario: false, avaliador: false, equipe: false, estadiaAtiva: false, imoveisAtivos: 0, indicacoes: false, modo: "morador", ...o,
});

test("§44 regra 4: quem tem um só papel não vê o seletor (fica só a porta do cadastro)", () => {
  assert.equal(mostraSeletorDeModo({ proprietario: false, avaliador: false }), false);
  assert.equal(mostraSeletorDeModo({ proprietario: true, avaliador: false }), true);
  assert.equal(mostraSeletorDeModo({ proprietario: false, avaliador: true }), true);
  const so = menuUnico(conta({})).seletor!;
  assert.equal(so.pilula, false);
  assert.ok(so.anunciar, "a conta sem imóvel mantém o 'Anunciar meu imóvel' (SM-4)");
  assert.equal(seletorDeModo(conta({ proprietario: true, imoveisAtivos: 1 })).pilula, true);
  // O componente não desenha a pílula (nem o "Você está como") sem `pilula`.
  const c = ler("src/components/menu-unico/seletor-de-modo.tsx");
  const i = c.indexOf("if (!seletor.pilula)");
  assert.ok(i > 0 && i < c.indexOf('role="radiogroup"'));
});

test("§44 troca silenciosa: as ferramentas partilhadas não mudam o modo e servem os dois papéis", () => {
  // Toda folha do grupo comum "Mensagens e Ferramentas" abre no modo em uso, em qualquer modo e com qualquer conta.
  for (const modo of ["morador", "proprietario"] as const) {
    const menu = menuUnico(conta({ proprietario: true, imoveisAtivos: 5, indicacoes: true, modo }));
    const grupo = menu.itens.find((i) => i.id === "mensagens-ferramentas")!;
    assert.ok(grupo, `o grupo comum aparece no modo ${modo}`);
    for (const f of grupo.filhos!) {
      assert.equal(papelDaRota(f.href, true), null, `${f.href} pertence a um papel (o modo trocaria sozinho)`);
      assert.equal(modoDaRota(f.href), null, `${f.href} decide o modo pela URL`);
    }
  }
  for (const p of FERRAMENTAS_PARTILHADAS) {
    assert.ok(ehFerramentaPartilhada(p));
    const areas: readonly string[] = [...AREA_PROPRIETARIO, ...AREA_MORADOR];
    assert.ok(!areas.some((a) => p === a || p.startsWith(a + "/")), `${p} voltou a uma área`);
  }
  // A guarda da casca (cópia da lista) também não as trata como de um papel.
  const casca = ler("src/components/layout/dashboard-shell.tsx");
  const dono = casca.slice(casca.indexOf("const OWNER_ONLY"), casca.indexOf("const TENANT_ONLY"));
  for (const p of FERRAMENTAS_PARTILHADAS) assert.ok(!dono.includes(`"${p}"`), `${p} na guarda do dono`);
  // A página das ferramentas diz que serve os dois papéis.
  assert.match(ler("src/app/(dashboard)/dashboard/ferramentas/page.tsx"), /ROTULO_FERRAMENTA_PARTILHADA/);
});

const SEM = { imovelMaisNovo: null, interesseMaisNovo: null, pedidoMaisNovo: null };
const D1 = "2026-12-10T10:00:00Z";
const D2 = "2026-12-12T10:00:00Z";
const D3 = "2026-12-14T10:00:00Z";

test("§44 decisão do servidor (decidirModoInicial): os casos da mordida 7846266113", () => {
  // R8 / R8b: o papel ativo é o modo guardado e vence o preferred_mode (nos dois sentidos).
  assert.deepEqual(decidirModoInicial({ papel_ativo: "morador", preferred_mode: "owner", role: "owner" }, { ...SEM, imovelMaisNovo: D1 }), { modo: "tenant", caiu: false });
  assert.deepEqual(decidirModoInicial({ papel_ativo: "proprietario", preferred_mode: "tenant", role: "owner" }, SEM), { modo: "owner", caiu: false });
  // Papel ativo gravado só pelo uso e preferred_mode vazio: vale o papel ativo (sem cair para a regra 1).
  assert.deepEqual(decidirModoInicial({ papel_ativo: "proprietario", preferred_mode: null, role: "tenant", intencao: ["morar"] }, { ...SEM, imovelMaisNovo: D1 }), { modo: "owner", caiu: false });
  // Sem papel ativo, o preferred_mode é o guardado.
  assert.deepEqual(decidirModoInicial({ papel_ativo: null, preferred_mode: "owner", role: "tenant", intencao: ["morar"] }, { ...SEM, imovelMaisNovo: D1 }), { modo: "owner", caiu: false });
  // R7: o Morador guardado vence a intenção e a atividade de dono.
  assert.deepEqual(decidirModoInicial({ preferred_mode: "tenant", role: "owner", intencao: ["anunciar"] }, { ...SEM, imovelMaisNovo: D3 }), { modo: "tenant", caiu: false });
  // R12: cadastro de dono (role owner) sem imóvel, com Proprietário guardado, não cai; o de morador sem imóvel cai.
  assert.deepEqual(decidirModoInicial({ preferred_mode: "owner", role: "owner" }, SEM), { modo: "owner", caiu: false });
  assert.deepEqual(decidirModoInicial({ preferred_mode: "owner", role: "admin" }, SEM), { modo: "owner", caiu: false });
  assert.deepEqual(decidirModoInicial({ papel_ativo: "proprietario", role: "tenant" }, SEM), { modo: "tenant", caiu: true });
  // A equipe sem modo guardado entra como proprietário (antes da intenção).
  assert.deepEqual(decidirModoInicial({ role: "admin", intencao: ["morar"] }, SEM), { modo: "owner", caiu: false });
  // R11: 1º acesso sem rasto → null (a pergunta da intenção); com intenção, atividade ou papel já não.
  assert.deepEqual(decidirModoInicial({ role: "tenant", intencao: null, papel_ativo: null }, SEM), { modo: null, caiu: false });
  assert.deepEqual(decidirModoInicial(null, SEM), { modo: null, caiu: false });
  assert.deepEqual(decidirModoInicial({ role: "tenant", intencao: [] }, SEM), { modo: "tenant", caiu: false });
  // S11b (remordida 7848783748): o papel ativo "parceiro" (que não é modo guardado) também gasta o 1º acesso — a conta
  // parceiro sem intenção nem atividade entra em Morador, sem a pergunta da intenção. O 1º acesso é o da fonte única.
  assert.deepEqual(decidirModoInicial({ role: "tenant", intencao: null, papel_ativo: "parceiro" }, SEM), { modo: "tenant", caiu: false });
  const fonte = ler("src/lib/papel/modo-da-entrada.ts");
  const decisao = fonte.slice(fonte.indexOf("export function decidirModoInicial"), fonte.indexOf("export function avisoJaVisto"));
  assert.match(decisao, /contaNoPrimeiroAcesso\(p\?\.intencao, p\?\.papel_ativo\)/);
  assert.deepEqual(decidirModoInicial({ role: "tenant", intencao: null }, { ...SEM, pedidoMaisNovo: D1 }), { modo: "tenant", caiu: false });
  assert.deepEqual(decidirModoInicial({ role: "tenant", intencao: null }, { ...SEM, imovelMaisNovo: D1 }), { modo: "owner", caiu: false });
  // R13: o pedido de moradia mais novo que o anúncio dá Morador (sem interesse nenhum).
  assert.deepEqual(decidirModoInicial({ role: "owner", intencao: ["morar", "anunciar"] }, { imovelMaisNovo: D2, interesseMaisNovo: null, pedidoMaisNovo: D3 }), { modo: "tenant", caiu: false });
  // R4: de dois instantes de morador conta o mais novo (o interesse antigo perde para o anúncio; o pedido novo ganha).
  assert.deepEqual(decidirModoInicial({ role: "owner", intencao: null, papel_ativo: null }, { imovelMaisNovo: D2, interesseMaisNovo: D1, pedidoMaisNovo: D3 }), { modo: "tenant", caiu: false });
  assert.deepEqual(decidirModoInicial({ role: "owner", intencao: null, papel_ativo: null }, { imovelMaisNovo: D2, interesseMaisNovo: D3, pedidoMaisNovo: D1 }), { modo: "tenant", caiu: false });
  assert.equal(maisRecente([D1, D3, D2]), D3);
  assert.equal(maisRecente([null, "lixo"]), null);
});

test("§44 regra 3, 'uma vez' (R17): a chave local marca o aviso visto e só deixa avisar uma vez", () => {
  const guardado = new Map<string, string>();
  const mem = { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v) };
  assert.equal(avisoJaVisto(mem, "k"), false, "1ª vez: avisa");
  assert.equal(guardado.get("k"), "1", "e marca");
  assert.equal(avisoJaVisto(mem, "k"), true, "2ª vez: não avisa");
  assert.equal(avisoJaVisto(mem, "outra"), false, "a chave é por conta e modo");
  assert.equal(avisoJaVisto(null, "k"), false, "sem armazenamento avisa na mesma");
  const partido = { getItem: () => { throw new Error("x"); }, setItem: () => {} };
  assert.equal(avisoJaVisto(partido, "k"), false);
  // O componente usa a decisão e só abre o aviso quando não foi visto.
  const a = ler("src/components/papel/aviso-modo-sem-papel.tsx");
  assert.match(a, /const visto = avisoJaVisto\(armazenamento, chave\);/);
  assert.match(a, /if \(!visto\) setAberto\(true\)/);
  assert.match(a, /useAuthStore\.setState\(\{ activeMode: "tenant" \}\)/);
});
