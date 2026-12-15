/*
  E1372 — a tela do credenciamento do avaliador IDÊNTICA ao mockup aprovado pelo Daniel
  (credenciamento-avaliador-mockup.html; ordem do Gerente, 09/12/2026).
  - Topo novo: a casa com o selo e "5 passos e você está dentro".
  - Os 5 passos como linhas com desenho próprio, número em medalhão e frase de apoio; o passo 1 leva o seu complemento em pílula.
  - A pendência sai do formulário para um aviso com botão.
  - Os requisitos viram lista com marcas; a nota "Um só pedido" no telemóvel (no computador, no topo).
  - No telemóvel: topo → passos → pendência → pedido. No computador: topo → pendência → [passos | pedido].
  - Medidas e cores do <style> do mockup (EST); a fonte continua a da casa.
  Roda: node --test src/lib/vistoria/e1372-credenciamento-como-o-mockup.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { APOIO_PASSO, complementoPassoIdentidade, textoPendenciaIdentidade, NOTA_JA_PARCEIRO, NOTA_SO_CNPJ, NOTA_PEDIDO_UNICO, PENDENCIA_IDENTIDADE, REQUISITOS_CREDENCIAMENTO, TOPO_CREDENCIAMENTO } from "./telas-exibicao.ts";
import { EST } from "./credenciamento-estilo.ts";
import { painelMostraVoltar } from "../navegacao/voltar-painel.ts";

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8"));
const PAGINA = ler("app/(dashboard)/dashboard/parceiro/avaliacao/page.tsx");
const DESENHOS = ler("components/avaliadores/credenciamento-desenhos.tsx");
const PEDIDO = PAGINA.slice(PAGINA.indexOf("if (!cred) {"), PAGINA.indexOf("const { data: pedidos"));
const LISTA = PAGINA.slice(PAGINA.indexOf("function ListaPassos("), PAGINA.indexOf("function PassosCredenciamento("));
const pos = (s: string, onde = PEDIDO) => {
  const i = onde.indexOf(s);
  assert.ok(i >= 0, `falta: ${s}`);
  return i;
};

test("E1372 textos: os do mockup, palavra por palavra", () => {
  assert.deepEqual(TOPO_CREDENCIAMENTO, {
    titulo: "5 passos e você está dentro",
    texto: "Quem avalia com o selo da Viva ganha a confiança de quem anuncia.",
    pedidoSo: "O credenciamento é um pedido só: os seus dados de parceiro e os do credenciamento vão juntos, e a Viva aprova os dois de uma vez.",
  });
  assert.deepEqual(APOIO_PASSO, {
    experiencia: "A sua trajetória em avaliações, contada e confirmada.",
    conduta: "As regras de quem avalia em nome da confiança da Viva.",
    relacoes: "Transparência sobre ligações com proprietários e imóveis.",
    teste: "Uma primeira avaliação, revista pela nossa equipe.",
  });
  assert.deepEqual(PENDENCIA_IDENTIDADE, {
    titulo: "Falta verificar a sua identidade",
    texto: "Você pode mandar o pedido e fazer a avaliação de teste agora; a ativação espera a verificação.",
    acao: "Verificar a identidade",
  });
  assert.deepEqual(
    REQUISITOS_CREDENCIAMENTO.map((r) => r.forte + (r.resto ?? "")),
    ["Identidade verificada", "CNPJ válido — CPF não é aceito", "Experiência comprovada", "Uma avaliação de teste revisada pela Viva, antes da primeira real"],
  );
  assert.equal(NOTA_PEDIDO_UNICO.forte + NOTA_PEDIDO_UNICO.resto, "Um só pedido: os dados de parceiro e os do credenciamento vão juntos, e a Viva aprova os dois de uma vez.");
  assert.equal(NOTA_JA_PARCEIRO, "Você já é parceiro: mande só os dados do credenciamento.");
});

test("E1372 medidas e cores: as do <style> do mockup", () => {
  const tem = (chave: keyof typeof EST, ...classes: string[]) => {
    for (const c of classes) assert.ok(EST[chave].split(" ").includes(c), `${chave} sem ${c}`);
  };
  tem("titulo", "text-[30px]", "lg:text-[34px]", "font-extrabold", "leading-[1.15]");
  tem("subtitulo", "text-[17px]", "lg:text-[18px]", "leading-[1.55]", "lg:max-w-[560px]");
  tem("topo", "rounded-[18px]", "border-[#d9e2e0]", "bg-[#eef3f2]", "px-[18px]", "py-4", "gap-4");
  tem("topoDesenho", "h-[86px]", "w-[86px]", "lg:h-[104px]", "lg:w-[104px]");
  tem("topoTitulo", "text-[18px]", "lg:text-[20px]", "font-extrabold");
  tem("topoTexto", "text-[15.5px]", "lg:text-[16.5px]", "text-[#5b7183]");
  tem("cartao", "rounded-[18px]", "border-[#d9e2e0]", "bg-white", "p-5");
  tem("cartaoTitulo", "text-[21px]", "font-extrabold", "mb-1.5");
  tem("cartaoSub", "text-[15.5px]", "mb-3.5", "text-[#5b7183]");
  tem("passo", "gap-3.5", "py-[13px]", "border-[#eef3f2]", "first:border-t-0");
  tem("passoIcone", "h-[52px]", "w-[52px]", "rounded-[14px]");
  tem("passoTitulo", "text-[17.5px]", "font-bold", "leading-[1.35]");
  tem("passoApoio", "text-[15px]", "text-[#5b7183]");
  tem("passoNumero", "h-6", "w-6", "rounded-full", "bg-[#0f766e]", "text-[14px]", "font-extrabold", "text-white");
  tem("passoChip", "bg-[#fdf3e0]", "text-[#8a5a12]", "border-[#f0d9a8]", "text-[13.5px]", "font-bold", "rounded-full");
  tem("pendencia", "rounded-[18px]", "border-[1.5px]", "border-[#f2a93b]", "bg-[#fdf6e3]", "px-5", "py-[18px]");
  tem("pendenciaTitulo", "text-[18px]", "font-extrabold");
  // Único desvio ao mockup (Gerente, 09/12/2026): o botão da pendência é o secundário da casa; do mockup fica o lugar.
  assert.equal(EST.botaoPendencia, "mt-3 w-full lg:w-auto");
  tem("requisito", "gap-3", "py-[9px]");
  tem("requisitoMarca", "h-[26px]", "w-[26px]", "rounded-full", "bg-[#e5f4e9]");
  tem("requisitoTexto", "text-[16.5px]");
  tem("nota", "rounded-[12px]", "bg-[#eef3f2]", "text-[15px]");
  tem("rotulo", "text-[16px]", "font-bold", "mt-4", "mb-2");
  tem("campo", "rounded-[14px]", "border-[1.5px]", "border-[#d9e2e0]", "px-4", "py-[15px]", "text-[17px]");
  tem("linhaInfoTexto", "text-[15px]", "text-[#5b7183]");
  // Sem sombras: bordas, como manda o padrão da casa.
  for (const v of Object.values(EST)) assert.doesNotMatch(v, /shadow/);
});

test("E1372 desenhos: os do mockup, traço a traço, decorativos", () => {
  for (const d of [
    "M14 44 L34 28 L54 44 V74 a3 3 0 0 1 -3 3 H17 a3 3 0 0 1 -3 -3 Z",
    "M58 45 l-2 8 6-3.5 L68 53 l-2-8",
    "M8 28c1.2-3.4 3.4-5 6-5s4.8 1.6 6 5",
    "M15 21 l-3 12 8-4 8 4-3-12",
    "M24 29l2.5 2.5L32 26",
    "M4 32c1-6 5-9 10-9 2.5 0 4.6.8 6.2 2.3M22 25.6C23.5 24 25.4 23 27 23c5 0 9 3 10 9",
    "M23 27l1.6 3.2 3.5.5-2.5 2.4.6 3.5-3.2-1.7-3.2 1.7.6-3.5-2.5-2.4 3.5-.5z",
    "M20 5 L37 34 a3 3 0 0 1 -2.6 4.5 H5.6 A3 3 0 0 1 3 34 Z",
    "M2.5 8.5l3.5 3.5 7-8",
  ])
    assert.ok(DESENHOS.includes(`d="${d}"`), d);
  assert.deepEqual([...DESENHOS.matchAll(/<svg\b/g)].length, [...DESENHOS.matchAll(/<svg\b[^>]*aria-hidden="true"/g)].length);
  for (const [chave, cor] of [["identidade", "#e3f0ee"], ["experiencia", "#fdf3e0"], ["conduta", "#e8eff7"], ["relacoes", "#e5f4e9"], ["teste", "#fdeceb"]])
    assert.match(DESENHOS, new RegExp(`${chave}: "bg-\\[${cor}\\]"`), chave);
  assert.doesNotMatch(DESENHOS, /shadow|filter|Gradient/i);
});

test("E1372 tela do pedido: a ordem do mockup no telemóvel e no computador, numa só árvore", () => {
  // O título e o subtítulo do mockup (o mesmo texto de antes).
  assert.match(PEDIDO, /<h1 className=\{EST\.titulo\}>Avaliação de imóveis<\/h1>/);
  assert.match(PEDIDO, /<p className=\{EST\.subtitulo\}>\{`Credenciamento de avaliador: \$\{ESCOLHA_E_TERMOS_AO_AVALIADOR\}`\}<\/p>/);
  assert.doesNotMatch(PEDIDO, /<PageTitle/);
  // A grelha: uma coluna no telemóvel, duas no computador.
  assert.match(PEDIDO, /<div className=\{EST\.grade\}>/);
  assert.equal(EST.grade, "mt-[18px] grid items-start gap-[18px] lg:grid-cols-2");
  // Ordem na árvore = a do telemóvel; no computador a pendência sobe para logo depois do topo.
  const topo = pos('data-testid="credenciamento-topo"');
  const passos = pos("<PassosCredenciamento");
  const pendencia = pos('data-testid="credenciamento-pendencia"');
  const form = pos('data-testid="credenciamento-form"');
  assert.ok(topo < passos && passos < pendencia && pendencia < form, "topo → passos → pendência → pedido");
  assert.match(PEDIDO, /data-testid="credenciamento-topo" className=\{`\$\{EST\.topo\} lg:col-span-2`\}/);
  assert.match(PEDIDO, /<PassosCredenciamento[^>]*className="lg:order-3"/);
  assert.match(PEDIDO, /data-testid="credenciamento-pendencia" className=\{`\$\{EST\.pendencia\} lg:order-2 lg:col-span-2`\}/);
  assert.match(PEDIDO, /data-testid="credenciamento-form" className=\{`\$\{EST\.cartao\} lg:order-4`\}/);
  // O topo: o desenho, o título, o texto; no computador, a frase do pedido único (só para quem ainda não é parceiro).
  assert.match(PEDIDO, /<DesenhoTopoCredenciamento className=\{EST\.topoDesenho\} \/>/);
  assert.match(PEDIDO, /\{TOPO_CREDENCIAMENTO\.titulo\}/);
  assert.match(PEDIDO, /\{TOPO_CREDENCIAMENTO\.texto\}\s*\{!parc && <span className="hidden lg:inline"> \{TOPO_CREDENCIAMENTO\.pedidoSo\}<\/span>\}/);
});

test("E1372 pendência: aviso próprio, fora do formulário, com o botão para a verificação", () => {
  const bloco = PEDIDO.slice(pos('data-testid="credenciamento-pendencia"'), pos('data-testid="credenciamento-form"'));
  assert.match(PEDIDO, /\{pendencias\.length > 0 && \(\s*<div role="status" data-testid="credenciamento-pendencia"/);
  assert.match(bloco, /<DesenhoAviso \/>/);
  assert.match(bloco, /<h3 className=\{EST\.pendenciaTitulo\}>\{PENDENCIA_IDENTIDADE\.titulo\}<\/h3>/);
  assert.match(bloco, /<p className=\{EST\.pendenciaTexto\}>\{PENDENCIA_IDENTIDADE\.texto\}<\/p>/);
  // Um primário por tela (o envio): "Verificar a identidade" é o secundário (contorno) — o único desvio ao mockup.
  assert.match(bloco, /<ButtonLink href="\/dashboard\/verificacao" variant="secondary" className=\{EST\.botaoPendencia\}>\s*\{PENDENCIA_IDENTIDADE\.acao\}\s*<\/ButtonLink>/);
  assert.doesNotMatch(bloco, /bg-\[#0f766e\]|variant="primary"|<Button\b/);
  // O texto antigo, no meio do formulário, sai do pedido.
  // Comentário alterado (E1372 E3, Gerente 12/12/2026): o ramo do credenciado já não "fica como estava" — segue o mesmo
  // padrão (o teste "E1372 E3" abaixo).
  assert.doesNotMatch(PEDIDO, /Pendência: verificar a sua identidade/);
});

test("E1372 pedido: requisitos em lista com marcas, nota do pedido único, dados de parceiro com a nota do CNPJ", () => {
  const form = PEDIDO.slice(pos('data-testid="credenciamento-form"'));
  assert.match(form, /<h2 className=\{EST\.cartaoTitulo\}>Pedir credenciamento<\/h2>/);
  assert.match(form, /<p className=\{EST\.cartaoSub\}>Para pedir, você precisa de:<\/p>/);
  assert.match(form, /REQUISITOS_CREDENCIAMENTO\.map\(\(r\) => \(\s*<li key=\{r\.forte\} className=\{EST\.requisito\}>\s*<span className=\{EST\.requisitoMarca\}>\s*<DesenhoMarca \/>\s*<\/span>\s*<p className=\{EST\.requisitoTexto\}>\s*<b>\{r\.forte\}<\/b>\s*\{r\.resto\}/);
  assert.doesNotMatch(PAGINA, /Precisa da identidade verificada, CNPJ válido/);
  // Nota: quem ainda não é parceiro lê "Um só pedido" (no computador já está no topo); quem já é, a sua frase.
  assert.match(form, /\{parc \? \(\s*<p className=\{EST\.nota\}>\{NOTA_JA_PARCEIRO\}<\/p>\s*\) : \(\s*<p className=\{`\$\{EST\.nota\} lg:hidden`\}>\s*<b>\{NOTA_PEDIDO_UNICO\.forte\}<\/b>\s*\{NOTA_PEDIDO_UNICO\.resto\}/);
  // Dados de parceiro: título do cartão, rótulo e campo do mockup, a nota do CNPJ como linha com o "i" (os testids ficam).
  // Asserção alterada (E1372 D5): o título é um h2, como no mockup (antes, uma legend); o grupo continua a ter nome
  // para o leitor de ecrã, pelo aria-labelledby.
  assert.match(form, /<fieldset className=\{EST\.dadosParceiro\} data-testid="credenciamento-dados-parceiro" aria-labelledby="credenciamento-dados-parceiro-titulo">\s*<h2 id="credenciamento-dados-parceiro-titulo" className=\{EST\.cartaoTitulo\}>Seus dados de parceiro<\/h2>/);
  assert.doesNotMatch(form, /<legend/);
  assert.match(form, /<label className=\{EST\.rotulo\}>\s*Nome público \(o seu ou o da empresa\)\s*<input name="nome" required className=\{EST\.campo\} \/>/);
  // Asserção alterada (E1372 D2): a nota diz o texto do mockup (NOTA_SO_CNPJ); a recusa que a esconde (E1152) vai no
  // data-nota-da-recusa, e continua a ser a da fonte (MSG_SO_CNPJ).
  assert.match(form, /<div className=\{EST\.linhaInfo\} data-testid="credenciamento-so-cnpj" data-nota-do-campo="documento" data-nota-da-recusa=\{MSG_SO_CNPJ\}>\s*<DesenhoInfo \/>\s*<p className=\{EST\.linhaInfoTexto\}>\{NOTA_SO_CNPJ\}<\/p>/);
  // Os outros campos do pedido seguem com o rótulo e o campo do mockup.
  for (const nome of ["documento", "cidade", "experienciaLink"]) assert.match(form, new RegExp(`<input name="${nome}"[^>]*className=\\{EST\\.campo\\}`), nome);
  assert.match(form, /<textarea name="relacoes" rows=\{3\} className=\{EST\.campo\} \/>/);
  assert.doesNotMatch(form, /className=\{campo\}/);
});

test("E1372 passos: desenho, medalhão com o número, frase de apoio; o passo 1 com a pílula; o estado de cada um fica", () => {
  assert.match(LISTA, /<ol className="grid" data-testid="credenciamento-passos">/);
  assert.match(LISTA, /<li key=\{p\.chave\} className=\{EST\.passo\} data-testid=\{`passo-\$\{p\.chave\}`\} data-feito=\{ok \? "1" : "0"\}>/);
  assert.match(LISTA, /<span className=\{`\$\{EST\.passoIcone\} \$\{FUNDO_PASSO\[p\.chave\]\}`\}>\s*<DesenhoPasso chave=\{p\.chave\} \/>/);
  // Feito: o medalhão leva a marca no lugar do número (o leitor de ecrã ouve "feito").
  assert.match(LISTA, /<span className=\{EST\.passoNumero\}>\{ok \? <Check className="h-4 w-4" aria-label="feito" \/> : i \+ 1\}<\/span>/);
  assert.match(LISTA, /<h3 className=\{EST\.passoTitulo\}>/);
  assert.match(LISTA, /p\.chave === "identidade"\s*\? complementoIdentidade && \(\s*<span className=\{EST\.passoChip\} data-testid="passo-identidade-quando">/);
  assert.match(LISTA, /: <p className=\{EST\.passoApoio\}>\{APOIO_PASSO\[p\.chave\]\}<\/p>/);
  // O cartão dos passos é o do mockup, nos dois ramos (pedido e credenciado).
  const passos = PAGINA.slice(PAGINA.indexOf("function PassosCredenciamento("), PAGINA.indexOf("function ItemPedido("));
  assert.match(passos, /<section className=\{`\$\{EST\.cartao\} \$\{className \?\? ""\}`\}>\s*<h2 className=\{EST\.cartaoTitulo\}>Os passos do credenciamento<\/h2>/);
});

test("E1372 D1: a pílula do passo 1, com a verificação ainda por abrir, diz o texto do mockup", () => {
  assert.equal(complementoPassoIdentidade("em_breve"), "Na ativação · abre perto do lançamento");
  assert.equal(complementoPassoIdentidade("conferida_equipe"), "Na ativação · abre perto do lançamento");
  // Os outros estados não estão no mockup e ficam como estavam.
  assert.equal(complementoPassoIdentidade("simulavel"), "Na ativação");
  assert.equal(complementoPassoIdentidade("indisponivel"), "não conferida agora");
  assert.equal(complementoPassoIdentidade("confirmada"), null);
});

test("E1372 D2: a nota do CNPJ, sob \"Nome público\", diz o texto do mockup, sem a orientação a mais", () => {
  assert.equal(NOTA_SO_CNPJ, "A Viva só trabalha com parceiros que têm CNPJ, em qualquer categoria. O CPF não é aceito.");
});

test("E1372 D6: o \"← Voltar\" do credenciamento é o do mockup, dentro do conteúdo, e o da casca não duplica", () => {
  // O da casca (E720) sai desta rota, e só desta: as filhas (/avaliacao/pedido/…) já tinham o voltar próprio.
  assert.equal(painelMostraVoltar("/dashboard/parceiro/avaliacao"), false);
  assert.equal(painelMostraVoltar("/dashboard/parceiro/avaliacao/"), false);
  assert.equal(painelMostraVoltar("/dashboard/parceiro"), true);
  // .back do mockup: verde-azulado #0f766e, 16 px, 700, 14 px abaixo (o alvo de toque de 44 px fica, sem mexer no texto).
  for (const c of ["text-[16px]", "font-bold", "text-[#0f766e]", "min-h-11", "-mt-2.5", "mb-1"]) assert.ok(EST.voltar.split(" ").includes(c), c);
  // No pedido (o estado do mockup), o Voltar vem antes do título; no painel do credenciado, o de sempre (o visual da casca).
  assert.match(PEDIDO, /return \(\s*<>\s*<VoltarDoCredenciamento className=\{EST\.voltar\} \/>\s*<h1 className=\{EST\.titulo\}>/);
  const painel = PAGINA.slice(PAGINA.indexOf("const linhaCredenciado"));
  assert.match(painel, /return \(\s*<div className="space-y-6">\s*<VoltarDoCredenciamento className=\{VOLTAR_DA_CASCA\} \/>/);
  const voltar = ler("components/avaliadores/voltar-do-credenciamento.tsx");
  // Volta como o da casca: para onde a pessoa estava, ou para o início do painel; o mesmo testid.
  for (const s of ["href={DESTINO_VOLTAR_PAINEL}", "{ROTULO_VOLTAR_PAINEL}", "veioDeDentroDoSite(document.referrer, window.location.origin, window.history.length)", "router.back();", 'data-testid="voltar-credenciamento"']) {
    assert.ok(voltar.includes(s), s);
  }
});

const CREDENCIADO = PAGINA.slice(PAGINA.indexOf("const { data: pedidos"), PAGINA.indexOf("function ListaPassos("));

test("E1372 E3 (Gerente 12/12/2026): o ramo do credenciado no padrão do mockup — cartão dos passos e aviso âmbar", () => {
  // O cartão dos passos, com o estado do credenciamento; a lista solta num Panel sai.
  assert.match(CREDENCIADO, /<PassosCredenciamento status=\{cred\.status as StatusCredenciamento\} identidade=\{identidade\} teste=\{teste\} \/>/);
  assert.doesNotMatch(CREDENCIADO, /<ListaPassos\b/);
  // O aviso âmbar da pendência, com o texto do estado; a linha de texto antiga sai.
  const i = CREDENCIADO.indexOf('data-testid="credenciamento-pendencia"');
  assert.ok(i > 0, "o aviso existe no ramo do credenciado");
  const bloco = CREDENCIADO.slice(i, CREDENCIADO.indexOf("</ButtonLink>", i));
  assert.match(CREDENCIADO, /\{pendencias\.length > 0 && \(\s*<div role="status" data-testid="credenciamento-pendencia" className=\{EST\.pendencia\}>/);
  assert.match(bloco, /<DesenhoAviso \/>/);
  assert.match(bloco, /<h3 className=\{EST\.pendenciaTitulo\}>\{PENDENCIA_IDENTIDADE\.titulo\}<\/h3>/);
  assert.match(bloco, /<p className=\{EST\.pendenciaTexto\}>\{textoPendenciaIdentidade\(cred\.status as StatusCredenciamento\)\}<\/p>/);
  assert.match(bloco, /<ButtonLink href="\/dashboard\/verificacao" variant="secondary" className=\{EST\.botaoPendencia\}>\s*\{PENDENCIA_IDENTIDADE\.acao\}/);
  assert.doesNotMatch(CREDENCIADO, /Pendência: verificar a sua identidade/);
  // Ordem do mockup: passos, depois a pendência; os dois depois da situação do credenciamento.
  const situacao = CREDENCIADO.indexOf('data-testid="credenciamento-situacao"');
  const passos = CREDENCIADO.indexOf("<PassosCredenciamento");
  assert.ok(situacao < passos && passos < i, "situação → passos → pendência");
});

test("E1372 E3: o texto da pendência adapta-se ao estado (antes do pedido, o do mockup)", () => {
  // As três frases do estado, aprovadas pelo Daniel palavra por palavra (13/12/2026): não se mexem sem nova aprovação.
  assert.equal(textoPendenciaIdentidade(null), PENDENCIA_IDENTIDADE.texto);
  assert.equal(textoPendenciaIdentidade("solicitado"), "O seu pedido está com a Viva. A ativação espera a verificação.");
  assert.equal(textoPendenciaIdentidade("em_teste"), "Você pode fazer a avaliação de teste agora; a ativação espera a verificação.");
  assert.equal(textoPendenciaIdentidade("suspenso"), "A volta à atividade espera a verificação.");
  // Ativo e descredenciado não têm pendência (a página não a calcula); o texto não fala de ativação.
  for (const s of ["ativo", "descredenciado"] as const) assert.doesNotMatch(textoPendenciaIdentidade(s), /ativação/);
});

test("E1372 T1: o cartão dos passos é USADO nos dois ramos (não só definido)", () => {
  assert.equal((PEDIDO.match(/<PassosCredenciamento\b/g) ?? []).length, 1, "no pedido");
  assert.equal((CREDENCIADO.match(/<PassosCredenciamento\b/g) ?? []).length, 1, "no credenciado");
  // A ListaPassos só se usa dentro do cartão.
  const usos = PAGINA.match(/<ListaPassos\b/g) ?? [];
  assert.equal(usos.length, 1);
  const cartao = PAGINA.slice(PAGINA.indexOf("function PassosCredenciamento("), PAGINA.indexOf("function ItemPedido("));
  assert.match(cartao, /<ListaPassos status=\{status\} identidade=\{identidade\} teste=\{teste\} \/>/);
});
