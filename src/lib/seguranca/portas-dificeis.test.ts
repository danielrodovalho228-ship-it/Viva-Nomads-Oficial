/*
  Segurança F3b — Perdi o celular e Recuperar o acesso pela identidade. Os passos moram num lugar só
  (portas-dificeis.ts): a Central de ajuda (pública, para quem não consegue entrar) e Conta › Segurança leem daqui.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PERDI_CELULAR, RECUPERAR_ACESSO, respostaDosPassos, TITULO_PORTAS_DIFICEIS } from "./portas-dificeis.ts";
import { FAQ } from "../atendimento/faq.ts";
import { temaAjuda } from "../ajuda/temas.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

test("PD-1 Perdi o celular: entrar de outro aparelho, fechar as sessões, Não fui eu, senha, duas etapas e o e-mail", () => {
  assert.equal(PERDI_CELULAR.id, "perdi-celular");
  assert.equal(PERDI_CELULAR.pergunta, "Perdi o celular. E agora?");
  const p = PERDI_CELULAR.passos;
  assert.equal(p.length, 5);
  assert.match(p[0], /outro aparelho/);
  assert.match(p[0], /código que chega no seu e-mail/);
  assert.match(p[1], /"Fechar as outras sessões"/);
  assert.match(p[1], /"Não fui eu"/);
  // Asserção alterada (cura #4722 + decisão do Daniel no #4720): o Não fui eu fecha as sessões e NÃO trava o dinheiro.
  assert.match(p[1], /as outras sessões são fechadas/);
  assert.match(p[2], /troque a senha/i);
  assert.match(p[3], /códigos de recuperação/);
  assert.match(p[4], new RegExp(`"${RECUPERAR_ACESSO.pergunta.replace(/[.?]/g, "\\$&")}"`));
});

test("PD-2 Recuperar o acesso pela identidade: o provedor primeiro, a Viva sem entrar, a identidade antes do e-mail novo", () => {
  assert.equal(RECUPERAR_ACESSO.id, "recuperar-acesso");
  assert.equal(RECUPERAR_ACESSO.pergunta, "Perdi o acesso ao meu e-mail. Como recupero a conta?");
  const p = RECUPERAR_ACESSO.passos;
  assert.equal(p.length, 4);
  assert.match(p[0], /provedor/);
  assert.match(p[1], /Fale com a Viva, mesmo sem entrar/);
  // Asserção alterada (cura #4722): a verificação com documento e selfie ainda não existe para contas reais; o passo
  // diz o que o produto faz hoje — a equipe analisa pelo chamado, nada é automático e o resultado não é prometido.
  assert.match(p[2], /A equipe analisa o pedido pelo chamado/);
  assert.match(p[2], /não é automática e nem sempre é possível/);
  assert.match(p[3], /nunca pede o seu código, a sua senha nem os códigos de recuperação/);
});

test("PD-3 nenhum passo pede o código, a senha ou promete link", () => {
  for (const linha of [...PERDI_CELULAR.passos, ...RECUPERAR_ACESSO.passos]) {
    assert.doesNotMatch(linha, /mande o código|envie o código|informe a senha|clique no link/i);
  }
});

test("PD-6 nenhum texto promete o que ainda não existe: verificação com documento e selfie, nem a trava do dinheiro", () => {
  const textos = [PERDI_CELULAR, RECUPERAR_ACESSO].flatMap((p) => [p.pergunta, ...p.passos, respostaDosPassos(p)]);
  for (const t of textos) {
    assert.doesNotMatch(t, /selfie|documento|verificação de identidade|confirmar a sua identidade/i, t);
    assert.doesNotMatch(t, /mudanças de dinheiro|paradas|identidade ser confirmada/i, t);
  }
  const faq = FAQ.find((q) => q.id === RECUPERAR_ACESSO.id)!;
  assert.doesNotMatch(faq.termos.join(" "), /identidade/);
});

test("PD-4 a Central de ajuda responde com os mesmos passos, no tema Segurança e conta", () => {
  for (const porta of [PERDI_CELULAR, RECUPERAR_ACESSO]) {
    const f = FAQ.find((q) => q.id === porta.id);
    assert.ok(f, `${porta.id} na FAQ`);
    assert.equal(f.pergunta, porta.pergunta);
    assert.equal(f.resposta, respostaDosPassos(porta));
    assert.ok(temaAjuda("seguranca")!.perguntas.includes(porta.id), `${porta.id} no tema seguranca`);
  }
  assert.equal(respostaDosPassos({ id: "x", pergunta: "?", passos: ["Um.", "Dois."] }), "Um. Dois.");
  const recuperar = FAQ.find((q) => q.id === "recuperar-acesso")!;
  // Segurança F3c: a página do código entra como segundo link.
  assert.deepEqual(recuperar.links?.[0], { rotulo: "Fale com a Viva", href: "/ajuda/fale-com-a-viva?novo=1" });
});

test("PD-5 Conta › Segurança mostra os dois caminhos, depois das saídas", () => {
  const c = ler("src/components/seguranca/portas-dificeis.tsx");
  assert.match(c, /<Panel id="se-algo-der-errado" title=\{TITULO_PORTAS_DIFICEIS\}>/);
  assert.match(c, /\[PERDI_CELULAR, RECUPERAR_ACESSO\]\.map/);
  assert.match(c, /data-testid=\{`porta-\$\{porta\.id\}`\}/);
  assert.match(c, /porta\.passos\.map/);
  assert.match(c, /href=\{`\$\{HREF_FALE_COM_A_VIVA\}\?novo=1`\}/);
  assert.equal(TITULO_PORTAS_DIFICEIS, "Se algo der errado");
  const pagina = ler("src/app/(dashboard)/dashboard/conta/seguranca/page.tsx");
  assert.match(pagina, /<SairDeTodosAparelhos \/>\s*<PortasDificeis \/>/);
});
