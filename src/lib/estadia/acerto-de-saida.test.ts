/*
  Check-in, tela 6 (Acerto de saída) — as travas da ordem: o que a tela mostra vem do que está gravado, nada inventado.
  TRAVA 1: um desconto só aparece com as provas (fotos de entrada e de saída); um retirado não aparece.
  TRAVA 2: o total a devolver é o valor devido da casa (valorDevidoNosItens); com desconto contestado não há número.
  TRAVA 3: "devolvida"/"confirmada" só com a confirmação gravada (devolvida_integral ou desconto_confirmado).
  TRAVA 4: o termo só se oferece com o documento emitido.
  TRAVA 5: "aceita pelos dois lados" só com a vistoria de saída aceita.
  TRAVA 6: nenhum texto diz que a Viva movimenta o dinheiro.
  Roda: node --test src/lib/estadia/acerto-de-saida.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { vistaDoAcerto, reais, estadoDaVistoriaDeSaida, TEXTOS_ACERTO, type EntradaAcerto } from "./acerto-de-saida.ts";

const ID = "6f1c2a90-1111-4222-8333-944455556666";
const BASE: EntradaAcerto = {
  contratoId: ID,
  papel: "morador",
  duracaoMeses: 4,
  encerradaEm: "2027-04-10",
  vistoriaSaida: "aceita",
  conta: {
    caucao: 4100,
    valorDevido: 3750,
    itens: [{ descricao: "Pintura da parede da sala", comodo: "Sala", valor: 350, status: "aceito", comFotos: true }],
  },
  acertos: [{ status: "desconto_confirmado", via: null, valorDevolvido: 3750 }],
  termoId: "doc-1",
};
// O que só se pode dizer com a confirmação gravada ("sai quando a devolução for confirmada" é condição, não afirmação).
const DIZ_QUE_DEVOLVEU = /devolvida:|devolvida pel|confirmada (pelo|pela|por)|receb/i;
const todosOsTextos = (v: ReturnType<typeof vistaDoAcerto>) => JSON.stringify(v);

test("o caso do mockup: a conta, a devolução confirmada, o termo e o rodapé", () => {
  const v = vistaDoAcerto(BASE);
  assert.equal(v.titulo, "Acerto de saída");
  assert.equal(v.contexto, "Contrato VN-CT-6F1C2A90 · Estadia de 4 meses, encerrada em 10/04");
  assert.equal(v.selo, "Vistoria de saída aceita pelos dois lados");
  assert.deepEqual(v.conta!.linhas, [{ rotulo: "Caução da estadia", valor: "R$ 4.100" }]);
  assert.deepEqual(v.conta!.descontos, [{ rotulo: "Pintura da parede da sala", valor: "− R$ 350" }]);
  assert.equal(v.conta!.nota, "Com as fotos de entrada e de saída, na vistoria. Sem foto, não há desconto.");
  assert.deepEqual(v.conta!.total, { rotulo: "Total a devolver", valor: "R$ 3.750" });
  assert.equal(v.devolucao.texto, "Devolução com descontos confirmada pelo morador. O proprietário devolve direto ao morador; a Viva só registra.");
  assert.deepEqual(v.termo.link, { rotulo: "Ver o termo (PDF) ›", href: "/api/documentos/doc-1" });
  assert.equal(v.termo.texto, "O documento da devolução da caução, com as chaves registadas. Fica guardado nos documentos do contrato.");
  assert.deepEqual(v.avaliar, { rotulo: "Avaliar a estadia", href: `/dashboard/locacoes#avaliar-${ID}` });
  assert.equal(v.rodape, "Estadia encerrada · Caução devolvida: R$ 3.750");
});

test("reais: inteiro sem centavos, fracionado com dois", () => {
  assert.equal(reais(4100), "R$ 4.100");
  assert.equal(reais(350.5), "R$ 350,50");
  assert.equal(reais(0), "R$ 0");
});

test("TRAVA 1: desconto sem as provas não aparece; retirado também não", () => {
  const v = vistaDoAcerto({
    ...BASE,
    conta: {
      ...BASE.conta!,
      itens: [
        { descricao: "Pintura da parede da sala", comodo: "Sala", valor: 350, status: "aceito", comFotos: true },
        { descricao: "Risco na bancada", comodo: "Cozinha", valor: 120, status: "aceito", comFotos: false },
        { descricao: "Cortina", comodo: "Quarto", valor: 80, status: "retirado", comFotos: true },
      ],
    },
  });
  assert.deepEqual(v.conta!.descontos.map((d) => d.rotulo), ["Pintura da parede da sala"]);
  // A descrição em falta usa o cômodo, nunca um texto inventado.
  const semDescricao = vistaDoAcerto({ ...BASE, conta: { ...BASE.conta!, itens: [{ descricao: null, comodo: "Sala", valor: 350, status: "aceito", comFotos: true }] } });
  assert.equal(semDescricao.conta!.descontos[0].rotulo, "Sala");
});

test("TRAVA 2: o total é o valor devido gravado; com desconto contestado não há número", () => {
  const v = vistaDoAcerto({ ...BASE, conta: { ...BASE.conta!, valorDevido: 3000 } });
  assert.equal(v.conta!.total.valor, "R$ 3.000", "o total vem do valor devido, não da subtração da tela");
  const contestado = vistaDoAcerto({
    ...BASE,
    conta: { ...BASE.conta!, valorDevido: null, itens: [{ ...BASE.conta!.itens[0], status: "contestado" }] },
    acertos: [],
  });
  assert.equal(contestado.conta!.total.valor, "Em apuração");
  assert.doesNotMatch(contestado.conta!.total.valor, /R\$/);
  assert.equal(contestado.conta!.descontos[0].valor, "− R$ 350 · contestado");
  // Sem caução recebida gravada, não há conta.
  assert.equal(vistaDoAcerto({ ...BASE, conta: null }).conta, null);
});

test("TRAVA 3: 'devolvida' e 'confirmada' só com a confirmação gravada", () => {
  const aguardando = vistaDoAcerto({ ...BASE, acertos: [{ status: "aguardando_confirmacao", via: null, valorDevolvido: 3750 }], termoId: null });
  assert.equal(aguardando.devolucao.texto, "Registrada pelo proprietário: aguardando a confirmação do morador. O proprietário devolve direto ao morador; a Viva só registra.");
  assert.equal(aguardando.rodape, "Estadia encerrada · Devolução da caução por confirmar");
  assert.doesNotMatch(todosOsTextos(aguardando), DIZ_QUE_DEVOLVEU);
  const nada = vistaDoAcerto({ ...BASE, acertos: [], termoId: null });
  assert.equal(nada.devolucao.texto, "O proprietário ainda não registrou a devolução. O proprietário devolve direto ao morador; a Viva só registra.");
  assert.doesNotMatch(todosOsTextos(nada), DIZ_QUE_DEVOLVEU);
  const contestada = vistaDoAcerto({ ...BASE, acertos: [{ status: "desconto_contestado", via: null, valorDevolvido: 3750 }], termoId: null });
  assert.match(contestada.devolucao.texto, /^Devolução contestada pelo morador/);
  assert.equal(contestada.rodape, "Estadia encerrada · Devolução da caução por confirmar");
  // As formas da confirmação dizem quem confirmou.
  assert.match(vistaDoAcerto({ ...BASE, acertos: [{ status: "devolvida_integral", via: "falta_de_resposta", valorDevolvido: 4100 }] }).devolucao.texto, /^Devolução confirmada por falta de resposta do morador\./);
  assert.match(vistaDoAcerto({ ...BASE, acertos: [{ status: "devolvida_integral", via: "central", valorDevolvido: 4100 }] }).devolucao.texto, /^Devolução confirmada pela equipe da Viva\./);
  // O rodapé soma só o confirmado.
  const parcial = vistaDoAcerto({ ...BASE, acertos: [{ status: "desconto_confirmado", via: null, valorDevolvido: 3000 }, { status: "aguardando_confirmacao", via: null, valorDevolvido: 750 }] });
  assert.equal(parcial.rodape, "Estadia encerrada · Caução devolvida: R$ 3.000");
});

test("TRAVA 4: o termo só se oferece com o documento emitido", () => {
  const sem = vistaDoAcerto({ ...BASE, termoId: null });
  assert.equal(sem.termo.link, null);
  assert.equal(sem.termo.texto, "O termo de devolução sai quando a devolução for confirmada. Fica guardado nos documentos do contrato.");
});

test("TRAVA 5: o selo dos dois lados só com a vistoria de saída aceita", () => {
  assert.equal(vistaDoAcerto({ ...BASE, vistoriaSaida: "contestada" }).selo, "Vistoria de saída com item contestado");
  assert.equal(vistaDoAcerto({ ...BASE, vistoriaSaida: "em_curso" }).selo, "Vistoria de saída em curso");
  assert.equal(vistaDoAcerto({ ...BASE, vistoriaSaida: "sem_vistoria" }).selo, null);
  for (const s of ["contestada", "em_curso", "sem_vistoria"] as const) assert.doesNotMatch(todosOsTextos(vistaDoAcerto({ ...BASE, vistoriaSaida: s })), /dois lados/);
});

test("TRAVA 6: nenhum texto diz que a Viva movimenta o dinheiro", () => {
  const casos: EntradaAcerto[] = [BASE, { ...BASE, acertos: [] }, { ...BASE, papel: "dono" }, { ...BASE, acertos: [{ status: "devolvida_integral", via: "central", valorDevolvido: 4100 }] }];
  for (const c of casos) assert.doesNotMatch(todosOsTextos(vistaDoAcerto(c)), /Viva (devolve|transfere|paga|repassa|reembolsa|estorna)|volta ao meio de pagamento/i);
  for (const t of Object.values(TEXTOS_ACERTO)) assert.doesNotMatch(String(t), /Viva (devolve|transfere|paga|repassa)/i);
});

test("o dono vê a mesma conta e avalia pelo painel dele; o contexto sem duração ou sem data não inventa", () => {
  const dono = vistaDoAcerto({ ...BASE, papel: "dono" });
  assert.equal(dono.avaliar.href, `/dashboard/contratos#avaliar-${ID}`);
  assert.equal(vistaDoAcerto({ ...BASE, duracaoMeses: null }).contexto, "Contrato VN-CT-6F1C2A90 · Estadia encerrada em 10/04");
  assert.equal(vistaDoAcerto({ ...BASE, encerradaEm: null }).contexto, "Contrato VN-CT-6F1C2A90 · Estadia de 4 meses");
  assert.equal(vistaDoAcerto({ ...BASE, duracaoMeses: 1 }).contexto, "Contrato VN-CT-6F1C2A90 · Estadia de 1 mês, encerrada em 10/04");
});

test("TRAVA 5 (a origem): a vistoria de saída só é 'aceita' com tudo respondido e nada contestado, no regime em que nasceu", () => {
  const itens = [{ id: "a", parte: "proprietario" as const }, { id: "b", parte: "proprietario" as const }];
  const r = (itemId: string, decisao: "confere" | "contesta") => ({ itemId, parte: "inquilino" as const, decisao, motivo: decisao === "contesta" ? "x" : null, fotoPath: null, decididoEm: "2027-04-10T10:00:00Z" });
  const ia = (respostasItem: ReturnType<typeof r>[]) => estadoDaVistoriaDeSaida({ regime: "item_a_item", itens, respostasItem, respostas: [] });
  assert.equal(ia([r("a", "confere"), r("b", "confere")]), "aceita");
  assert.equal(ia([r("a", "confere")]), "em_curso", "um item por conferir");
  assert.equal(ia([r("a", "confere"), r("b", "contesta")]), "contestada");
  assert.equal(estadoDaVistoriaDeSaida({ regime: "item_a_item", itens: [], respostasItem: [], respostas: [] }), "em_curso", "sem itens não há o que aceitar");
  // Opção B: as duas partes confirmam.
  const ob = (respostas: { parte: "proprietario" | "inquilino"; decisao: "confirmou" | "contestou"; motivo: string | null }[]) => estadoDaVistoriaDeSaida({ regime: "opcao_b", itens, respostasItem: [], respostas });
  assert.equal(ob([{ parte: "proprietario", decisao: "confirmou", motivo: null }, { parte: "inquilino", decisao: "confirmou", motivo: null }]), "aceita");
  assert.equal(ob([{ parte: "inquilino", decisao: "confirmou", motivo: null }]), "em_curso");
  assert.equal(ob([{ parte: "inquilino", decisao: "contestou", motivo: "x" }]), "contestada");
  assert.equal(estadoDaVistoriaDeSaida(null), "sem_vistoria");
});

// ——— as travas na fonte: a leitura só lê, e a conta é a da casa ———
const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");

test("na fonte: a leitura do acerto só lê, e a conta vem da casa (nada recalculado, nada escrito)", () => {
  const dados = fonteSemComentarios(ler("src/lib/data/acerto-dados.ts"));
  assert.doesNotMatch(dados, /\.(insert|update|upsert|delete|rpc)\(/, "a tela não escreve nada");
  assert.match(dados, /contaDaCaucaoNosItens\(admin, contratoId\)/, "a conta é a da casa");
  assert.match(dados, /valorDevido: conta\.valorDevido,/, "o total a devolver é o valor devido da casa");
  assert.match(dados, /comFotos: !!i\.foto_entrada_path && !!i\.foto_saida_path/, "as provas são as duas fotos gravadas");
  assert.match(dados, /\.eq\("tipo", "termo_devolucao_caucao"\)\.is\("anulado_em", null\)/, "o termo é o emitido e não anulado");
  assert.match(dados, /for \(const r of \[itens, acertos, termo, saida\]\) if \(r\.error\) throw new Error/, "leitura da caução que falha não vira 'sem desconto'");
  assert.match(dados, /for \(const r of \[ci, cr, cri\]\) if \(r\.error\) throw new Error/, "leitura da vistoria que falha não vira 'sem vistoria'");
  assert.match(dados, /if \(e\.topo\.fase !== "encerrada"\) return \{ encerrada: false \}/, "antes do fim da estadia não há acerto");
  // A página e o componente não têm ação nenhuma: só ligações.
  const pagina = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/estadia/[contratoId]/acerto/page.tsx"));
  const comp = fonteSemComentarios(ler("src/components/estadia/acerto-saida.tsx"));
  for (const f of [pagina, comp]) assert.doesNotMatch(f, /"use server"|-actions"|onClick|<form/);
  assert.match(pagina, /if \(!a\) notFound\(\)/, "quem não é parte do contrato vê 404");
  // O protótipo usa o componente real com os dados de ensaio.
  const lab = fonteSemComentarios(ler("src/app/laboratorio/prototipos/checkin/[tela]/page.tsx"));
  assert.match(lab, /vistaDoAcerto\(ENSAIO_TELA6\)/);
  assert.match(lab, /<AcertoSaida prototipo vista=\{vista\}/);
});

test("fidelidade: as capturas da tela 6 refazem-se no laboratório (linhas-de-base.yml), não na máquina de quem constrói", () => {
  const wf = ler(".github/workflows/linhas-de-base.yml");
  assert.match(wf, /so_capturas_checkin_tela6:/);
  const passo = wf.slice(wf.indexOf("- name: Refazer as capturas da tela 6 do check-in"), wf.indexOf("- name: Listar o que mudou"));
  assert.match(passo, /git fetch --no-tags --depth=1 origin 65c75e6b9154be0b09e91d916ecfb7ace331cd7c/);
  assert.match(passo, /npx playwright test t2488-checkin-tela6-capturas/);
  assert.match(passo, /GERAR_CAPTURAS_CHECKIN_TELA6: "1"/);
  assert.match(passo, /mcr\.microsoft\.com\/playwright:/);
  // Asserção alterada (§29 Mensagens, fatia 1, 17/12): outras capturas podem vir depois da tela 6 na condição; o que
  // se trava é a tela 6 continuar a saltar as imagens-base.
  assert.match(wf, /&& !inputs\.so_capturas_checkin_tela5 && !inputs\.so_capturas_checkin_tela6 (?:&& !inputs\.so_capturas_\w+ )*\}\}/);
  assert.match(wf, /git ls-files -m -o --exclude-standard [^\n]*docs\/capturas\/checkin-tela6/);
  const t2488 = ler("tests/e2e/specs/t2488-checkin-tela6-capturas.spec.ts");
  assert.match(t2488, /test\.skip\(process\.env\.GERAR_CAPTURAS_CHECKIN_TELA6 !== "1"/);
  assert.ok(!existsSync(join(RAIZ, "scripts/capturas-checkin-tela6.cjs")), "nenhum script local");
});

test("fidelidade: a t2487 tapa só os dados (a linha do contrato e a frase da devolução) e confere os textos exatos", () => {
  const spec = ler("tests/e2e/specs/t2487-checkin-tela6-acerto-fidelidade.spec.ts");
  assert.match(spec, /return \[z\(q\("acerto-contexto"\)\), z\(q\("acerto-devolucao-texto"\)\)\];/);
  assert.match(spec, /toBeLessThanOrEqual\(TOLERANCIA_FIDELIDADE\)/);
  assert.match(spec, /for \(const largura of \[390, 1280\]\)/);
  for (const t of ["Avaliar a estadia", "Ver o termo (PDF) ›", "Com as fotos de entrada e de saída, na vistoria. Sem foto, não há desconto."]) assert.ok(spec.includes(`"${t}"`), t);
});
