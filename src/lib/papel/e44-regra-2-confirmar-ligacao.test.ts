/*
  §44 regra 2 (fecho do menu, frente (a), PR 2): a ligação que nomeia o outro modo pede confirmação antes de trocar.
  Prova ao vivo com as contas de teste: tests/e2e/specs/t9623-e44-regra-2-confirmar-ligacao.spec.ts.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DESTINO_AO_FICAR, caminhoDoPapel, ligacaoPorConfirmar, textosDaConfirmacao } from "./confirmar-ligacao.ts";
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
  assert.match(roles, /const porConfirmar = ligacaoPorConfirmar\(\{ area: daArea, escolhido, temImovel: !!useContadoresIniciais\(\)\?\.temImovel \}\);/);
  assert.match(roles, /mode: porConfirmar \? escolhido : daArea \?\? escolhido/);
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
  assert.match(usoBarra, /const \{ ligacaoPorConfirmar \} = useViewMode\(\);/);
  assert.match(usoBarra, /pathname: caminhoDoPapel\(pathname, ligacaoPorConfirmar\) \}\);/);
  const casca = ler("src/components/layout/dashboard-shell.tsx");
  assert.match(casca, /const caminhoPapel = caminhoDoPapel\(pathname, porConfirmar\);/);
  assert.match(casca, /preferenciaParceiro, pathname: caminhoPapel \}\);/);
  assert.match(casca, /preferenciaParceiro, pathname: caminhoPapel, temImovel \}\);/);
  assert.match(ler("src/components/account/link-manutencao.tsx"), /pathname: caminhoDoPapel\(pathname, ligacaoPorConfirmar\) \}\);/);
});
