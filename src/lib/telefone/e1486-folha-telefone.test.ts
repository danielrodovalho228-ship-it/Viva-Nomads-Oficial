/*
  E1486 peça 7 — a folha do telefone dentro do fluxo (mockup mockups-perfil-degraus-telefone.html, ecrãs 2 e 3).
  Sobe dentro do Pedir para morar e da publicação, sem levar a pessoa à Conta. Com o fornecedor de SMS ligado: o código
  de 6 dígitos ("Confirmar e continuar"). Antes do CNPJ (sem fornecedor): "Verificação de telefone em breve", o número
  fica guardado e o fluxo continua — nada bloqueia. Nunca no cadastro inicial.
  Roda: node --test --experimental-strip-types src/lib/telefone/e1486-folha-telefone.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { decidirFolhaTelefone, textosFolhaTelefone, relogioReenvio } from "./folha.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));
const TEL = "+5534991234567";

test("FT-1: qual folha sobe — código com fornecedor, \"em breve\" sem ele (uma vez), nada quando não há o que pedir", () => {
  const base = { estado: { disponivel: true, verificado: false }, telefone: TEL, emBreveJaVisto: false };
  assert.equal(decidirFolhaTelefone(base), "codigo");
  assert.equal(decidirFolhaTelefone({ ...base, estado: { disponivel: true, verificado: true } }), "nenhuma", "verificado: segue direto");
  assert.equal(decidirFolhaTelefone({ ...base, estado: { disponivel: false, verificado: false } }), "em-breve");
  assert.equal(decidirFolhaTelefone({ ...base, estado: { disponivel: false, verificado: false }, emBreveJaVisto: true }), "nenhuma", "o \"em breve\" não volta a cada pedido");
  assert.equal(decidirFolhaTelefone({ ...base, estado: null }), "nenhuma", "sem leitura: nunca trava o fluxo");
  assert.equal(decidirFolhaTelefone({ ...base, telefone: null }), "nenhuma", "sem número guardado: nada a verificar");
  assert.equal(decidirFolhaTelefone({ ...base, telefone: "  " }), "nenhuma");
  // Laboratório (SMS simulado): nada sobe sem o ensaio pedir — o simulado não é o fornecedor ligado.
  const lab = { ...base, estado: { disponivel: true, verificado: false, simulado: true } };
  assert.equal(decidirFolhaTelefone(lab), "nenhuma");
  assert.equal(decidirFolhaTelefone({ ...lab, ensaioLab: "codigo" }), "codigo");
  assert.equal(decidirFolhaTelefone({ ...lab, ensaioLab: "em-breve" }), "em-breve");
  assert.equal(decidirFolhaTelefone({ ...lab, ensaioLab: "em-breve", emBreveJaVisto: true }), "nenhuma");
  assert.equal(decidirFolhaTelefone({ ...lab, ensaioLab: "outra" }), "nenhuma");
  assert.equal(decidirFolhaTelefone({ ...base, ensaioLab: "em-breve" }), "codigo", "fora do laboratório a chave do ensaio não conta");
  assert.equal(decidirFolhaTelefone({ ...lab, estado: { ...lab.estado, verificado: true }, ensaioLab: "codigo" }), "nenhuma");
});

test("FT-2: os textos do mockup, por contexto, com o número da pessoa", () => {
  const c = textosFolhaTelefone("candidatura", TEL);
  assert.equal(c.codigo.titulo, "Verifique o seu telefone");
  assert.equal(c.codigo.texto, "Enviámos um código de 6 dígitos por SMS para (34) 99123-4567. Escreva o código para continuar a candidatura.");
  assert.equal(c.codigo.confirmar, "Confirmar e continuar");
  assert.equal(c.codigo.trocar, "Trocar o número");
  assert.equal(c.emBreve.titulo, "Verificação de telefone em breve");
  assert.equal(c.emBreve.texto, "A Viva ainda está a ligar a verificação por SMS. Por agora, o seu número (34) 99123-4567 fica guardado e a candidatura continua normalmente.");
  assert.equal(c.emBreve.continuar, "Continuar");
  assert.equal(c.emBreve.nota, "Quando a verificação ligar, ela é pedida aqui mesmo, neste ponto do fluxo. Nunca no cadastro inicial.");
  const p = textosFolhaTelefone("publicacao", TEL);
  assert.match(p.codigo.texto, /para continuar a publicação\.$/);
  assert.match(p.emBreve.texto, /e a publicação continua normalmente\.$/);
});

test("FT-3: o relógio do reenvio (\"Não chegou? Reenviar em 0:42\")", () => {
  assert.equal(relogioReenvio(42), "Não chegou? Reenviar em 0:42");
  assert.equal(relogioReenvio(60), "Não chegou? Reenviar em 1:00");
  assert.equal(relogioReenvio(5), "Não chegou? Reenviar em 0:05");
  assert.equal(relogioReenvio(0), "Não chegou? Reenviar");
});

test("FT-4: a fiação — a candidatura e a publicação pedem a folha antes de enviar; a folha lê a decisão e os textos", () => {
  const cand = ler("src/app/(public)/imoveis/[id]/property-detail.tsx");
  const iPedir = cand.indexOf('folhaTelefone.pedir()');
  const iLead = cand.indexOf("await requestLead(");
  assert.ok(iPedir > 0 && iPedir < iLead, "a candidatura pede a folha antes do requestLead");
  assert.match(cand, /kind === "candidatura" && !\(await folhaTelefone\.pedir\(\)\)/);
  assert.match(cand, /useFolhaTelefone\("candidatura"\)/);
  const pub = ler("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  const corpo = pub.slice(pub.indexOf("async function publish("));
  const iFolha = corpo.indexOf("folhaTelefone.pedir()");
  assert.ok(iFolha > 0 && iFolha < corpo.indexOf("setPublishing(true)"), "a publicação pede a folha antes de publicar");
  assert.match(corpo, /!asDraft && !editingId && !\(await folhaTelefone\.pedir\(\)\)/, "só ao publicar um anúncio novo (rascunho e edição seguem livres)");
  assert.match(pub, /useFolhaTelefone\("publicacao"\)/);
  const folha = ler("src/components/telefone/folha-telefone.tsx");
  for (const f of ["decidirFolhaTelefone(", "textosFolhaTelefone(", "relogioReenvio(", "estadoFolhaTelefone(", "enviarCodigoTelefone(", "confirmarCodigoTelefone("]) assert.ok(folha.includes(f), f);
  assert.match(folha, /testId="folha-telefone"/);
});

test("FT-5: nunca no cadastro inicial — nenhuma tela de entrada ou de criar conta usa a folha", () => {
  const raizes = ["src/app/(auth)", "src/app/auth", "src/components/auth"];
  const arquivos: string[] = [];
  const andar = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) andar(p);
      else if (/\.tsx?$/.test(n)) arquivos.push(p);
    }
  };
  for (const r of raizes) {
    try {
      andar(r);
    } catch {
      /* a raiz pode não existir */
    }
  }
  assert.ok(arquivos.length > 0, "achou as telas de entrada");
  for (const a of arquivos) assert.doesNotMatch(ler(a), /useFolhaTelefone|FolhaTelefone/, a);
});

