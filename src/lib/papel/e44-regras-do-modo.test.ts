/*
  §44 (fecho do menu, frente (a)) — um teste por regra (1, 3 e 4) e a cura da troca silenciosa nas ferramentas
  partilhadas. As provas ao vivo com as contas de teste: tests/e2e/specs/t2600-e44-regras-do-modo.spec.ts.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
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
  // O servidor segue esta ordem: guardado (regra 3) → equipe → intenção → atividade → Morador.
  const m = ler("src/lib/data/mode-actions.ts");
  const corpo = m.slice(m.indexOf("export async function resolverModoInicial"));
  const ordem = ["modoGuardadoComPapel(pm", 'role === "admin") return', "modoDaIntencao(p?.intencao)", "modoDaPrimeiraEntrada({"];
  const posicoes = ordem.map((t) => corpo.indexOf(t));
  assert.ok(posicoes.every((p) => p > 0), `faltou um passo: ${posicoes}`);
  assert.deepEqual([...posicoes].sort((a, b) => a - b), posicoes);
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
