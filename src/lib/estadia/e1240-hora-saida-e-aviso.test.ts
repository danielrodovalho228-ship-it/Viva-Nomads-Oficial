/*
  E1240, fatia 2, e a cura da entrada do E1230 (decisões do Gerente, 13/12/2026, 23:52 CST).
   - Saída: a hora de saída gravada nas instruções do contrato (contratos_checkin.horario_saida, o leitor horaDeSaida)
     aparece na página da estadia, na linha do tempo e nos e-mails da entrada. Sem hora gravada, continua
     "horário a combinar com o proprietário". A porta é a mesma da entrada: o dono vê sempre; o morador (e o convidado
     dele) só depois das duas assinaturas. A coluna do anúncio (checkout_before) continua fora.
   - Entrada: a regra do E1230 não muda (a hora vem só das instruções do contrato). Quando o contrato não tem hora e o
     anúncio tem, a página da estadia AVISA o dono e leva-o às instruções de entrada do contrato. O aviso nunca mostra a
     hora do anúncio como hora da estadia e nada é copiado.
  Roda: node --test src/lib/estadia/e1240-hora-saida-e-aviso.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { montarLinhaDoTempo } from "../estadia-linha-tempo.ts";
import * as estadia from "./estadia.ts";
import { linhasDaEstadia } from "./emails-chegada.ts";

const aviso = (await import("./aviso-hora-entrada.ts").catch(() => ({}))) as {
  deveAvisarHoraDeEntrada?: (p: { papel: "proprietario" | "inquilino"; status: string; horaDoContrato: string | null; horaDoAnuncio: string | null; entradaBloqueada: boolean }) => boolean;
  TEXTO_AVISO_HORA_ENTRADA?: string;
  ROTULO_AVISO_HORA_ENTRADA?: string;
  HREF_INSTRUCOES_DO_CONTRATO?: (contratoId: string) => string;
};
const dados = (await import("../data/aviso-hora-entrada.ts").catch(() => ({}))) as {
  avisoDaHoraDeEntrada?: (
    admin: unknown,
    p: { contratoId: string; propertyId: string; papel: "proprietario" | "inquilino"; status: string; horaDoContrato: string | null; blocos: { inicio: string | null; fim: string | null }[]; agora: Date },
  ) => Promise<{ texto: string; rotulo: string; href: string } | null>;
};

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(rel, import.meta.url), "utf8"));
const CONTRATO = "11111111-2222-4333-8444-555555555555";
const IMOVEL = "99999999-2222-4333-8444-555555555555";
type Periodo = estadia.PeriodoEstadia;

test("1. textoSaida: com a hora das instruções, 'Saída em {data}, até as HH:MM'; sem ela, a combinar", () => {
  assert.equal(estadia.textoSaida({ inicio: "2026-11-13", fim: "2027-02-14", horaSaida: "11:00" } as Periodo), "Saída em 15/02/2027, até as 11:00");
  assert.equal(estadia.textoSaida({ inicio: "2026-11-13", fim: "2027-02-14" }), "Saída em 15/02/2027, horário a combinar com o proprietário");
  assert.equal(estadia.textoSaida({ inicio: "2026-11-13", fim: "2027-02-14", horaSaida: null } as Periodo), "Saída em 15/02/2027, horário a combinar com o proprietário");
  assert.equal(estadia.textoSaida({ inicio: "2026-11-13", fim: "2027-02-14", horaSaida: "9h" } as Periodo), "Saída em 15/02/2027, horário a combinar com o proprietário", "hora fora do formato não aparece");
  assert.equal(
    estadia.textoSaida({ inicio: "2026-11-13", fim: "2027-02-14", checkoutBefore: "11:00" } as Periodo),
    "Saída em 15/02/2027, horário a combinar com o proprietário",
    "o nome da coluna do anúncio não vale: só a hora das instruções",
  );
  assert.equal(estadia.textoSaida({ inicio: null, fim: null, horaSaida: "11:00" } as Periodo), "Saída: a definir");
});

test("2. linha do tempo: a etapa Saída com 'até as HH:MM, horário de Brasília'; sem hora, a combinar", () => {
  const com = montarLinhaDoTempo({ inicio: "2026-11-13", fim: "2027-02-14", checkinAfter: "14:00", horaSaida: "11:00" });
  assert.equal(com.find((e) => e.chave === "saida")?.horario, "até as 11:00, horário de Brasília");
  assert.equal(com.find((e) => e.chave === "saida")?.dia, "2027-02-15", "a data da saída não muda");
  assert.equal(com.find((e) => e.chave === "entrada")?.horario, "a partir das 14:00, horário de Brasília");
  const sem = montarLinhaDoTempo({ inicio: "2026-11-13", fim: "2027-02-14", checkinAfter: "14:00" });
  assert.equal(sem.find((e) => e.chave === "saida")?.horario, "horário a combinar com o proprietário");
  const ruim = montarLinhaDoTempo({ inicio: "2026-11-13", fim: "2027-02-14", checkinAfter: null, horaSaida: "25:00" });
  assert.equal(ruim.find((e) => e.chave === "saida")?.horario, "horário a combinar com o proprietário");
});

test("3. e-mails da entrada: a linha Saída com 'até as HH:MM'; sem hora, a combinar", () => {
  const im = { id: "im1", titulo: "Apto" };
  const com = linhasDaEstadia({ imovel: im, entrada: "2026-11-13", saida: "2027-02-15", horarioEntrada: "14:00", horarioSaida: "11:00" });
  assert.equal(com.find((x) => x.rotulo === "Saída")?.valor, "15/02/2027, até as 11:00");
  assert.equal(com.find((x) => x.rotulo === "Entrada")?.valor, "13/11/2026, a partir das 14:00");
  const sem = linhasDaEstadia({ imovel: im, entrada: "2026-11-13", saida: "2027-02-15", horarioEntrada: "14:00" });
  assert.equal(sem.find((x) => x.rotulo === "Saída")?.valor, "15/02/2027, horário a combinar com o proprietário");
});

test("4. a página da estadia e o convidado: a hora de saída do leitor, com a porta das duas assinaturas", () => {
  const d = ler("../data/estadia.ts");
  assert.match(d, /horaSaida: horaParaQuemVe\(\{ hora: janela\.horaSaida, papel, assinadoProprietarioEm: c\.assinado_proprietario_em, assinadoInquilinoEm: c\.assinado_inquilino_em \}\)/);
  assert.match(ler("../../app/(dashboard)/dashboard/estadia/[contratoId]/page.tsx"), /horaSaida: e\.periodo\.horaSaida \?\? null/);
  assert.match(ler("../../app/(dashboard)/dashboard/estadia/[contratoId]/convidado/page.tsx"), /horaSaida: v\.periodo\.horaSaida \?\? null/);
  assert.match(ler("../data/estadia-convidados.ts"), /periodoComPrazos\(admin, c, "inquilino"\)/, "o convidado continua do lado do morador");
});

test("5. a 'Sua estadia' do contrato: a mesma hora de saída, pela mesma porta", () => {
  assert.match(
    ler("../data/contrato-assinar-actions.ts"),
    /horaSaida: horaParaQuemVe\(\{ hora: janela\?\.horaSaida \?\? null, papel, assinadoProprietarioEm: c\.assinado_proprietario_em \?\? null, assinadoInquilinoEm: c\.assinado_inquilino_em \?\? null \}\)/,
  );
});

test("6. os dois e-mails da entrada leem a hora de saída pelo leitor do contrato", () => {
  const rota = ler("../../app/api/cron/automacoes/route.ts");
  const liberadas = rota.slice(rota.indexOf("if (liberaHoje(condicao, agora)) {"), rota.indexOf('tipo: "estadia_instrucoes_liberadas"'));
  assert.match(liberadas, /horarioSaida: await horaDeSaida\(admin, c\.id as string\)/);
  assert.doesNotMatch(liberadas, /checkout_before|checkoutBefore/);
  const lembretes = ler("../../app/api/cron/checkin-lembretes/route.ts");
  assert.match(lembretes, /horarioSaida: await horaDeSaida\(admin, c\.id\)/);
  assert.doesNotMatch(lembretes, /checkout_before|checkoutBefore/);
});

test("7. o aviso da entrada: só o dono, contrato editável, sem hora no contrato, com hora no anúncio, antes do bloqueio", () => {
  const f = aviso.deveAvisarHoraDeEntrada;
  assert.ok(f, "deveAvisarHoraDeEntrada existe");
  const base = { papel: "proprietario" as const, status: "ativo", horaDoContrato: null, horaDoAnuncio: "14:00", entradaBloqueada: false };
  assert.equal(f(base), true);
  assert.equal(f({ ...base, papel: "inquilino" }), false, "o morador nunca vê o aviso");
  assert.equal(f({ ...base, horaDoContrato: "14:00" }), false, "o contrato já tem hora");
  assert.equal(f({ ...base, horaDoAnuncio: null }), false, "o anúncio não tem hora");
  assert.equal(f({ ...base, horaDoAnuncio: "  " }), false);
  assert.equal(f({ ...base, horaDoAnuncio: "9h" }), false, "hora do anúncio fora do formato");
  assert.equal(f({ ...base, status: "concluido" }), false, "o dono já não pode gravar");
  assert.equal(f({ ...base, status: "encerrado_em_acerto" }), false);
  assert.equal(f({ ...base, entradaBloqueada: true }), false, "a entrada já passou: o servidor recusaria a hora");
});

test("8. o texto do aviso e a ligação para as instruções de entrada do contrato", () => {
  assert.equal(aviso.TEXTO_AVISO_HORA_ENTRADA, "O horário de entrada do anúncio não aparece na estadia. A estadia mostra só o horário das instruções de entrada do contrato, e este contrato ainda não tem horário.");
  assert.equal(aviso.ROTULO_AVISO_HORA_ENTRADA, "Gravar o horário nas instruções de entrada");
  assert.equal(aviso.HREF_INSTRUCOES_DO_CONTRATO?.(CONTRATO), `/dashboard/contratos/${CONTRATO}#checkin-painel`);
  assert.match(ler("../../components/contrato/contrato-detalhe.tsx"), /id="checkin-painel"/, "a âncora existe na página do contrato");
  assert.doesNotMatch(aviso.TEXTO_AVISO_HORA_ENTRADA ?? "", /\d{1,2}:\d{2}/, "o aviso não mostra a hora do anúncio");
});

/** Falso FIEL: properties (só checkin_after, por id); regista as leituras; nenhuma escrita existe. */
function falso(linha: Record<string, unknown> | null, erro = false) {
  const lidas: { tabela: string; colunas: string; eq: [string, unknown][] }[] = [];
  return {
    lidas,
    admin: {
      from(tabela: string) {
        const l = { tabela, colunas: "", eq: [] as [string, unknown][] };
        lidas.push(l);
        const q = {
          select(c: string) {
            l.colunas = c;
            return q;
          },
          eq(k: string, v: unknown) {
            l.eq.push([k, v]);
            return q;
          },
          async maybeSingle() {
            return erro ? { data: null, error: { code: "XX000" } } : { data: linha, error: null };
          },
        };
        return q;
      },
    },
  };
}