test("FT-6: a folha sobe por cima do passo da candidatura — vai para o document.body (portal), fora do empilhamento da página", () => {
  const f = ler("src/components/telefone/folha-telefone.tsx");
  assert.match(f, /import\s*\{[^}]*\bcreatePortal\b[^}]*\}\s*from\s*"react-dom"/);
  assert.match(f, /const folha = aberta[^;]*createPortal\(\s*<FolhaTelefone[^;]*document\.body\s*\)/);
});

test("FT-7: a folha está montada nas duas telas — sem ela, pedir() fica à espera de uma folha que nunca aparece", () => {
  // Mordida do dono (16/12): sem `{folhaTelefone.folha}` no JSX, a promessa de pedir() nunca resolve e a publicação
  // (ou a candidatura) fica pendurada sem nada no ecrã. A E2E t9605 só cobre a candidatura.
  for (const tela of ["src/app/(public)/imoveis/[id]/property-detail.tsx", "src/app/(dashboard)/dashboard/imoveis/novo/page.tsx"]) {
    assert.match(ler(tela), /\{folhaTelefone\.folha\}/, tela);
  }
});

test("FT-8: fechar a folha (X, fundo ou Esc) é cancelar — só \"Continuar\" e o código certo deixam o fluxo seguir", () => {
  const f = ler("src/components/telefone/folha-telefone.tsx");
  const fechos = [...f.matchAll(/onClose=\{([\s\S]*?)\}\s*title=/g)].map((m) => m[1]);
  assert.equal(fechos.length, 2, "as duas folhas (em breve e código) têm o seu fecho");
  for (const c of fechos) {
    assert.match(c, /terminar\(false\)/, c);
    assert.doesNotMatch(c, /terminar\(true\)/, c);
  }
  assert.equal(f.split("terminar(true)").length - 1, 2, "só o Continuar e o código confirmado seguem o fluxo");
});
