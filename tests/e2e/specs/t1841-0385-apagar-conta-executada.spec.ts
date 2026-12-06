import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { provarA0385 } from "../fixtures/prova-0385";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T1841 — 0385 @E1349 (ORDEM-DUET-1986: apagar a conta). A 0385, o aplicar e o rollback de produção, TAL COMO ESTÃO,
  corridos num banco descartável (tests/e2e/fixtures/prova-0385.ts): as portas (só o servidor corre as funções; a porta
  antiga fecha ao authenticated), a recusa da equipe e do contrato ativo (D2, D9), a falha no meio que deixa tudo intacto
  (D11), o que se apaga, o que fica sem a pessoa e o que fica guardado (D4, D5), o aviso sem nome (D7), a auditoria sem
  dados pessoais (D10), os arquivos devolvidos ao servidor, reaplicar, o aplicar e o rollback. Laboratório; não é prova ao vivo.
  ORDEM-DUET-1992: a lista dos arquivos por remover fica na auditoria (arquivos_pendentes), o caminho "já apagada"
  devolve-a, gravar_arquivos_pendentes (só o servidor) tira o que saiu; CPF e CNPJ ficam (conferência), LinkedIn, frase
  da cidade e empresa saem.
  Asserções alteradas: "o rollback tira as duas funções" passa a três (gravar_arquivos_pendentes). As contagens da
  auditoria (D10) não mudam; a lista dos arquivos (bucket e caminho, sem nome, e-mail ou documento) é coluna à parte.
  ORDEM-DUET-1993 (fugitivos da mordida de 745a70515): P1–P5 uma pendência de cada tipo, P6 o DONO com contrato ativo,
  P8 a conta de QA da equipe, P10–P16 o perfil, a candidatura aceite, a visita e a proposta lidos depois de apagar,
  P20 o contrato do formato antigo protege o anúncio, P21 a conversa sem contrato num imóvel com contrato de terceiros;
  U11: o e-mail final por enviar fica na mesma lista (email_final) e o caminho "já apagada" devolve-o.
  ORDEM-DUET-1997: N7 gravar com a marca do e-mail final e lê-la na repetição; N3 a repetição devolve as fotos pendentes.
  Sem asserções alteradas: só novas (as fotos devolvidas de F não mudam, P11 fica com a sua).
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const MIGRACAO = readFileSync("supabase/migrations/0385_apagar_conta_e1349.sql", "utf8");
const APLICAR = readFileSync("supabase/producao/aplicar-0385.sql", "utf8");
const ROLLBACK = readFileSync("supabase/producao/rollback/0385_rollback.sql", "utf8");

