import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ESCOPO_EXCLUIR_CONTA, ESCOPO_EXPIRACAO_24H, ESCOPO_SAIR, ESCOPO_SAIR_DE_TODOS, TEXTO_SAIR_DE_TODOS } from "./escopo-saida.ts";

const raiz = new URL("../../../", import.meta.url);
const ler = (p: string) => readFileSync(new URL(p, raiz), "utf8");

test("E391 (1): Sair e expiração de 24h são locais; sair de todos e excluir a conta são globais", () => {
  assert.equal(ESCOPO_SAIR, "local");
  assert.equal(ESCOPO_EXPIRACAO_24H, "local");
  assert.equal(ESCOPO_SAIR_DE_TODOS, "global");
  assert.equal(ESCOPO_EXCLUIR_CONTA, "global");
});

test("E391 (1): cada saída da conta passa o escopo (nenhum signOut() sem argumento no cliente)", () => {
  // E1321: o "Sair" (menu da Conta e casca do painel) passou para a saída de facto do E1319 (sairDeFacto), que leva o
  // escopo do Sair; E1319: a das 24h também (terminarSessaoPorTempo, escopo das 24h). Uma sequência, o escopo de cada um.
  assert.match(ler("src/components/account/use-sair.ts"), /await sairDeFacto\(supabase\.auth\)/);
  // Asserção alterada (E1427): a saída da casca mora em lib/sessao/sair-da-casca.ts (painel e páginas públicas com sessão).
  assert.match(ler("src/lib/sessao/sair-da-casca.ts"), /await sairDeFacto\(supabase\.auth\)/);
  const saida = ler("src/lib/sessao/terminar-sessao.ts");
  assert.match(saida, /auth\.signOut\(\{ scope: escopo \}\)/);
  assert.match(saida, /return terminarDeFacto\(auth, ESCOPO_EXPIRACAO_24H, doc\);/);
  assert.match(saida, /return terminarDeFacto\(auth, ESCOPO_SAIR, doc\);/);
  assert.match(ler("src/components/auth-provider.tsx"), /await terminarSessaoPorTempo\(supabase\.auth\)/);
  const secoes = ler("src/components/account/conta-secoes.tsx");
  assert.match(secoes, /auth\.signOut\(\{ scope: ESCOPO_SAIR_DE_TODOS \}\)/);
  // Asserções alteradas (E1349): a saída de quem apaga a conta passou da DangerZone (conta-secoes) para a tela própria.
  // Asserções alteradas (ORDEM-DUET-1992, decisão 2): no sucesso, a tela termina a sessão local pela saída sem rede do
  // E1319 (sairDeFacto); as sessões dos outros aparelhos já caíram no servidor com o soft delete do Auth.
  assert.match(ler("src/components/account/apagar-conta.tsx"), /await sairDeFacto\(/);

  // Varredura: em src/components e src/app, todo `auth.signOut(` traz um escopo explícito. O padrão do Supabase
  // sem argumento é GLOBAL — um "Sair" novo sem escopo voltaria a derrubar os outros aparelhos.
  const semEscopo: string[] = [];
  const varrer = (dir: string) => {
    for (const nome of readdirSync(dir)) {
      const caminho = join(dir, nome);
      if (statSync(caminho).isDirectory()) varrer(caminho);
      else if (/\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome)) {
        if (/auth\s*\.signOut\(\s*\)/.test(readFileSync(caminho, "utf8"))) semEscopo.push(caminho);
      }
    }
  };
  varrer(fileURLToPath(new URL("src/components/", raiz)));
  varrer(fileURLToPath(new URL("src/app/", raiz)));
  assert.deepEqual(semEscopo, []);
});

test("E391 (1): 'Sair de todos os aparelhos' fica em Conta → Segurança, separado e com confirmação na página", () => {
  assert.match(ler("src/app/(dashboard)/dashboard/conta/seguranca/page.tsx"), /<SairDeTodosAparelhos \/>/);
  const secoes = ler("src/components/account/conta-secoes.tsx");
  assert.match(secoes, /export function SairDeTodosAparelhos\(\)[\s\S]*?<ConfirmarNaPagina[\s\S]*?testid="sair-de-todos"/);
  // Os tokens de push de todos os aparelhos saem ANTES do signOut global (depois dele já não há sessão para apagar).
  const corpo = secoes.slice(secoes.indexOf("export function SairDeTodosAparelhos"));
  assert.ok(corpo.indexOf("removerTodosPushTokens()") < corpo.indexOf("ESCOPO_SAIR_DE_TODOS })"));
  assert.match(ler("src/lib/data/push-actions.ts"), /export async function removerTodosPushTokens[\s\S]*?\.delete\(\)\.eq\("user_id", user\.id\)/);
  // O "Sair" do menu continua um só e diz a verdade: só este aparelho.
  assert.match(ler("src/components/account/conta-menu.tsx"), /label: "Sair", descricao: "Encerrar a sessão neste aparelho\."/);
  assert.match(TEXTO_SAIR_DE_TODOS.explicacao, /inclusive neste/);
});
