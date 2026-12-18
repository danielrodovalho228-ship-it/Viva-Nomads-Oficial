/*
  E1487, emenda variante A (decisão do Daniel de 15/12; ordem do Gerente, dona Code 4; mockup A como lei:
  docs/mockups/troca-modo-morador-proprietario.html). A frase anterior do coordenador "sem troca de modo" (E1495) deixa de
  valer: esta trava substitui a e1495-sem-troca-de-modo.test.ts.
  1. O seletor de modo mora no painel do menu, logo abaixo do cartão do perfil; as opções são os papéis da conta; a conta
     sem imóvel vê "Anunciar meu imóvel", que leva ao cadastro e não muda o modo.
  2. config/menu-por-papel.ts é a lista única: cada grupo diz de que papel é; o menu mostra os grupos do modo mais os
     comuns (Início, Mensagens, Conta, Ajuda, Sair). Nenhum grupo de outro papel aparece em modo nenhum.
  3. A troca grava o papel no perfil (usarPapel, o campo da escolha de papel), fecha o menu e abre o Início do modo sem
     recarregar. As abas de baixo e a faixa trocam pela área da tela (papelDaBarra, a regra que já existia).
  4. Modo de entrada: o contexto primeiro (a tela de um papel abre nesse modo); sem contexto, o último usado.
  5. O interruptor antigo do Início fica estacionado (existe, nada o desenha); o endereço antigo (?modo=) abre o Início do
     modo pedido, dentro do site.
  6. Mensagens e sino: tudo, com o papel de cada item; tocar abre no modo certo.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { GRUPOS_DO_MENU, PAPEL_DOS_GRUPOS, grupoNoModo, type ModoDoMenu } from "../../config/menu-por-papel.ts";
import { ANUNCIAR_DO_SELETOR, DICAS_DO_MODO, INICIO_DO_MODO, linhasDoConvite, menuUnico, modoDaVisaoGeral, seletorDeModo, type ContaDoMenu } from "./menu-unico.ts";
import { modoDoItem, rotuloDoPapelDoItem, trocaAoAbrir } from "./modo-do-item.ts";
import { papelDaBarra } from "../nav-mobile.ts";
import { modoDaRota } from "../papel/modo-da-rota.ts";
import { abasDoPapelPainel, ABAS_MORADOR, ABAS_PROPRIETARIO } from "../../config/abas-painel.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const fonte = (rel: string) => fonteSemComentarios(readFileSync(join(RAIZ, rel), "utf8"));

const base: ContaDoMenu = { morador: true, proprietario: false, avaliador: false, equipe: false, estadiaAtiva: false, imoveisAtivos: 0, indicacoes: false };
const CONTAS: Record<string, ContaDoMenu> = {
  "só morador": base,
  "morador e dono": { ...base, proprietario: true, imoveisAtivos: 4 },
  "dono e avaliador": { ...base, proprietario: true, avaliador: true, imoveisAtivos: 1 },
  "equipe dona": { ...base, proprietario: true, equipe: true },
};
const MODOS: ModoDoMenu[] = ["morador", "proprietario", "parceiro"];
const ID_DO_GRUPO: Record<string, keyof typeof GRUPOS_DO_MENU> = {
  inicio: "inicio",
  moradia: "moradia",
  imoveis: "imoveis",
  dinheiro: "dinheiro",
  "mensagens-ferramentas": "mensagensEFerramentas",
  avaliador: "avaliador",
  conta: "conta",
  ajuda: "ajuda",
};

test("E1487-A 2. cada grupo do menu diz de que papel é (lista única) e os comuns são Início, Mensagens, Conta, Ajuda e Sair", () => {
  assert.deepEqual(Object.keys(PAPEL_DOS_GRUPOS).sort(), Object.keys(GRUPOS_DO_MENU).sort(), "todos os grupos têm papel");
  const comuns = Object.entries(PAPEL_DOS_GRUPOS).filter(([, p]) => p === "comum").map(([g]) => g).sort();
  assert.deepEqual(comuns, ["ajuda", "conta", "inicio", "mensagensEFerramentas", "sair"]);
  assert.equal(PAPEL_DOS_GRUPOS.moradia, "morador");
  assert.equal(PAPEL_DOS_GRUPOS.imoveis, "proprietario");
  assert.equal(PAPEL_DOS_GRUPOS.dinheiro, "proprietario");
  assert.equal(PAPEL_DOS_GRUPOS.avaliador, "parceiro");
  assert.equal(grupoNoModo("moradia", "proprietario"), false);
  assert.equal(grupoNoModo("conta", "parceiro"), true);
});

test("E1487-A 2b. nenhum grupo de outro papel aparece, em modo nenhum, em conta nenhuma; os do modo e os comuns, sim", () => {
  for (const [nome, conta] of Object.entries(CONTAS))
    for (const modo of MODOS) {
      const m = menuUnico({ ...conta, modo });
      const efetivo = m.seletor!.opcoes.find((o) => o.ativo)!.papel;
      for (const item of m.itens) {
        const g = ID_DO_GRUPO[item.id];
        if (!g) continue; // a porta da equipe e o "Anuncie" (comuns)
        assert.ok(grupoNoModo(g, efetivo), `${nome}, modo ${modo}: o grupo ${item.id} é do papel ${PAPEL_DOS_GRUPOS[g]}`);
      }
      const ids = m.itens.map((i) => i.id);
      for (const comum of ["inicio", "mensagens-ferramentas", "conta", "ajuda"]) assert.ok(ids.includes(comum), `${nome}, ${modo}: ${comum}`);
      assert.equal(m.sair.id, "sair");
    }
  // O modo do dono: Meus imóveis e Contratos e dinheiro, sem Minha moradia; o do morador: o contrário.
  const dono = CONTAS["morador e dono"];
  const ids = (modo: ModoDoMenu) => menuUnico({ ...dono, modo }).itens.map((i) => i.id);
  assert.ok(ids("proprietario").includes("imoveis") && ids("proprietario").includes("dinheiro") && !ids("proprietario").includes("moradia"));
  assert.ok(ids("morador").includes("moradia") && !ids("morador").includes("imoveis") && !ids("morador").includes("dinheiro"));
  const aval = menuUnico({ ...CONTAS["dono e avaliador"], modo: "parceiro" });
  assert.deepEqual(aval.itens.filter((i) => ID_DO_GRUPO[i.id] && PAPEL_DOS_GRUPOS[ID_DO_GRUPO[i.id]] !== "comum").map((i) => i.id), ["avaliador"]);
  assert.equal(aval.itens.find((i) => i.id === "inicio")!.href, INICIO_DO_MODO.parceiro, "o Início do avaliador é o painel dele");
  // Um modo que a conta não tem não abre grupos dele: cai no morador.
  assert.ok(!menuUnico({ ...base, modo: "proprietario" }).itens.some((i) => i.id === "imoveis"));
});

test("E1487-A 1. o seletor: as opções são os papéis da conta, a ativa é a do modo, a dica é a do mockup", () => {
  const s = (c: ContaDoMenu, modo: ModoDoMenu) => seletorDeModo({ ...c, modo }, modo);
  assert.deepEqual(s(CONTAS["morador e dono"], "proprietario").opcoes.map((o) => [o.papel, o.rotulo, o.ativo]), [
    ["morador", "Morador", false],
    ["proprietario", "Proprietário", true],
  ]);
  assert.deepEqual(s(CONTAS["dono e avaliador"], "morador").opcoes.map((o) => o.papel), ["morador", "proprietario", "parceiro"]);
  assert.equal(DICAS_DO_MODO.morador, "Vendo a Viva como quem procura onde morar.");
  assert.equal(DICAS_DO_MODO.proprietario, "Vendo a Viva como quem anuncia e recebe.");
  assert.equal(s(CONTAS["morador e dono"], "morador").dica, DICAS_DO_MODO.morador);
  assert.equal(s(CONTAS["morador e dono"], "morador").anunciar, null, "quem tem imóvel não vê o convite");
});

test("E1487-A 1b. a conta só de morador vê 'Anunciar meu imóvel', que leva ao cadastro e não muda o modo", () => {
  const sel = menuUnico({ ...base, modo: "morador" }).seletor!;
  assert.deepEqual(sel.opcoes.map((o) => o.papel), ["morador"]);
  assert.deepEqual(sel.anunciar, { rotulo: "Anunciar meu imóvel", href: "/dashboard/imoveis/novo" });
  assert.ok(existsSync(join(RAIZ, "src/app/(dashboard)/dashboard/imoveis/novo")), "a rota do cadastro existe");
  assert.equal(ANUNCIAR_DO_SELETOR.href, "/dashboard/imoveis/novo");
  // No componente, o convite é um link (Link href) e não chama a troca.
  const c = fonte("src/components/menu-unico/seletor-de-modo.tsx");
  const anunciar = c.slice(c.indexOf("{seletor.anunciar && ("), c.indexOf('data-testid="mu-seletor-anunciar"'));
  assert.match(anunciar, /<Link\s+href=\{seletor\.anunciar\.href\}/);
  assert.doesNotMatch(anunciar, /trocar/, "o convite não muda o modo");
});

test("E1487-A 1d. o convite cabe na metade livre da pílula: duas linhas, 11,8 px, sem enchimento lateral (Pista 4, SM-3)", () => {
  // Numa linha, "Anunciar meu imóvel" não deixa 8 px ao polegar e à borda a 360. A folga medida é da t2512 (360 e 390).
  assert.deepEqual(linhasDoConvite(ANUNCIAR_DO_SELETOR.rotulo), ["Anunciar", "meu imóvel"]);
  const c = fonte("src/components/menu-unico/seletor-de-modo.tsx");
  const link = c.slice(c.indexOf('data-testid="mu-seletor-anunciar"'), c.indexOf("</Link>"));
  assert.match(link, /linhasDoConvite\(seletor\.anunciar\.rotulo\)\.map/, "o convite é desenhado nas duas linhas");
  const est = fonte("src/lib/menu-unico/seletor-estilo.ts");
  const classe = /anunciar: "([^"]+)"/.exec(est)?.[1] ?? "";
  for (const t of ["flex-col", "flex-1", "min-w-0", "justify-center", "text-center", "text-[11.8px]"]) {
    assert.ok(classe.split(" ").includes(t), `o convite tem ${t}`);
  }
  assert.doesNotMatch(classe, /(^| )p[xlr]?-/, "sem enchimento lateral: a célula fica do tamanho da do Morador");
});

test("E1487-A 1c. o seletor fica logo abaixo do cartão do perfil, com o desenho do mockup A", () => {
  const p = fonte("src/components/menu-unico/pecas.tsx");
  const painel = p.slice(p.indexOf("export function PainelMenuUnico"));
  const cartao = painel.indexOf('data-testid="mu-cartao-perfil"');
  const fimDoCartao = painel.indexOf("</Destino>", cartao);
  const seletor = painel.indexOf("{seletor}");
  const lista = painel.indexOf('data-testid="mu-rolagem"');
  assert.ok(cartao > 0 && fimDoCartao < seletor && seletor < lista, "cartão → seletor → lista");
  assert.equal(painel.slice(fimDoCartao + "</Destino>".length, seletor).trim(), "", "nada entre o cartão e o seletor");
  const c = fonte("src/components/menu-unico/seletor-de-modo.tsx") + fonte("src/lib/menu-unico/seletor-estilo.ts");
  assert.match(fonte("src/components/menu-unico/seletor-de-modo.tsx"), /className=\{EST_SELETOR\.bloco\}/, "os estilos do mockup vêm do ficheiro de exceções");
  // Os valores do bloco .modo do mockup (a trava de píxeis t2512 confere o desenho a 390 e a 1280).
  for (const v of ["mt-[14px]", "px-[10px]", "pb-[11px]", "pt-[10px]", "h-[46px]", "bg-[#eef4f2]", "border-[#dce5e2]", "bg-[#0b5136]", "h-9", "motion-safe:transition-transform", "text-[13.5px]", "text-[11.8px]", "tracking-[0.8px]"])
    assert.ok(c.includes(v), `o seletor usa ${v}`);
  assert.match(c, /Você está como/);
  assert.doesNotMatch(c, /NOVO|border-dashed/, "a etiqueta NOVO e o tracejado são marcas do mockup, não da tela");
  const casca = fonte("src/components/menu-unico/menu-unico-da-casca.tsx");
  assert.match(casca, /seletor=\{menu\.seletor && <SeletorDeModoDoMenu /);
});

test("E1487-A 3. a troca grava o papel (usarPapel), fecha o menu e abre o Início do modo sem recarregar", () => {
  const casca = fonte("src/components/menu-unico/menu-unico-da-casca.tsx");
  // ASSERÇÃO ALTERADA (o trio, ponto 3): o menu do modo leva também o que aguarda (a loja do sino) para o ponto do seletor.
  assert.match(casca, /const menu = menuUnico\(\{ \.\.\.conta, modo, aguardando: sino\.aguardando \}\)/, "o menu é o do modo");
  assert.match(casca, /const modoDaBarra: ModoDoMenu = barra\.papel \?\? "morador"/, "o modo do menu é o papel da barra e da faixa");
  assert.match(casca, /void troca\.trocar\(papel\)/);
  assert.match(casca, /window\.setTimeout\(\(\) => setAberto\(false\), DURACAO_TROCA_DE_MODO_MS\)/, "fecha o menu ao fim da transição");
  const troca = fonte("src/components/papel/use-troca-papel.ts");
  assert.match(troca, /await usarPapel\(papel\)/, "grava no perfil (o campo da escolha de papel)");
  assert.match(troca, /setPapel\(papel\)/, "o quadro troca na hora");
  assert.match(troca, /router\.push\(painelDoPapel\(papel\)\)/, "navega dentro do site");
  for (const rel of ["src/components/menu-unico/menu-unico-da-casca.tsx", "src/components/papel/use-troca-papel.ts", "src/components/menu-unico/seletor-de-modo.tsx"])
    assert.doesNotMatch(fonte(rel), /location\.(assign|reload|href\s*=)/, `${rel}: sem recarregar`);
  const shell = fonte("src/components/layout/dashboard-shell.tsx");
  const ir = shell.slice(shell.indexOf("async function irParaModo"), shell.indexOf("}", shell.indexOf('router.replace("/dashboard")')));
  assert.match(ir, /setActiveMode\(alvo\)/);
  assert.match(ir, /router\.replace\("\/dashboard"\)/);
  assert.doesNotMatch(ir, /location\./, "o endereço antigo também não recarrega");
});

test("E1487-A 3b. as abas de baixo e a faixa trocam pela área da tela e pelo modo (papelDaBarra), não pela conta", () => {
  const hook = fonte("src/components/layout/use-barra-do-papel.ts");
  // §44 regra 2 (asserção alterada): a área da tela decide a barra, salvo com a ligação para o outro modo por confirmar
  // (caminhoDoPapel, lib/papel/confirmar-ligacao.ts) — aí a barra fica no modo escolhido até a pessoa tocar em "Mudar".
  assert.match(hook, /papelDaBarra\(\{ admin: user\?\.role === "admin", modo, parceiroAprovado, preferenciaParceiro, pathname: caminhoDoPapel\(pathname, ligacaoPendente\) \}\)/);
  assert.doesNotMatch(hook, /papelDasAbasDaConta/);
  const abas = (modo: "owner" | "tenant", pathname: string) => abasDoPapelPainel(papelDaBarra({ admin: false, modo, parceiroAprovado: false, pathname }));
  assert.equal(abas("owner", "/dashboard"), ABAS_PROPRIETARIO, "o modo dono no Início: as abas do dono");
  assert.equal(abas("tenant", "/dashboard"), ABAS_MORADOR, "o modo morador no Início: as do morador");
  assert.equal(abas("tenant", "/dashboard/leads"), ABAS_PROPRIETARIO, "a tela do dono abre com a barra do dono");
});

test("E1487-A 4. modo de entrada: o contexto primeiro (a tela de um papel), depois o último usado", () => {
  assert.equal(modoDaRota("/dashboard/leads"), "owner", "link para a tela do dono abre no modo proprietário");
  assert.equal(modoDaRota("/dashboard/pedidos"), "tenant");
  assert.equal(modoDaRota("/dashboard"), null, "o Início não tem contexto: vale o último usado");
  assert.equal(modoDaRota("/dashboard/mensagens"), null);
  const roles = fonte("src/lib/roles.ts");
  // §44 regra 2 (asserção alterada): o contexto vale quando não há ligação por confirmar; a ligação para o OUTRO modo,
  // numa conta com os dois papéis, pergunta primeiro (lib/papel/confirmar-ligacao.ts) e fica no modo escolhido até lá.
  assert.match(roles, /mode: modoComLigacao\(daArea, escolhido, ligacao\)/, "contexto (livre ou confirmado), senão o modo guardado");
});

test("E1487-A 5. o interruptor antigo está estacionado (existe, nada o desenha) e o endereço antigo abre o modo pedido", () => {
  assert.ok(existsSync(join(RAIZ, "src/components/painel/interruptor-modo.tsx")), "estacionado, não apagado");
  const achados: string[] = [];
  const andar = (dir: string) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) andar(p);
      else if (/\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) && !p.endsWith("interruptor-modo.tsx")) {
        const t = fonteSemComentarios(readFileSync(p, "utf8"));
        if (/painel\/interruptor-modo|<InterruptorModo\b|inicio-modo/.test(t)) achados.push(p.slice(RAIZ.length));
      }
    }
  };
  andar(join(RAIZ, "src"));
  assert.deepEqual(achados, [], "nenhuma tela importa nem desenha o interruptor antigo");
  assert.equal(modoDaVisaoGeral("/dashboard?modo=proprietario"), "owner");
  assert.equal(modoDaVisaoGeral("/dashboard?modo=morador"), "tenant");
  assert.equal(modoDaVisaoGeral("/dashboard"), null);
  const shell = fonte("src/components/layout/dashboard-shell.tsx");
  assert.match(shell, /const alvo = modoDaVisaoGeral\(`\$\{window\.location\.pathname\}\$\{window\.location\.search\}`\);\s*if \(alvo\) void irParaModo\(alvo\);/);
});

test("E1487-A 6. Mensagens e sino: cada item com o papel; tocar abre no modo do papel", () => {
  assert.equal(modoDoItem("inquilino"), "tenant");
  assert.equal(modoDoItem("proprietario"), "owner");
  assert.equal(modoDoItem("suporte"), null);
  assert.equal(modoDoItem("parceiros"), null);
  assert.equal(rotuloDoPapelDoItem("proprietario"), "Como proprietário");
  assert.equal(rotuloDoPapelDoItem("inquilino"), "Como morador");
  assert.equal(trocaAoAbrir({ papel: "proprietario", modoAtual: "tenant", isOwner: true }), "owner", "a conversa do dono abre no modo dono");
  assert.equal(trocaAoAbrir({ papel: "inquilino", modoAtual: "owner", isOwner: true }), "tenant");
  assert.equal(trocaAoAbrir({ papel: "proprietario", modoAtual: "owner", isOwner: true }), null, "já no modo certo");
  assert.equal(trocaAoAbrir({ papel: "proprietario", modoAtual: "tenant", isOwner: false }), null, "sem o papel, não troca");
  const msg = fonte("src/app/(dashboard)/dashboard/mensagens/messages-client.tsx");
  const abrir = msg.slice(msg.indexOf("function openConversation"), msg.indexOf("async function submit"));
  assert.match(abrir, /trocaAoAbrir\(\{ papel: conversations\.find\(\(c\) => c\.id === id\)\?\.papel/);
  assert.match(abrir, /setActiveMode\(alvo\)/);
  assert.match(msg, /data-testid="mensagens-papel-do-item"/);
  assert.doesNotMatch(msg, /filtrosVisiveis\([^)]*\)\.filter|visiveis\.filter\(\(c\) => c\.papel ===/, "a caixa não esconde conversas pelo modo");
  const sino = fonte("src/components/painel/sino-avisos.tsx");
  const ir = sino.slice(sino.indexOf("export function marcarLidoEIr"));
  assert.match(ir.slice(0, 200), /abrirNoModoDoAviso\(a\)/, "o toque no aviso troca para o modo do papel");
  assert.match(sino, /data-testid="sino-papel-do-item"/);
});