test.describe("T1841 — 0385 executada: apagar a conta @E1349", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });

  test("a 0385, o aplicar e o rollback corridos de verdade", async () => {
    const p = await provarA0385(DB, MIGRACAO, APLICAR, ROLLBACK);
    expect.soft(p.erroMigracao, "a 0385 aplica-se sem erro").toBeNull();

    expect.soft(p.portas.anonApagar, "anon não corre apagar_conta").toBe(false);
    expect.soft(p.portas.authApagar, "authenticated não corre apagar_conta").toBe(false);
    expect.soft(p.portas.authPendencias, "authenticated não lê as pendências de outra pessoa").toBe(false);
    expect.soft(p.portas.servicoApagar, "o servidor corre apagar_conta").toBe(true);
    expect.soft(p.portas.authAntiga, "a porta antiga (delete_user_account) fecha").toBe(false);
    expect.soft(p.portas.authGravarPendentes, "authenticated não mexe na lista dos pendentes").toBe(false);
    expect.soft(p.portas.servicoGravarPendentes, "o servidor grava a lista dos pendentes").toBe(true);

    expect.soft(p.recusas.equipe ?? "", "D9: a conta da equipe é recusada").toContain("CONTA_DA_EQUIPE");
    expect.soft(p.recusas.ativo ?? "", "D2: o contrato ativo impede").toContain("PENDENCIAS");
    expect.soft(p.recusas.pendenciasDoAtivo, "D2: a pendência certa").toEqual(["contrato"]);
    expect.soft(p.recusas.qa ?? "", "P8: a conta de QA da equipe (qa_admin) é recusada").toContain("CONTA_DA_EQUIPE");
    const tipoEsperado: Record<string, string> = {
      "G1 caução": "caucao",
      "G2 taxa": "pagamento",
      "G3 parcela": "pagamento",
      "G4 encerramento": "encerramento",
      "G5 chamado": "chamado",
      "G6 dono com contrato ativo": "contrato",
    };
    for (const g of p.pendencias) {
      expect.soft(g.erro ?? "", `P1–P6: ${g.pessoa} não apaga`).toContain("PENDENCIAS");
      expect.soft(g.tipos, `P1–P6: ${g.pessoa} — a pendência certa`).toEqual([tipoEsperado[g.pessoa]]);
    }
    expect.soft(p.pendencias.length, "P1–P6: as seis pessoas").toBe(6);

    expect.soft(p.falhaNoMeio.erro ?? "", "D11: a falha no meio chega ao servidor").toContain("falha no meio");
    expect.soft(p.falhaNoMeio.nomeIntacto, "D11: o perfil fica intacto").toBe("Ana Morador");
    expect.soft(p.falhaNoMeio.favoritos, "D11: os favoritos ficam").toBe(1);
    expect.soft(p.falhaNoMeio.mensagens, "D11: as mensagens ficam").toBe(4);
    expect.soft(p.falhaNoMeio.auditoria, "D11: sem auditoria").toBe(0);

    const a = p.apagarA;
    expect.soft(a.erro, "apagar a conta de A").toBeNull();
    expect.soft(a.perfil, "o perfil fica só com o nome e a data (o e-mail sai no servidor, depois do e-mail final)").toEqual({
      nome: "Conta apagada",
      foto: null,
      bio: null,
      telefone: null,
      apagada: true,
      email: "ana@lab.test",
    });
    expect.soft(
      [a.favoritos, a.buscas, a.avisosDeA, a.pedidos, a.aparelhos, a.triagem, a.docsSoltos, a.verificacoes],
      "D4: o que se apaga já",
    ).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect.soft(a.eventosComA, "eventos.usuario_id fica vazio").toBe(0);
    expect.soft(a.eventosTotal, "os eventos ficam").toBe(2);
    expect.soft(a.docsLigadosAoContrato, "D4: o documento ligado ao contrato fica").toBe(1);
    expect.soft(a.contratos, "D4: o contrato fica").toBe(1);
    expect.soft(a.avaliacoes, "a avaliação fica (autor Conta apagada)").toBe(1);
    expect.soft(a.mensagensComContrato, "D5: as mensagens da conversa com contrato ficam").toBe(2);
    expect.soft(a.mensagensSemContrato, "D5: as mensagens sem contrato somem").toBe(0);
    expect.soft(a.candidaturaAberta, "a candidatura aberta fecha").toBe("rejected");
    expect.soft(a.avisoDeC, "D7: a outra parte recebe o aviso, sem nome").toEqual([
      { titulo: "Esta conversa foi encerrada: a outra pessoa saiu da Viva Nomads.", temNome: false },
    ]);
    expect.soft(a.auditoria.linhas, "D10: uma linha de auditoria").toBe(1);
    expect.soft(a.auditoria.chaves.every((c) => !/nome|email|telefone|cpf/.test(c)), "D10: só contagens").toBe(true);
    expect.soft(a.arquivos, "os arquivos do Storage vão ao servidor").toEqual(
      expect.arrayContaining([
        { bucket: "triagem-vinculos", path: "00000000-0000-4000-8000-00000000000a/vinculo.pdf" },
        { bucket: "inquilino-docs", path: "00000000-0000-4000-8000-00000000000a/doc-solto.pdf" },
        { bucket: "avatars", path: "00000000-0000-4000-8000-00000000000a/avatar.webp" },
      ]),
    );
    expect.soft(a.arquivos.some((x) => x.path.includes("doc-contrato")), "o arquivo ligado ao contrato fica").toBe(false);
    expect.soft(a.segunda, "apagar de novo não falha (idempotente)").toBeNull();
    expect.soft(a.documentosDoPerfil, "conferência do CPF: CPF e CNPJ ficam (a emissão fiscal lê-os); LinkedIn, frase e empresa saem").toEqual({
      cpf: "52998224725",
      cnpj: "11222333000181",
      linkedin: null,
      cidadeFrase: null,
      empresa: null,
    });
    expect.soft(a.pendentesGravados?.arquivos ?? [], "1992 (1): a lista dos arquivos por remover fica na auditoria").toEqual(a.arquivos);
    expect.soft(a.pendentesGravados?.fotos, "1992 (1): e a das fotos").toEqual([]);
    expect.soft(a.segundaDevolve?.ja_apagada, "1992 (1): já apagada").toBe(true);
    expect.soft(a.segundaDevolve?.arquivos ?? [], "1992 (1): o caminho \"já apagada\" devolve o pendente").toEqual(a.arquivos);
    expect.soft(
      a.depoisDeGravar?.arquivos ?? [],
      "1992 (1): a remoção tira da lista o que apagou (o avatar saiu; o resto continua pendente)",
    ).toEqual(a.arquivos.filter((x) => x.bucket !== "avatars"));
    expect.soft(a.pendentesGravados?.email_final, "U11: o e-mail final começa por enviar").toBe(true);
    expect.soft(a.segundaDevolve?.email_final, "U11: o caminho \"já apagada\" diz se o e-mail final ainda falta").toBe(true);
    expect.soft(a.depoisDeGravar?.email_final, "U11: enviado, sai da lista").toBe(false);
    expect.soft(a.emailMarcadoNaRepeticao, "N7: gravado com o e-mail final marcado, a repetição lê a marca").toBe(true);
    expect.soft(a.pendentesNaAuditoria, "1992 (1): a lista gravada tem os dois que ficaram").toBe(1);
    expect.soft(a.perfilDepois, "P10–P13: cidade, idiomas, local de trabalho e avisos saem do perfil").toEqual({
      cidade: null,
      idiomas: [],
      localTrabalho: null,
      notifEmail: false,
      notifWhatsapp: false,
      categoriasDesligadas: ["lembretes", "mensagens", "outros", "sugestoes"],
    });
    expect.soft(a.candidaturaAceite, "P14: a candidatura aceite fecha").toBe("rejected");
    expect.soft(a.visita, "P15: a visita pedida cancela").toBe("cancelado");
    expect.soft(a.proposta, "P16: a proposta enviada expira").toBe("expirada");
    expect.soft(a.mensagensSemContratoNoImovelComTerceiros, "P21: a conversa sem contrato sai mesmo com o imóvel sob contrato de terceiros").toBe(0);

    expect.soft(p.apagarF.anuncioSemContrato, "D4: o anúncio sem contrato sai").toBe(0);
    expect.soft(p.pendentesNoAplicar, "a coluna arquivos_pendentes existe depois do aplicar").toBe(1);
    expect.soft(p.apagarF.fotosDevolvidas, "D4: as fotos (publicadas e do rascunho) vão ao servidor").toEqual([
      "https://x/storage/v1/object/public/property-photos/f/p3.webp",
      "https://x/storage/v1/object/public/property-photos/f/rascunho.webp",
    ]);
    expect.soft(p.apagarF.anuncioComContrato, "o anúncio com contrato fica guardado, fora da busca").toBe("paused");
    expect.soft(p.apagarF.fotosDoComContrato, "as fotos do anúncio com contrato ficam").toBe(1);
    expect.soft(p.apagarF.fotosNaRepeticao, "N3: a repetição de uma conta com fotos pendentes devolve as fotos").toEqual(p.apagarF.fotosDevolvidas);
    expect.soft(p.apagarF.fotosNaRepeticao.length, "N3: e não vem vazia").toBe(2);
    expect.soft(p.apagarF.anuncioDoFormatoAntigo, "P20: o contrato do formato antigo (contracts) também guarda o anúncio").toBe("paused");

    expect.soft(p.reaplicar, "reaplicar a 0385 sem efeito").toBeNull();
    expect.soft(p.aplicar.erro1, "o aplicar corre").toBeNull();
    expect.soft(p.aplicar.erro2, "o aplicar corre de novo").toBeNull();
    expect.soft(p.aplicar.registos, "regista-se uma vez").toBe(1);
    expect.soft(p.aplicar.nome).toBe("0385_apagar_conta_e1349");
    expect.soft(p.rollback.erro, "o rollback corre").toBeNull();
    expect.soft(p.rollback.registo, "o rollback tira o registo").toBe(0);
    expect.soft(p.rollback.funcoes, "o rollback tira as três funções").toBe(0);
    expect.soft(p.rollback.authAntiga, "o rollback devolve a porta antiga").toBe(true);
    expect.soft([p.rollback.tabela, p.rollback.coluna], "com contas apagadas, a auditoria e a marca ficam").toEqual([1, 1]);
  });
});
