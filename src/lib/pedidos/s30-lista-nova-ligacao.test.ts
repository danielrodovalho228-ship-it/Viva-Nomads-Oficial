/*
  §30 (18/12): a ligação da lista nova dos Pedidos. A página escolhe pela flag (desligada, a lista de antes); a tela nova
  só desenha o que sai de lista-nova.ts, com os dados das funções que já existem, e não perde nenhuma regra decidida.
  Roda: node --test --experimental-strip-types src/lib/pedidos/s30-lista-nova-ligacao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const PAGINA = "src/app/(dashboard)/dashboard/pedidos/page.tsx";
const NOVA = "src/app/(dashboard)/dashboard/pedidos/lista-pedidos-nova.tsx";

test("a flag nasce desligada e a página só mostra a lista nova com ela ligada", () => {
  assert.match(ler("src/lib/flags.ts"), /export const PEDIDOS_LISTA_NOVA = process\.env\.NEXT_PUBLIC_PEDIDOS_LISTA_NOVA === "on";/);
  const p = ler(PAGINA);
  assert.match(p, /import \{ PEDIDOS_LISTA_NOVA \} from "@\/lib\/flags";/);
  assert.match(p, /\{PEDIDOS_LISTA_NOVA \? \(\s*<ListaPedidosNova /, "ligada → a lista nova (nunca ao contrário)");
  assert.match(p, /<PedidosClient pedidos=\{pedidos\} respostas=\{respostas\} prefs=\{prefs\} \/>/, "desligada, fica a lista de antes");
  // Os mesmos dados de antes: nenhuma leitura nova.
  assert.match(p, /getMeusPedidos\(\{ exigir: true \}\)/);
  assert.match(p, /getRespostasRecebidas\(\)/);
  assert.match(p, /getNotifPrefs\(\)\.catch\(\(\) => null\)/);
});

test("a tela nova desenha o mockup a partir de lista-nova.ts (textos das constantes, nada escrito à mão)", () => {
  const s = ler(NOVA);
  assert.match(s, /from "@\/lib\/pedidos\/lista-nova"/);
  for (const f of ["contagemDePedidos", "estadoDoCartao", "linhasDoCartao", "resumoDoCartao", "acoesDoCartao", "fotoDoPedido", "tituloDoCartao"])
    assert.match(s, new RegExp(`\\b${f}\\(`), f);
  for (const t of ["titulo", "novo", "verCompativeis", "verRespostas", "editar", "encerrar", "reativar", "nota"])
    assert.match(s, new RegExp(`T\\.${t}\\b`), t);
  assert.doesNotMatch(s, />\s*(Meus pedidos|Editar|Encerrar|Reativar pedido|Ver imóveis compatíveis)\s*</, "o texto do mockup vem das constantes");
});

test("as regras decididas continuam na lista nova", () => {
  const s = ler(NOVA);
  // E1418 F2: o limite de pedidos fecha a porta do novo com o porquê.
  assert.match(s, /podePublicarOutro\(/);
  assert.match(s, /\{temVaga \? \(\s*<Link\s+href="\/dashboard\/pedidos\/novo"[\s\S]*?\) : \(\s*<p[^>]*data-testid="pedidos-limite"[^>]*>\s*\{TEXTO_LIMITE_CHEIO\}/, "com vaga, o botão; cheio, o porquê no lugar do botão");
  // Encerrar: o mesmo da tela "O meu pedido" (excluirPedido), sempre com confirmação na página.
  // O botão Encerrar só abre a confirmação; excluirPedido corre uma vez só, dentro dela.
  assert.match(s, /onClick=\{\(\) => setConfirmarEncerrar\(p\.id\)\} data-testid="pedido-encerrar"/);
  assert.equal(s.match(/excluirPedido\(/g)?.length, 1);
  assert.ok(s.indexOf("excluirPedido(p.id)") > s.indexOf('data-testid="pedido-encerrar-confirmar"'), "excluir só dentro da confirmação");
  assert.match(s, /data-testid="pedido-encerrar-confirmacao"/);
  assert.match(s, /TEXTO_ENCERRAR_CONFIRMA/);
  // Reativar o pausado (pausarPedido(id, false)) e renovar o expirado (renovarPedido).
  assert.match(s, /pausarPedido\(p\.id, false\)/);
  assert.match(s, /renovarPedido\(p\.id\)/);
  // Prompt 30: o aviso de renovar perto do fim.
  assert.match(s, /TEXTO_AVISO_RENOVAR/);
  // As respostas (aceitar e recusar) continuam a abrir-se na lista.
  assert.match(s, /aceitarResposta\(r\.id\)/);
  assert.match(s, /recusarResposta\(r\.id\)/);
  // Achado 54: a preferência de e-mail, e o "Problema com isto" de cada pedido.
  assert.match(s, /<NotifPrefs inicial=\{prefs\} \/>/);
  assert.match(s, /<ProblemaComIsto tipo="pedido" id=\{p\.id\}/);
  // Lista vazia: o bloco vazio de sempre (uma porta só).
  assert.match(s, /VAZIOS_ONBOARDING\.pedidosMorador/);
  // Links da casa (#4865).
  assert.doesNotMatch(s, /from "next\/link"/);
});

// Cura da mordida da Pista 3 (#4876, 7840645068), L16: depois de cada ação a lista volta a ler o servidor
// (router.refresh), senão reativar, renovar, aceitar ou recusar deixam o cartão no estado antigo até recarregar.
test("cada ação da lista nova passa por run(), e run() refaz a leitura do servidor depois da ação", () => {
  const s = ler(NOVA);
  const corpo = s.match(/async function run\([^)]*\)[^{]*\{([\s\S]*?)\n  \}/)?.[1] ?? "";
  assert.ok(corpo, "a função run existe");
  const iFn = corpo.indexOf("await fn()");
  const iRefresh = corpo.indexOf("router.refresh()");
  assert.ok(iFn >= 0 && iRefresh > iFn, "router.refresh() depois de await fn()");
  assert.doesNotMatch(corpo.slice(iFn, iRefresh), /return\b/, "nenhum return antes do refresh");
  assert.match(s, /const router = useRouter\(\)/);
  for (const acao of ["renovarPedido(p.id)", "pausarPedido(p.id, false)", "aceitarResposta(r.id)", "recusarResposta(r.id)", "excluirPedido(p.id)"]) {
    const n = s.split(acao).length - 1;
    const viaRun = s.split(`() => ${acao})`).length - 1;
    assert.ok(n > 0 && n === viaRun, `${acao}: ${n} chamada(s), ${viaRun} por run()`);
  }
});

test("a confirmação de encerrar tem um texto só, nas duas telas", () => {
  assert.match(ler("src/lib/pedidos/vida-pedido.ts"), /export const TEXTO_ENCERRAR_CONFIRMA =\s*"Encerrar tira o pedido do mural\. As conversas que ele abriu ficam em Mensagens\.";/);
  assert.match(ler("src/app/(dashboard)/dashboard/pedidos/[id]/meu-pedido-client.tsx"), /\{TEXTO_ENCERRAR_CONFIRMA\}/);
});

test("o mockup aprovado está no repositório, igual ao do Drive (17/12), com as notas do §30 ao lado", () => {
  const m = ler("docs/mockups-pedidos/e1422-meus-pedidos-17-12.html");
  assert.match(m, /Meus pedidos: primeira tela refeita no padrão aprovado/);
  assert.match(m, /A tela dos Pedidos refeita a 17\/12/);
  const n = ler("docs/mockups-pedidos/e1422-meus-pedidos-17-12-NOTAS.md");
  for (const choque of ["meses", "Encerrar", "Pausado", "Fechado", "foto", "compatíveis"]) assert.match(n, new RegExp(choque), choque);
});

// §30 (19/12, fecho da lista): «N imóveis compatíveis agora» lê a contagem de agora, só para os pedidos ativos da
// própria pessoa, e só com a lista nova ligada; a lista de antes fica com os mesmos dados de sempre.
test("a lista nova lê os compatíveis de agora dos pedidos ativos (só com a flag ligada)", () => {
  const p = ler(PAGINA);
  assert.match(p, /import \{ compativeisAgoraDosPedidos \} from "@\/lib\/data\/pedidos-compat";/);
  assert.match(p, /PEDIDOS_LISTA_NOVA\s*\?\s*await compativeisAgoraDosPedidos\(\s*pedidos\.filter\(\(p\) => p\.status === "ativo"\)\.map\(\(p\) => p\.id\)\s*\)\s*:\s*null/, "só os ativos, só com a flag");
  assert.match(p, /<ListaPedidosNova pedidos=\{comAgora\}/, "a lista nova recebe os pedidos com a contagem de agora");
  assert.match(p, /compativeis_agora: agora\?\.get\(p\.id\) \?\? null/, "pedido sem leitura → null (o número guardado)");
  const c = ler("src/lib/data/pedidos-compat.ts");
  const f = c.match(/export async function compativeisAgoraDosPedidos\([\s\S]*?\n\}\n/)?.[0] ?? "";
  assert.ok(f, "a função existe em pedidos-compat (só do servidor)");
  assert.match(f, /createAdminClient\(\)/);
  assert.match(f, /\.rpc\("compatibilidade_pedidos", \{ p_pedido: id, p_imovel: null, p_dono: null \}\)/, "a mesma função do banco do aviso aos donos");
  assert.match(f, /if \(error\) continue;/, "a leitura que falha não vira zero");
  assert.match(f, /contarCompativeisAgora\(/);
  assert.doesNotMatch(c, /^"use server";/m, "não é Server Action: ninguém a chama do navegador com ids alheios");
});