const ENTRADA_FUTURA = { inicio: "2027-03-01", fim: "2027-05-31" };
const AGORA = new Date("2027-02-01T12:00:00Z");

test("9. avisoDaHoraDeEntrada: lê só a hora do anúncio daquele imóvel, e só quando o aviso pode aparecer", async () => {
  const f = dados.avisoDaHoraDeEntrada;
  assert.ok(f, "avisoDaHoraDeEntrada existe");
  const p = { contratoId: CONTRATO, propertyId: IMOVEL, papel: "proprietario" as const, status: "ativo", horaDoContrato: null, blocos: [ENTRADA_FUTURA], agora: AGORA };

  const a = falso({ checkin_after: "14:00" });
  assert.deepEqual(await f(a.admin, p), {
    texto: aviso.TEXTO_AVISO_HORA_ENTRADA,
    rotulo: aviso.ROTULO_AVISO_HORA_ENTRADA,
    href: `/dashboard/contratos/${CONTRATO}#checkin-painel`,
  });
  assert.deepEqual(a.lidas, [{ tabela: "properties", colunas: "checkin_after", eq: [["id", IMOVEL]] }]);

  assert.equal(await f(falso({ checkin_after: null }).admin, p), null, "o anúncio sem hora");
  assert.equal(await f(falso(null, true).admin, p), null, "a leitura falhou: sem aviso");

  const morador = falso({ checkin_after: "14:00" });
  assert.equal(await f(morador.admin, { ...p, papel: "inquilino" }), null);
  assert.equal(morador.lidas.length, 0, "para o morador nem se lê o anúncio");
  const comHora = falso({ checkin_after: "14:00" });
  assert.equal(await f(comHora.admin, { ...p, horaDoContrato: "15:00" }), null);
  assert.equal(comHora.lidas.length, 0, "com hora no contrato nem se lê o anúncio");

  const depois = falso({ checkin_after: "14:00" });
  assert.equal(await f(depois.admin, { ...p, agora: new Date("2027-03-02T12:00:00Z") }), null, "depois da entrada a hora já não se grava");
});

test("10. a página da estadia mostra o aviso só ao dono, com a ligação, e não lê o anúncio ela própria", () => {
  const pagina = ler("../../app/(dashboard)/dashboard/estadia/[contratoId]/page.tsx");
  assert.match(pagina, /dono && admin\n?\s*\? avisoDaHoraDeEntrada\(admin, /);
  assert.match(pagina, /\{avisoHora && <AvisoHoraEntrada aviso=\{avisoHora\} \/>\}/);
  const comp = ler("../../components/estadia/aviso-hora-entrada.tsx");
  assert.match(comp, /data-testid="estadia-aviso-hora-entrada"/);
  assert.match(comp, /<Link href=\{aviso\.href\}/);
  assert.match(comp, /\{aviso\.texto\}/);
  assert.match(comp, /\{aviso\.rotulo\}/);
  assert.doesNotMatch(pagina, /checkin_after|checkout_before/);
  assert.doesNotMatch(ler("./aviso-hora-entrada.ts"), /from\(|\.upsert|\.update|\.insert/, "a regra do aviso é pura");
  assert.doesNotMatch(ler("../data/aviso-hora-entrada.ts"), /\.upsert|\.update|\.insert|\.delete|contratos_checkin/, "o aviso nunca grava nem copia a hora");
});
