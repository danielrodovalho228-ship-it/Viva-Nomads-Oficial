/*
  §44 regra 2 (fecho do menu, frente (a), PR 2): a ligação que nomeia o outro modo pede confirmação antes de trocar.
  Prova ao vivo com as contas de teste: tests/e2e/specs/t9623-e44-regra-2-confirmar-ligacao.spec.ts.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DESTINO_AO_FICAR, TEXTO_A_AGUARDAR, caminhoDoPapel, estadoDaLigacao, ligacaoPendente, ligacaoPorConfirmar, modoComLigacao, temImovelDaLeitura, textosDaConfirmacao } from "./confirmar-ligacao.ts";
import { modoDaRota } from "./modo-da-rota.ts";

const ler = (f: string) => readFileSync(new URL(`../../../${f}`, import.meta.url), "utf8");

test("§44 regra 2: a ligação para o outro modo pede confirmação (e só a quem tem os dois papéis)", () => {
  // Morador escolhido, ligação para a página do dono, conta que já anunciou: pergunta.
  assert.equal(ligacaoPorConfirmar({ area: modoDaRota("/dashboard/leads"), escolhido: "tenant", temImovel: true }), "owner");
  // Proprietário escolhido, ligação para a página do morador: pergunta (toda conta mora).
  assert.equal(ligacaoPorConfirmar({ area: modoDaRota("/dashboard/favoritos"), escolhido: "owner", temImovel: true }), "tenant");
  assert.equal(ligacaoPorConfirmar({ area: modoDaRota("/dashboard/favoritos"), escolhido: "owner", temImovel: false }), "tenant");
  // Mesmo modo, página comum ou ferramenta partilhada: nada a perguntar.
  assert.equal(ligacaoPorConfirmar({ area: modoDaRota("/dashboard/leads"), escolhido: "owner", temImovel: true }), null);
  assert.equal(ligacaoPorConfirmar({ area: modoDaRota("/dashboard/mensagens"), escolhido: "tenant", temImovel: true }), null);
  assert.equal(ligacaoPorConfirmar({ area: modoDaRota("/dashboard/simulador"), escolhido: "tenant", temImovel: true }), null);
  // Regra 4: a conta sem imóvel (um papel só) não tem modos para trocar — a página de dono abre como antes.
  assert.equal(ligacaoPorConfirmar({ area: modoDaRota("/dashboard/leads"), escolhido: "tenant", temImovel: false }), null);

  const t = textosDaConfirmacao("owner", "tenant");
  assert.equal(t.titulo, "Esta ligação é do modo Proprietário");
  assert.equal(t.mudar, "Mudar para Proprietário");
  assert.equal(t.ficar, "Ficar como Morador");
  assert.match(t.texto, /^Você está como Morador\./);
  for (const v of Object.values(textosDaConfirmacao("tenant", "owner"))) assert.doesNotMatch(v, /Confirmámos|à espera|O seu perfil/);

  // O modo não muda sozinho: por confirmar, useViewMode fica no escolhido; a casca põe a tela no lugar da página.
  const roles = ler("src/lib/roles.ts");
  assert.match(roles, /const ligacao: EstadoDaLigacao = ligacaoDoPainel\(\{ area: daArea, escolhido, servidor: doServidor, casca: daCasca \}\);/);
  assert.match(roles, /ligacaoPorConfirmar: ligacao\.tipo === "confirmar" \? ligacao\.alvo : null,/);
  assert.match(roles, /mode: modoComLigacao\(daArea, escolhido, ligacao\)/);
  const casca = ler("src/components/layout/dashboard-shell.tsx");
  assert.match(casca, /\{porConfirmar \? \(\s*<ConfirmarLigacao alvo=\{porConfirmar\} atual=\{mode\} aoMudar=\{\(\) => void confirmarLigacao\(porConfirmar\)\} aoFicar=\{\(\) => router\.replace\(DESTINO_AO_FICAR\)\} \/>/);
  const troca = casca.slice(casca.indexOf("async function confirmarLigacao"), casca.indexOf("async function irParaModo"));
  assert.match(troca, /setActiveMode\(alvo\);/);
  assert.match(troca, /await salvarModo\(alvo\)/);
  assert.equal(DESTINO_AO_FICAR, "/dashboard");
});

test("§44 regra 2 — com a ligação por confirmar, a barra, o topo e a conta ficam no papel escolhido (não seguem a URL)", async () => {
  const { papelDaBarra } = await import("../nav-mobile.ts");
  // Por confirmar: a área da URL não conta.
  assert.equal(caminhoDoPapel("/dashboard/leads", "owner"), "/dashboard");
  assert.equal(caminhoDoPapel("/dashboard/favoritos", "tenant"), "/dashboard");
  // Nada a confirmar: a URL decide, como antes (E497).
  assert.equal(caminhoDoPapel("/dashboard/leads", null), "/dashboard/leads");
  // O efeito na barra: Morador na página do dono por confirmar → barra de morador; sem confirmação → a da área.
  const barra = (modo: "owner" | "tenant", pathname: string, por: "owner" | "tenant" | null) =>
    papelDaBarra({ admin: false, modo, parceiroAprovado: false, pathname: caminhoDoPapel(pathname, por) });
  assert.equal(barra("tenant", "/dashboard/leads", "owner"), "morador");
  assert.equal(barra("owner", "/dashboard/favoritos", "tenant"), "proprietario");
  assert.equal(barra("owner", "/dashboard/leads", null), "proprietario");

  // Os três lugares que desenham o papel passam pelo caminhoDoPapel.
  const usoBarra = ler("src/components/layout/use-barra-do-papel.ts");
  assert.match(usoBarra, /const \{ ligacaoPendente \} = useViewMode\(\);/);
  assert.match(usoBarra, /pathname: caminhoDoPapel\(pathname, ligacaoPendente\) \}\);/);
  const casca = ler("src/components/layout/dashboard-shell.tsx");
  assert.match(casca, /const caminhoPapel = caminhoDoPapel\(pathname, pendente\);/);
  assert.match(casca, /preferenciaParceiro, pathname: caminhoPapel \}\);/);
  assert.match(casca, /preferenciaParceiro, pathname: caminhoPapel, temImovel \}\);/);
  assert.match(ler("src/components/account/link-manutencao.tsx"), /pathname: caminhoDoPapel\(pathname, ligacaoPendente\) \}\);/);
});

test("§44 regra 2 — o «Mudar» marca o papel como conhecido: a conta parceira passa ao modo escolhido (C26 da Pista 3)", async () => {
  const { preferenciaParceiroEfetiva } = await import("./papel-inicial.ts");
  const { papelDaBarra } = await import("../nav-mobile.ts");
  // A conta que apanha a linha: parceira aprovada, com os dois papéis, que o SERVIDOR leu como "parceiro" (E1026).
  // Está como Morador numa ligação do dono e toca em «Mudar para Proprietário». O setActiveMode põe parceiroAtivo: false
  // (store.ts). Na página do dono a área decide; ao seguir para uma página sem área (o Início, as Mensagens), o papel da
  // barra e do topo depende de o «Mudar» ter marcado papelConhecido: true.
  const servidor = { conta: "conta-parceira", parceiro: true, parceriaAtiva: true };
  const papelDepoisDoMudar = (papelConhecido: boolean, pathname: string) =>
    papelDaBarra({
      admin: false,
      modo: "owner",
      parceiroAprovado: true,
      preferenciaParceiro: preferenciaParceiroEfetiva({ guardado: false, papelConhecido, conta: "conta-parceira", servidor }),
      pathname: caminhoDoPapel(pathname, null),
    });
  assert.equal(papelDepoisDoMudar(true, "/dashboard"), "proprietario", "com o papel conhecido, a troca da pessoa vence o que o servidor leu");
  assert.equal(papelDepoisDoMudar(true, "/dashboard/mensagens"), "proprietario");
  assert.equal(papelDepoisDoMudar(false, "/dashboard"), "parceiro", "sem ele, a barra voltaria ao parceiro do servidor — a troca não pegava");
  assert.equal(papelDepoisDoMudar(true, "/dashboard/leads"), "proprietario");

  // A trava da linha: o «Mudar» da casca faz as três coisas, nesta ordem.
  const casca = ler("src/components/layout/dashboard-shell.tsx");
  const troca = casca.slice(casca.indexOf("async function confirmarLigacao"), casca.indexOf("async function irParaModo"));
  assert.match(troca, /setActiveMode\(alvo\);\s*useAuthStore\.setState\(\{ papelConhecido: true \}\);[^\n]*\n\s*await salvarModo\(alvo\)/);
});

test("§67 — conta de dois papéis numa ligação lenta: com os contadores atrasados o modo fica o guardado e nada se grava", async () => {
  const { papelDaBarra } = await import("../nav-mobile.ts");
  // A conta: dois papéis (já anunciou), está como Morador e abre uma ligação do dono. O servidor passou o LIMITE_CASCA_MS
  // (contadores iniciais null) e a leitura da casca pela rota demora: a linha do tempo de "tem imóvel" é null, null, true.
  const area = modoDaRota("/dashboard/leads");
  const linhaDoTempo: (boolean | null)[] = [null, null, true];
  const quadros = linhaDoTempo.map((temImovel) => {
    const e = estadoDaLigacao({ area, escolhido: "tenant", temImovel });
    const modo = modoComLigacao(area, "tenant", e);
    const barra = papelDaBarra({ admin: false, modo, parceiroAprovado: false, pathname: caminhoDoPapel("/dashboard/leads", ligacaoPendente(e)) });
    return { tipo: e.tipo, modo, barra };
  });
  // Enquanto não chega: aguardando, o modo e a barra ficam Morador (antes: temImovel=false → "livre" → a URL trocava o
  // modo para Proprietário em silêncio, o E497 que a regra 2 cura).
  assert.deepEqual(quadros[0], { tipo: "aguardar", modo: "tenant", barra: "morador" });
  assert.deepEqual(quadros[1], { tipo: "aguardar", modo: "tenant", barra: "morador" });
  // Quando a leitura chega: a pergunta (regra 2) — o modo continua o guardado até ao «Mudar».
  assert.deepEqual(quadros[2], { tipo: "confirmar", modo: "tenant", barra: "morador" });
  assert.ok(quadros.every((q) => q.modo === "tenant"), "o modo nunca muda sozinho ao longo da carga");
  // Lida e sem imóvel (um papel só, regra 4): sem modos para trocar, a página abre como antes.
  assert.equal(estadoDaLigacao({ area, escolhido: "tenant", temImovel: false }).tipo, "livre");
  // A ligação do morador não depende dos contadores (toda conta mora): pergunta logo, mesmo sem leitura.
  assert.equal(estadoDaLigacao({ area: modoDaRota("/dashboard/favoritos"), escolhido: "owner", temImovel: null }).tipo, "confirmar");
  assert.equal(TEXTO_A_AGUARDAR, "Abrindo a página…");
  // A leitura do servidor que não leu o campo (naoLidos, E1093) também é "por ler": o false é só o vazio.
  assert.equal(temImovelDaLeitura(null), null);
  assert.equal(temImovelDaLeitura({ temImovel: false, naoLidos: ["temImovel"] }), null);
  assert.equal(temImovelDaLeitura({ temImovel: false, naoLidos: ["parceiro"] }), false);
  assert.equal(temImovelDaLeitura({ temImovel: true }), true);

  // "Não li" não é "não tem": o useViewMode não converte o null em false e a casca só escreve a leitura real.
  const roles = ler("src/lib/roles.ts");
  assert.doesNotMatch(roles, /!!useContadoresIniciais/);
  assert.match(roles, /const doServidor = useContadoresIniciais\(\);/);
  assert.match(roles, /const daCasca = useLeituraDaCasca\(temImovelDaCasca\);/);
  assert.match(roles, /ligacaoAguardando: ligacao\.tipo === "aguardar" \? ligacao\.alvo : null,/);
  const casca = ler("src/components/layout/dashboard-shell.tsx");
  assert.match(casca, /const \[temImovelLido, setTemImovelLido\] = useState\(temImovelDaLeitura\(contadoresIniciais\) !== null\);/);
  assert.match(casca, /if \(!camposNaoLidos\(json\)\.includes\("temImovel"\)\) setTemImovelLido\(true\);/);
  assert.match(casca, /useLeituraDaCasca\.setState\(\{ temImovel: temImovelLido \? temImovel : null \}\);/);
  // Aguardando: no lugar da página, só o aviso de carga — sem troca e sem gravação. A única gravação da ligação é o «Mudar».
  assert.match(casca, /\) : aguardando \? \([\s\S]{0,200}<AguardarLigacao \/>/);
  assert.equal(casca.match(/confirmarLigacao\(/g)?.length, 2, "definida uma vez e chamada só no aoMudar");
  const tela = ler("src/components/papel/confirmar-ligacao.tsx");
  const aguardar = tela.slice(tela.indexOf("export function AguardarLigacao"));
  assert.doesNotMatch(aguardar, /salvarModo|setActiveMode|usarPapel|onClick/);
  assert.match(aguardar, /aria-busy="true"/);
});

test("§67 — a leitura da casca chega ao useViewMode: o store escrito tira a ligação da espera (E20 da Pista 3)", async () => {
  const { useLeituraDaCasca, temImovelDaCasca } = await import("./leitura-da-casca.ts");
  const { ligacaoDoPainel } = await import("./confirmar-ligacao.ts");
  // O caminho do useViewMode: servidor (atrasou → null) ?? o que a casca leu, pelo MESMO seletor sobre o MESMO store.
  const quadro = (escolhido: "owner" | "tenant", pathname: string) =>
    ligacaoDoPainel({ area: modoDaRota(pathname), escolhido, servidor: null, casca: temImovelDaCasca(useLeituraDaCasca.getState()) });
  try {
    // A carga começa sem leitura: a ligação do dono aguarda.
    useLeituraDaCasca.setState({ temImovel: null });
    assert.equal(quadro("tenant", "/dashboard/leads").tipo, "aguardar");
    // A casca escreve a leitura da rota (dois papéis): passa à pergunta da regra 2, sem trocar o modo.
    useLeituraDaCasca.setState({ temImovel: true });
    assert.deepEqual(quadro("tenant", "/dashboard/leads"), { tipo: "confirmar", alvo: "owner" });
    // Um papel só (regra 4): a leitura abre a página — não fica em «Abrindo a página…».
    useLeituraDaCasca.setState({ temImovel: false });
    assert.deepEqual(quadro("tenant", "/dashboard/leads"), { tipo: "livre" });
    // A leitura do servidor, quando a houve, vale antes da casca; com o campo em naoLidos, vale a casca.
    useLeituraDaCasca.setState({ temImovel: true });
    assert.equal(ligacaoDoPainel({ area: "owner", escolhido: "tenant", servidor: { temImovel: false }, casca: temImovelDaCasca(useLeituraDaCasca.getState()) }).tipo, "livre");
    assert.equal(ligacaoDoPainel({ area: "owner", escolhido: "tenant", servidor: { temImovel: false, naoLidos: ["temImovel"] }, casca: temImovelDaCasca(useLeituraDaCasca.getState()) }).tipo, "confirmar");
  } finally {
    useLeituraDaCasca.setState({ temImovel: null });
  }
  // O useViewMode corre exatamente este caminho (a leitura e a decisão), e a casca escreve no mesmo store.
  const roles = ler("src/lib/roles.ts");
  assert.match(roles, /const daCasca = useLeituraDaCasca\(temImovelDaCasca\);/);
  assert.match(roles, /ligacaoDoPainel\(\{ area: daArea, escolhido, servidor: doServidor, casca: daCasca \}\)/);
  assert.match(roles, /import \{ temImovelDaCasca, useLeituraDaCasca \} from "\.\/papel\/leitura-da-casca";/);
  assert.match(ler("src/components/layout/dashboard-shell.tsx"), /import \{ useLeituraDaCasca \} from "@\/lib\/papel\/leitura-da-casca";/);
});
