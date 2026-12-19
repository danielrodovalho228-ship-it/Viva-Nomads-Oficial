/*
  E1271 PR 2 — a semente do ambiente de testes (ESPEC-E1271 v2, P2.1–P2.3): idempotente, nunca apaga, com as travas
  próprias, e o elenco completo conferido no fim. O núcleo (semear) corre sobre um "porto" — o acesso ao banco — que no
  CLI é o cliente de serviço do Supabase e aqui é um banco em memória.
    S1  semente contra o host de produção (ou fora do de testes): recusa, sem escrever;
    S3  corrida duas vezes: o mesmo estado, nada apagado nem duplicado;
    S4  a conta da equipe com qualquer marca de QA: falha;
    S5  o elenco sem uma das quatro famílias: falha;
    S9  uma conta fora de @teste.vivanomads.test, não listada nas exceções (N = 0): recusa, nomeando-a, sem escrever.
  Roda: node --test tests/teste/semente.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CONTA_PROVA_APAGAR, CONTA_SO_MORADOR, DOMINIO_TESTE, ELENCO, FAMILIAS, paraDominioDeTestes, conferirElenco, contasForaDoDominio, travaDaSemente, IMOVEIS_DA_SEMENTE } from "../../scripts/teste/elenco.mjs";
import { semear, portoSupabase } from "../../scripts/teste/semear.mjs";
import { PERSONAS, criarContrato as criarContratoDaPersona, renovarContrato as renovarContratoDaPersona } from "../../scripts/lab/personas.mjs";

type Conta = { id: string; email: string; senha?: string; meta?: Record<string, unknown> };
type Perfil = Record<string, unknown> & { id: string; email: string };

/** O banco em memória: as mesmas operações que o porto real faz no Supabase, e um registo de tudo o que escreve. */
function bancoFalso(inicial: string[] = []) {
  const contas: Conta[] = inicial.map((email, i) => ({ id: `u${i}`, email }));
  const perfis = new Map<string, Perfil>(contas.map((c) => [c.id, { id: c.id, email: c.email }]));
  const imoveis: { id: string; owner_id: string; title: string }[] = [];
  const documentos: { property_id: string; owner_id: string; document_status: string }[] = [];
  const contratos: { id: string; property_id: string; tenant_id: string; inicioEmDias?: number; assinado?: boolean; status?: string }[] = [];
  const totp = new Set<string>();
  const qaEntradas: string[] = [];
  const buckets = new Set<string>();
  const escritas: string[] = [];
  let n = 100;
  const porto = {
    listarContas: async () => contas.map((c) => ({ id: c.id, email: c.email })),
    criarConta: async (p: { email: string; senha: string; nome: string }) => {
      escritas.push(`criarConta ${p.email}`);
      const c = { id: `u${n++}`, email: p.email, senha: p.senha };
      contas.push(c);
      perfis.set(c.id, { id: c.id, email: c.email });
      return c.id;
    },
    atualizarConta: async (id: string, p: { senha: string }) => {
      escritas.push(`atualizarConta ${id}`);
      contas.find((c) => c.id === id)!.senha = p.senha;
    },
    gravarPerfil: async (id: string, marcas: Record<string, unknown>) => {
      escritas.push(`gravarPerfil ${id}`);
      perfis.set(id, { ...perfis.get(id)!, ...marcas });
    },
    lerPerfis: async (emails: string[]) => [...perfis.values()].filter((p) => emails.includes(p.email)),
    contarQaEntradas: async (id: string) => qaEntradas.filter((x) => x === id).length,
    temTotp: async (id: string) => totp.has(id),
    inscreverTotp: async (id: string) => {
      escritas.push(`inscreverTotp ${id}`);
      totp.add(id);
    },
    garantirCaixa: async () => {
      if (!buckets.has("lab-caixa")) escritas.push("criarCaixa");
      buckets.add("lab-caixa");
    },
    acharImovel: async (titulo: string) => imoveis.find((i) => i.title === titulo)?.id ?? null,
    criarImovel: async (ownerId: string, titulo: string) => {
      escritas.push(`criarImovel ${titulo}`);
      const id = `p${n++}`;
      imoveis.push({ id, owner_id: ownerId, title: titulo });
      return id;
    },
    // ORDEM-DUET-2387: como o porto real, só escreve se o imóvel não tiver documento aprovado.
    garantirDocumentoAprovado: async (propertyId: string, ownerId: string) => {
      if (documentos.some((d) => d.property_id === propertyId && d.document_status === "approved")) return false;
      escritas.push(`criarDocumentoAprovado ${propertyId}`);
      documentos.push({ property_id: propertyId, owner_id: ownerId, document_status: "approved" });
      return true;
    },
    // E1283 (ORDEM-DUET 1587): como o porto real, a procura ignora o contrato cancelado.
    acharContrato: async (propertyId: string) => contratos.find((c) => c.property_id === propertyId && c.status !== "cancelado")?.id ?? null,
    criarContrato: async (propertyId: string, tenantId: string, opcoes?: { inicioEmDias?: number }) => {
      escritas.push(`criarContrato ${propertyId}`);
      const id = `c${n++}abcdef-0000-4000-8000-000000000000`;
      contratos.push({ id, property_id: propertyId, tenant_id: tenantId, inicioEmDias: opcoes?.inicioEmDias });
      return id;
    },
    // Risco 3 (ORDEM-DUET 1581, opção i): como o porto real, só renova um contrato por assinar.
    renovarContrato: async (contratoId: string, opcoes: { inicioEmDias: number }) => {
      const c = contratos.find((x) => x.id === contratoId)!;
      if (c.assinado) return false;
      escritas.push(`renovarContrato ${contratoId}`);
      c.inicioEmDias = opcoes.inicioEmDias;
      return true;
    },
  };
  return { porto, contas, perfis, imoveis, documentos, contratos, totp, qaEntradas, escritas, buckets };
}

const SENHA = "uma-senha-de-teste-com-16+";
/** ASSERÇÃO ALTERADA (ORDEM-DUET-2260): as corridas usam a lista de exceções REAL, como a linha de comando (antes, []
 *  — que valia por a lista nascer vazia). Sem ela a segunda corrida recusaria a proprietario2 (teste "D7" abaixo). */
const EXCECOES: { email: string; motivo: string }[] = JSON.parse(readFileSync("scripts/teste/excecoes-de-dominio.json", "utf8"));
const instantaneo = (b: ReturnType<typeof bancoFalso>) =>
  JSON.stringify({
    contas: b.contas.map((c) => c.email).sort(),
    perfis: [...b.perfis.values()].map((p) => ({ ...p, id: undefined })).sort((a, z) => String(a.email).localeCompare(String(z.email))),
    imoveis: b.imoveis.map((i) => i.title).sort(),
    contratos: b.contratos.length,
    totp: b.totp.size,
  });

test("P2.3 — o domínio único: as 13 personas do laboratório com a mesma parte local em @teste.vivanomads.test", () => {
  assert.equal(DOMINIO_TESTE, "teste.vivanomads.test");
  assert.equal(paraDominioDeTestes("ana.lima@lab.vivanomads.test"), "ana.lima@teste.vivanomads.test");
  const personas = ELENCO.filter((c) => c.familia === "personas");
  assert.equal(personas.length, 13);
  assert.deepEqual(personas.map((c) => c.email), PERSONAS.map((p: { email: string }) => paraDominioDeTestes(p.email)));
  // ASSERÇÃO ALTERADA (ORDEM-DUET-2260 e 2273): toda conta do elenco fora do domínio de testes está na lista de
  // exceções e tem is_teste; as exceções que NÃO são do elenco são só as contas que já viviam no banco de testes
  // (ORDEM-DUET-2273) — a semente não as cria nem as toca.
  const excecoes: { email: string; motivo: string }[] = JSON.parse(readFileSync("scripts/teste/excecoes-de-dominio.json", "utf8"));
  const emails = excecoes.map((x) => x.email);
  const foraDoElenco = ELENCO.filter((c) => !c.email.endsWith(`@${DOMINIO_TESTE}`));
  for (const c of foraDoElenco) {
    assert.ok(emails.includes(c.email), `${c.email}: do elenco, fora do domínio e fora das exceções`);
    assert.equal((c.marcas as { is_teste?: boolean }).is_teste, true, c.email);
  }
  const alheias = excecoes.filter((x) => !ELENCO.some((c) => c.email === x.email));
  assert.equal(alheias.length, 6);
  for (const x of alheias) assert.match(x.motivo, /^ORDEM-DUET-2273: /, x.email);
});

test("P2.2 — as cinco famílias e as marcas exactas", () => {
  // ASSERÇÃO ALTERADA (ORDEM-DUET-2260): a quinta família, "combinada" (a proprietario2 das jornadas do Zeus).
  // ASSERÇÃO ALTERADA (ORDEM-DUET-2362): a sexta família, "prova" (a conta dedicada à prova de apagar a conta).
  // ASSERÇÃO ALTERADA (§79 do coordenador, 18/12): a sétima família, "papel-unico" (a conta só de morador, para provar o
  // seletor de modo escondido). Não entra na "prova": essa família tem só a conta que a prova de apagar gasta (A1).
  assert.deepEqual([...FAMILIAS].sort(), ["combinada", "equipe", "observador", "papel-unico", "personas", "prova", "qa"].sort());
  assert.deepEqual(ELENCO.find((c) => c.email === "proprietario2@vivanomads.com.br")!.marcas, { role: "owner", is_teste: true });
  // ORDEM-DUET-2268: a conta do Zeus, morador comum (tenant, sem nenhuma marca de QA nem de equipe), na mesma família.
  const zeus = ELENCO.find((c) => c.email === "zeus@vivanomads.com.br");
  assert.deepEqual(zeus && { familia: zeus.familia, marcas: zeus.marcas }, { familia: "combinada", marcas: { role: "tenant", is_teste: true } });
  const por = (e: string) => ELENCO.find((c) => c.email === e)! as { marcas: Record<string, unknown>; totp?: boolean };
  assert.deepEqual(por("equipe.decide@teste.vivanomads.test").marcas, { role: "admin", qa_admin: false, qa_leitor: false, is_teste: false, recebe_alertas_operacionais: true });
  assert.equal(por("equipe.decide@teste.vivanomads.test").totp, true);
  assert.deepEqual(por("qa.admin@teste.vivanomads.test").marcas, { role: "admin", qa_admin: true, qa_leitor: false, is_teste: true });
  assert.equal(por("qa.leitor@teste.vivanomads.test").marcas.qa_leitor, true);
});

test("S3 — a semente corrida duas vezes: o mesmo estado; nada apagado nem duplicado", async () => {
  const b = bancoFalso();
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  const depois1 = instantaneo(b);
  const contas1 = b.contas.length;
  const antesDaSegunda = b.escritas.length;
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  assert.equal(instantaneo(b), depois1);
  assert.equal(b.contas.length, contas1);
  assert.equal(b.contas.length, ELENCO.length);
  assert.equal(b.imoveis.length, IMOVEIS_DA_SEMENTE.length);
  // ORDEM-DUET 1576: dois contratos — o de 20/11 (entrada passada) e o de entrada futura (Paulo Essencial ↔ Ana Souza).
  // ASSERÇÃO ALTERADA (preparação da Z-067): três — mais a estadia do Zeus no Imóvel 7 (antes, 2).
  assert.equal(b.contratos.length, IMOVEIS_DA_SEMENTE.filter((i) => i.contratoCom).length);
  assert.equal(b.contratos.length, 3);
  assert.ok(IMOVEIS_DA_SEMENTE.every((i) => i.titulo.startsWith("[semente] ")), "chave natural [semente]");
  assert.equal(b.totp.size, 1, "só a equipe inscreve o TOTP, uma vez");
  // A segunda corrida só actualiza (senha e marcas); não cria nada.
  const segunda = b.escritas.slice(antesDaSegunda);
  assert.ok(!segunda.some((e) => /^(criar|inscrever)/.test(e)), segunda.filter((e) => /^(criar|inscrever)/.test(e)).join(", "));
});

test("S3 — uma conta que já existe (criada à mão) é actualizada, não recriada", async () => {
  const b = bancoFalso(["ana.lima@teste.vivanomads.test"]);
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  assert.equal(b.contas.filter((c) => c.email === "ana.lima@teste.vivanomads.test").length, 1);
  assert.equal(b.contas.find((c) => c.email === "ana.lima@teste.vivanomads.test")!.id, "u0");
  assert.ok(b.escritas.includes("atualizarConta u0"));
});

test("S9 — uma conta fora de @teste.vivanomads.test, não listada: recusa, nomeando-a, SEM escrever nada (N = 0)", async () => {
  const b = bancoFalso(["alguem@gmail.com", "ana.lima@teste.vivanomads.test"]);
  await assert.rejects(semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES }), (e: Error) => /alguem@gmail\.com/.test(e.message) && !/proprietario2/.test(e.message));
  assert.deepEqual(b.escritas, []);
  // Listada nas exceções (o e-mail exacto, com motivo): passa.
  await semear({ porto: b.porto, senha: SENHA, excecoes: [{ email: "alguem@gmail.com", motivo: "teste" }] });
  // Nem subdomínio nem sufixo colado contam como o domínio de testes.
  assert.deepEqual(contasForaDoDominio(["a@sub.teste.vivanomads.test", "b@xteste.vivanomads.test", "c@teste.vivanomads.test", "D@TESTE.VIVANOMADS.TEST"], []), ["a@sub.teste.vivanomads.test", "b@xteste.vivanomads.test"]);
  assert.deepEqual(contasForaDoDominio(["a@gmail.com"], [{ email: "A@gmail.com ", motivo: "x" }]), [], "a exceção compara normalizada");
});

test("S9 — o ficheiro de exceções: as 2 contas combinadas (2260, 2268) e as 6 contas que já viviam no banco de testes (2273), e-mail exacto com motivo", () => {
  // ASSERÇÃO ALTERADA (ORDEM-DUET-2273): às duas contas combinadas das jornadas do Zeus juntam-se as 6 contas
  // legítimas do ambiente de teste que a corrida de 10/12 encontrou (decisão do Gerente: nada se apaga). O endereço da
  // conta pessoal só vive no ficheiro: aqui confere-se pelo motivo.
  const x: { email: string; motivo: string }[] = JSON.parse(readFileSync("scripts/teste/excecoes-de-dominio.json", "utf8"));
  assert.equal(x.length, 8);
  assert.deepEqual(x.slice(0, 2).map((e) => e.email), ["proprietario2@vivanomads.com.br", "zeus@vivanomads.com.br"]);
  assert.match(x[0].motivo, /ORDEM-DUET-2260/);
  assert.match(x[1].motivo, /ORDEM-DUET-2268/);
  const motivo = (e: string) => x.find((y) => y.email === e)?.motivo;
  for (const e of ["proprietario1@vivanomads.com.br", "inquilino1@vivanomads.com.br"])
    assert.equal(motivo(e), "ORDEM-DUET-2273: conta de teste provada do elenco — QA do Gerente", e);
  for (const e of ["lotus-ocupado@vivanomads.com.br", "lotus-importa@vivanomads.com.br", "lotus-semfotos@vivanomads.com.br"])
    assert.equal(motivo(e), "ORDEM-DUET-2273: conta das rondas da Lótus, executora de QA", e);
  const pessoal = x.filter((y) => y.motivo === "ORDEM-DUET-2273: conta pessoal do Daniel no ambiente de teste");
  assert.equal(pessoal.length, 1);
  assert.match(pessoal[0].email, /^[^@\s]+@gmail\.com$/, "e-mail exacto, sem curinga");
  // Cada exceção é um e-mail exacto (minúsculas, sem espaços, sem curinga) e aparece uma só vez.
  for (const y of x) assert.match(y.email, /^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]+$/, y.email);
  assert.equal(new Set(x.map((y) => y.email)).size, x.length);
});

test("S4 — a conta da equipe com qualquer marca de QA (ou uma linha em qa_entradas, ou sem TOTP): a semente falha", async () => {
  for (const estraga of [{ qa_admin: true }, { qa_leitor: true }, { is_teste: true }, { role: "tenant" }, { recebe_alertas_operacionais: false }]) {
    const b = bancoFalso();
    await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
    const equipe = b.contas.find((c) => c.email === "equipe.decide@teste.vivanomads.test")!;
    b.perfis.set(equipe.id, { ...b.perfis.get(equipe.id)!, ...estraga });
    const perfis = await b.porto.lerPerfis(ELENCO.map((c) => c.email));
    const erros = conferirElenco({ perfis, qaEntradas: { [equipe.email]: 0 }, totp: { [equipe.email]: true } });
    assert.ok(erros.some((m) => m.includes("equipe.decide")), `${JSON.stringify(estraga)}: ${erros.join("; ")}`);
  }
  const b = bancoFalso();
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  const perfis = await b.porto.lerPerfis(ELENCO.map((c) => c.email));
  assert.deepEqual(conferirElenco({ perfis, qaEntradas: { "equipe.decide@teste.vivanomads.test": 0 }, totp: { "equipe.decide@teste.vivanomads.test": true } }), []);
  assert.ok(conferirElenco({ perfis, qaEntradas: { "equipe.decide@teste.vivanomads.test": 1 }, totp: { "equipe.decide@teste.vivanomads.test": true } }).some((m) => /qa_entradas/.test(m)));
  assert.ok(conferirElenco({ perfis, qaEntradas: { "equipe.decide@teste.vivanomads.test": 0 }, totp: { "equipe.decide@teste.vivanomads.test": false } }).some((m) => /TOTP/.test(m)));
});

test("S4 — a semente falha (não só a função) quando uma marca da equipe fica errada no banco", async () => {
  const b = bancoFalso();
  // O banco "ignora" a escrita das marcas da equipe (como uma política que a reverte): a conferência apanha.
  const gravar = b.porto.gravarPerfil;
  b.porto.gravarPerfil = async (id, marcas) => (marcas.role === "admin" && marcas.qa_admin === false ? gravar(id, { ...marcas, is_teste: true }) : gravar(id, marcas));
  await assert.rejects(semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES }), /equipe\.decide/);
});

test("S5 — o elenco sem uma das quatro famílias: a semente falha", () => {
  for (const familia of FAMILIAS) {
    const perfis = ELENCO.filter((c) => c.familia !== familia).map((c) => ({ email: c.email, ...c.marcas }));
    const erros = conferirElenco({ perfis, qaEntradas: { "equipe.decide@teste.vivanomads.test": 0 }, totp: { "equipe.decide@teste.vivanomads.test": true } });
    assert.ok(erros.some((m) => m.includes(familia) || m.includes("falta")), `${familia}: ${erros.join("; ")}`);
  }
});

test("S1 — a trava da semente: o host tem de ser o de TESTE_SUPABASE_URL e nunca o de produção", () => {
  const bom = { SUPABASE_URL_ALVO: "https://teste123.supabase.co", TESTE_SUPABASE_URL: "https://teste123.supabase.co", PRODUCAO_SUPABASE_HOST: "prod456.supabase.co", TESTE_SENHA: SENHA };
  assert.deepEqual(travaDaSemente(bom), []);
  assert.ok(travaDaSemente({ ...bom, SUPABASE_URL_ALVO: "https://prod456.supabase.co", TESTE_SUPABASE_URL: "https://prod456.supabase.co" }).some((m) => /produção/.test(m)));
  assert.ok(travaDaSemente({ ...bom, SUPABASE_URL_ALVO: "https://outro.supabase.co" }).some((m) => /TESTE_SUPABASE_URL/.test(m)));
  assert.ok(travaDaSemente({ ...bom, PRODUCAO_SUPABASE_HOST: "" }).some((m) => /PRODUCAO_SUPABASE_HOST/.test(m)), "sem o host de produção para comparar, recusa");
  assert.ok(travaDaSemente({ ...bom, TESTE_SENHA: "curta" }).some((m) => /TESTE_SENHA/.test(m)));
  const e = travaDaSemente({ ...bom, SUPABASE_URL_ALVO: "https://prod456.supabase.co", TESTE_SUPABASE_URL: "https://prod456.supabase.co" }).join(" ");
  assert.ok(!e.includes("prod456"), "não imprime o host");
});

test("S1 — o CLI da semente com o host de produção sai ≠ 0 e não chega a ligar ao banco", async () => {
  const { spawnSync } = await import("node:child_process");
  const r = spawnSync(process.execPath, ["scripts/teste/semear.mjs"], {
    env: { PATH: process.env.PATH ?? "", SUPABASE_URL_ALVO: "https://prod456.supabase.co", TESTE_SUPABASE_URL: "https://prod456.supabase.co", PRODUCAO_SUPABASE_HOST: "prod456.supabase.co", TESTE_SENHA: SENHA, SUPABASE_SERVICE_ROLE_KEY: "x" } as unknown as NodeJS.ProcessEnv,
    encoding: "utf8",
    timeout: 20000,
  });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /::error::/);
  assert.doesNotMatch(`${r.stdout}${r.stderr}`, /fetch failed|ENOTFOUND|getaddrinfo/, "recusa antes de qualquer ligação");
});

// A mordida da Pista 3 (head 381ef02e0): S9-2 e S4-3.
test("F-S9 — uma exceção listada aceita SÓ essa conta; outra fora do domínio continua recusada", async () => {
  assert.deepEqual(contasForaDoDominio(["listada@gmail.com", "outra@gmail.com"], [{ email: "listada@gmail.com", motivo: "x" }]), ["outra@gmail.com"]);
  const b = bancoFalso(["listada@gmail.com", "outra@gmail.com"]);
  await assert.rejects(semear({ porto: b.porto, senha: SENHA, excecoes: [{ email: "listada@gmail.com", motivo: "x" }] }), (e: Error) => /outra@gmail\.com/.test(e.message) && !/listada/.test(e.message));
  assert.deepEqual(b.escritas, []);
});

test("F-S4 — uma marca ausente nunca conta como certa (nem a que devia ser false)", () => {
  const completos = ELENCO.map((c) => ({ email: c.email, ...c.marcas }));
  const equipe = { "equipe.decide@teste.vivanomads.test": 0 };
  const totp = { "equipe.decide@teste.vivanomads.test": true };
  assert.deepEqual(conferirElenco({ perfis: completos, qaEntradas: equipe, totp }), []);
  for (const [email, marca] of [["qa.admin@teste.vivanomads.test", "qa_admin"], ["equipe.decide@teste.vivanomads.test", "is_teste"], ["equipe.decide@teste.vivanomads.test", "qa_admin"], ["qa.leitor@teste.vivanomads.test", "qa_leitor"]]) {
    const perfis = completos.map((p) => (p.email === email ? Object.fromEntries(Object.entries(p).filter(([k]) => k !== marca)) : p));
    const erros = conferirElenco({ perfis: perfis as never, qaEntradas: equipe, totp });
    assert.ok(erros.some((m) => m.includes(email) && m.includes(marca)), `${email} sem ${marca}: ${erros.join("; ")}`);
  }
});

test("P3.4 — a semente cria a caixa simulada (o bucket privado lab-caixa) uma vez só", async () => {
  const b = bancoFalso();
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  assert.deepEqual([...b.buckets], ["lab-caixa"]);
  assert.equal(b.escritas.filter((e) => e === "criarCaixa").length, 1);
});

// A mordida da Pista 3 (head e799eafc4): X5 — a caixa nasce PRIVADA, e uma caixa pública já existente é recusada.
test("F-X5 — garantirCaixaCom: cria o lab-caixa com public: false; não recria; recusa um lab-caixa público", async () => {
  const { garantirCaixaCom } = await import("../../scripts/teste/semear.mjs");
  const chamadas: unknown[] = [];
  const storage = (existente: { public: boolean } | null) => ({
    getBucket: async (nome: string) => (chamadas.push(["get", nome]), { data: existente ? { name: nome, ...existente } : null, error: existente ? null : { message: "not found" } }),
    createBucket: async (nome: string, op: unknown) => (chamadas.push(["create", nome, op]), { data: { name: nome }, error: null }),
  });
  // E1305: a linha "✓ caixa simulada criada" vai pelo registo que se passa (a linha de comando passa o console.log);
  // escrita directa no stdout do filho do node --test baralhava o protocolo do executor no Node 22.
  const linhas: string[] = [];
  await garantirCaixaCom(storage(null), (s: string) => linhas.push(s));
  assert.deepEqual(chamadas.at(-1), ["create", "lab-caixa", { public: false }]);
  assert.deepEqual(linhas, ["✓ caixa simulada criada (bucket privado lab-caixa)"]);
  chamadas.length = 0;
  await garantirCaixaCom(storage({ public: false }), (s: string) => linhas.push(s));
  assert.equal(linhas.length, 1, "não recria, não anuncia");
  assert.ok(!chamadas.some((c) => (c as unknown[])[0] === "create"), "não recria");
  await assert.rejects(garantirCaixaCom(storage({ public: true })), /público/);
  // O porto real usa esta função (e nada mais) para a caixa.
  const src = readFileSync("scripts/teste/semear.mjs", "utf8");
  assert.match(src, /async garantirCaixa\(\) \{\n\s*await garantirCaixaCom\(admin\.storage\);\n\s*\}/);
  assert.equal((src.match(/createBucket\(/g) ?? []).length, 1, "um só createBucket, dentro de garantirCaixaCom");
});

// A mordida da Pista 3 (delta até 938b3a2b4): BX4 — o erro do createBucket nunca é engolido.
test("F-BX4 — se o createBucket devolve erro, garantirCaixaCom rejeita a falar do lab-caixa (nunca diz que criou)", async () => {
  const { garantirCaixaCom } = await import("../../scripts/teste/semear.mjs");
  const storage = {
    getBucket: async () => ({ data: null, error: { message: "not found" } }),
    createBucket: async () => ({ data: null, error: { message: "permissão negada" } }),
  };
  await assert.rejects(garantirCaixaCom(storage), /lab-caixa[\s\S]*permissão negada/);
});

// ORDEM-DUET 1576 — a prova do E1277 em UAT precisa de um contrato que ainda se possa assinar: a entrada no futuro.
test("o segundo contrato da semente: Paulo Essencial (dono) e Ana Souza (moradora), com a entrada ~10 dias à frente; o de 20/11 fica igual", async () => {
  // ASSERÇÃO ALTERADA (preparação Z-067): o contrato de entrada futura da prova do E1277 continua um só; a estadia do
  // Zeus (Imóvel 7) também tem a entrada futura, mas é a assinada pelo site (assinarPeloSite). Antes, o filtro não
  // olhava para `assinarPeloSite`.
  const futuro = IMOVEIS_DA_SEMENTE.filter((i) => i.contratoCom && (i.inicioEmDias ?? -10) > 0 && !i.assinarPeloSite);
  assert.equal(futuro.length, 1);
  assert.equal(futuro[0].dono, `paulo.essencial@${DOMINIO_TESTE}`);
  assert.equal(futuro[0].contratoCom, `ana.souza@${DOMINIO_TESTE}`);
  assert.equal(futuro[0].inicioEmDias, 10);
  const original = IMOVEIS_DA_SEMENTE.find((i) => i.titulo === "[semente] Imóvel 1 — Paulo Essencial")!;
  assert.equal(original.contratoCom, `ana.souza@${DOMINIO_TESTE}`);
  assert.equal(original.inicioEmDias ?? -10, -10, "o contrato existente não muda");
  const b = bancoFalso();
  const linhas: string[] = [];
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES, log: (s) => linhas.push(s) });
  const pid = b.imoveis.find((i) => i.title === futuro[0].titulo)!.id;
  assert.equal(b.contratos.find((c) => c.property_id === pid)!.inicioEmDias, 10, "a semente pede a entrada futura ao criar");
  assert.ok(linhas.some((l) => l.includes(futuro[0].titulo) && /VN-CT-[0-9A-F]{8}/.test(l)), "a semente diz o número do contrato novo");
});

test("criarContrato (personas): por omissão a entrada fica 10 dias atrás; com inicioEmDias, o bloco começa aí e dura 60 dias", async () => {
  const blocos: Record<string, unknown>[] = [];
  const admin = {
    from: (t: string) => ({
      insert: (linha: Record<string, unknown>) => {
        if (t === "contrato_blocos") {
          blocos.push(linha);
          return Promise.resolve({ error: null });
        }
        return { select: () => ({ single: async () => ({ data: { id: "c1" }, error: null }) }) };
      },
    }),
  };
  const dia = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
  await criarContratoDaPersona(admin, "p1", "t1");
  await criarContratoDaPersona(admin, "p1", "t1", { inicioEmDias: 10 });
  assert.deepEqual([blocos[0].inicio, blocos[0].fim], [dia(-10), dia(49)]);
  assert.deepEqual([blocos[1].inicio, blocos[1].fim], [dia(10), dia(69)]);
});

// Risco 3 da Pista 3 (ORDEM-DUET 1581, opção i): correr a semente outra vez renova a janela do contrato de entrada futura
// enquanto ele estiver por assinar; o contrato do Imóvel 1 nunca é escrito.
test("R3 — a segunda corrida renova as datas do contrato de entrada futura (por assinar) e nunca escreve no do Imóvel 1", async () => {
  const b = bancoFalso();
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  // ASSERÇÃO ALTERADA (Z-067): o contrato de entrada futura da prova do E1277 (o do Imóvel 4); a estadia do Zeus
  // (Imóvel 7, assinarPeloSite) também renova a janela enquanto estiver por assinar. Antes, havia um só contrato futuro.
  const futuro = IMOVEIS_DA_SEMENTE.find((i) => (i.inicioEmDias ?? -10) > 0 && !i.assinarPeloSite)!;
  const pidF = b.imoveis.find((i) => i.title === futuro.titulo)!.id;
  const pid1 = b.imoveis.find((i) => i.title === "[semente] Imóvel 1 — Paulo Essencial")!.id;
  const cF = b.contratos.find((c) => c.property_id === pidF)!;
  const c1 = b.contratos.find((c) => c.property_id === pid1)!;
  cF.inicioEmDias = -3; // a janela passou desde a primeira corrida
  const antes = b.escritas.length;
  const linhas: string[] = [];
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES, log: (s) => linhas.push(s) });
  const segunda = b.escritas.slice(antes);
  // ASSERÇÃO ALTERADA (Z-067): renovam-se os dois por assinar — o do Imóvel 4 e a estadia do Zeus; antes, só um.
  const pid7 = b.imoveis.find((i) => i.title === IMOVEIS_DA_SEMENTE.find((x) => x.assinarPeloSite)!.titulo)!.id;
  const c7 = b.contratos.find((c) => c.property_id === pid7)!;
  assert.deepEqual(segunda.filter((e) => e.startsWith("renovarContrato")).sort(), [`renovarContrato ${cF.id}`, `renovarContrato ${c7.id}`].sort());
  assert.equal(cF.inicioEmDias, 10, "a entrada volta a ficar 10 dias à frente");
  assert.ok(!segunda.some((e) => e.includes(c1.id)), "nada escrito no contrato do Imóvel 1");
  assert.ok(linhas.some((l) => l.includes(futuro.titulo) && /renovad/.test(l)), linhas.join("\n"));
});

test("R3 — um contrato de entrada futura já assinado não é renovado (a semente diz que as datas ficam)", async () => {
  const b = bancoFalso();
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  // ASSERÇÃO ALTERADA (Z-067): o do Imóvel 4, pelo mesmo filtro do R3 acima; antes, o primeiro futuro.
  const futuro = IMOVEIS_DA_SEMENTE.find((i) => (i.inicioEmDias ?? -10) > 0 && !i.assinarPeloSite)!;
  const cF = b.contratos.find((c) => c.property_id === b.imoveis.find((i) => i.title === futuro.titulo)!.id)!;
  cF.assinado = true;
  cF.inicioEmDias = -3;
  const antes = b.escritas.length;
  const linhas: string[] = [];
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES, log: (s) => linhas.push(s) });
  // ASSERÇÃO ALTERADA (Z-067): nenhuma renovação DESTE contrato (a estadia do Zeus, por assinar, renova a sua); antes,
  // nenhuma renovação de todo.
  assert.ok(!b.escritas.slice(antes).some((e) => e === `renovarContrato ${cF.id}`));
  assert.equal(cF.inicioEmDias, -3);
  assert.ok(linhas.some((l) => l.includes(futuro.titulo) && /assinado/.test(l)), linhas.join("\n"));
});

// Asserção alterada (ORDEM-DUET 1595, trava 4 da semente, opção i): a renovação deixa de ler e depois escrever — chama a
// função remarcar_bloco_por_assinar (0377), que trava a linha do contrato e só remarca com as duas assinaturas vazias.
test("R3 — renovarContrato (personas): uma chamada à função remarcar_bloco_por_assinar, com o bloco hoje+10..hoje+69; o que ela devolve", async () => {
  const dia = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
  const corre = async (resposta: { data: unknown; error: { message: string } | null }) => {
    const chamadas: [string, Record<string, unknown>][] = [];
    const escritas: string[] = [];
    const admin = {
      rpc: async (nome: string, args: Record<string, unknown>) => (chamadas.push([nome, args]), resposta),
      from: (t: string) => (escritas.push(t), { update: () => ({ eq: () => ({ eq: async () => ({ error: null }) }) }) }),
    };
    const r = await renovarContratoDaPersona(admin, "c1", { inicioEmDias: 10 }).then((v: boolean) => v, (e: Error) => e);
    return { r, chamadas, escritas };
  };
  const ok = await corre({ data: true, error: null });
  assert.equal(ok.r, true);
  assert.deepEqual(ok.chamadas, [["remarcar_bloco_por_assinar", { p_contrato: "c1", p_inicio: dia(10), p_fim: dia(69) }]]);
  assert.deepEqual(ok.escritas, [], "nenhuma escrita direta nas tabelas");
  const assinado = await corre({ data: false, error: null });
  assert.equal(assinado.r, false, "a função recusou (assinado, ou não ativo): a semente diz que as datas ficam");
  const falha = await corre({ data: null, error: { message: "permissão negada" } });
  assert.ok(falha.r instanceof Error && /permissão negada/.test(falha.r.message), "a falha do banco rebenta");
});

// E1283 (ORDEM-DUET 1587, lote 63): a semente ignora o contrato cancelado e recria um vivo; o cancelado fica intocado.
test("D1 — com o contrato da semente cancelado, a semente cria um novo contrato vivo; o cancelado fica intocado", async () => {
  const b = bancoFalso();
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  const futuro = IMOVEIS_DA_SEMENTE.find((i) => (i.inicioEmDias ?? -10) > 0)!;
  const pid = b.imoveis.find((i) => i.title === futuro.titulo)!.id;
  const morto = b.contratos.find((c) => c.property_id === pid)!;
  morto.status = "cancelado";
  morto.inicioEmDias = -3;
  const antes = JSON.stringify(morto);
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  const doImovel = b.contratos.filter((c) => c.property_id === pid);
  assert.equal(doImovel.length, 2);
  assert.equal(JSON.stringify(morto), antes, "o cancelado fica intocado");
  const vivo = doImovel.find((c) => c.status !== "cancelado")!;
  assert.equal(vivo.inicioEmDias, 10, "o novo nasce com a entrada a +10 dias");
});

test("D2 — correr a semente duas vezes depois do cancelamento não cria dois contratos vivos", async () => {
  const b = bancoFalso();
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  const futuro = IMOVEIS_DA_SEMENTE.find((i) => (i.inicioEmDias ?? -10) > 0)!;
  const pid = b.imoveis.find((i) => i.title === futuro.titulo)!.id;
  b.contratos.find((c) => c.property_id === pid)!.status = "cancelado";
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  assert.equal(b.contratos.filter((c) => c.property_id === pid && c.status !== "cancelado").length, 1);
});

test("D3 — o porto real procura só os contratos não cancelados (status=neq.cancelado)", async () => {
  const { portoSupabase } = await import("../../scripts/teste/semear.mjs");
  const antes = globalThis.fetch;
  const buscas: string[] = [];
  globalThis.fetch = (async (url: string | URL | Request) => {
    const u = new URL(String(url instanceof Request ? url.url : url));
    if (u.pathname.endsWith("/contratos")) buscas.push(u.search);
    return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  try {
    const porto = await portoSupabase({ url: "http://semente.invalid", chaveServico: "s", chaveAnon: "a", senha: "x" });
    assert.equal(await porto.acharContrato("p1"), null);
    assert.equal(buscas.length, 1);
    assert.match(buscas[0], /property_id=eq\.p1/);
    assert.match(buscas[0], /status=neq\.cancelado/);
  } finally {
    globalThis.fetch = antes;
  }
});

test("D7 (ORDEM-DUET-2260) — a proprietario2 só passa pela exceção: sem a lista, a segunda corrida recusa, nomeando-a, sem escrever", async () => {
  const b = bancoFalso();
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  assert.ok(b.contas.some((c) => c.email === "proprietario2@vivanomads.com.br"), "a semente cria a proprietario2");
  const antes = b.escritas.length;
  await assert.rejects(semear({ porto: b.porto, senha: SENHA, excecoes: [] }), (e: Error) => /proprietario2@vivanomads\.com\.br/.test(e.message));
  assert.equal(b.escritas.length, antes, "nada escrito");
});

test("D7 (ORDEM-DUET-2268) — o zeus@ entra como morador de teste e só pela sua exceção: sem ela, a segunda corrida recusa-o, sem escrever", async () => {
  const b = bancoFalso();
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  const conta = b.contas.find((c) => c.email === "zeus@vivanomads.com.br");
  assert.ok(conta, "a semente cria o zeus@");
  const perfil = (await b.porto.lerPerfis(["zeus@vivanomads.com.br"]))[0] as Record<string, unknown>;
  assert.equal(perfil.role, "tenant");
  assert.equal(perfil.is_teste, true);
  assert.notEqual(perfil.qa_admin, true);
  assert.notEqual(perfil.qa_leitor, true);
  const antes = b.escritas.length;
  const soProprietario2 = EXCECOES.filter((x) => x.email !== "zeus@vivanomads.com.br");
  await assert.rejects(
    semear({ porto: b.porto, senha: SENHA, excecoes: soProprietario2 }),
    (e: Error) => /zeus@vivanomads\.com\.br/.test(e.message) && !/proprietario2/.test(e.message),
  );
  assert.equal(b.escritas.length, antes, "nada escrito");
});

test("ORDEM-DUET-2273 — com as 6 contas que já viviam no banco de testes, a semente corre e não as toca; uma conta inventada fora da lista ainda recusa tudo", async () => {
  const alheias = EXCECOES.filter((x) => !ELENCO.some((c) => c.email === x.email)).map((x) => x.email);
  assert.equal(alheias.length, 6);
  // A corrida de 10/12: o banco já tinha as 6. Com a lista real, passa; as 6 não são criadas nem actualizadas.
  const b = bancoFalso(alheias);
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  const idsAlheias = alheias.map((_, i) => `u${i}`);
  assert.deepEqual(b.escritas.filter((w) => idsAlheias.some((id) => w.endsWith(` ${id}`))), [], "nenhuma escrita nas 6 contas");
  assert.equal(b.contas.length, alheias.length + ELENCO.length);
  // A guarda continua a morder: uma conta inventada fora do domínio e fora da lista recusa a corrida inteira.
  const c = bancoFalso([...alheias, "inventada@vivanomads.com.br"]);
  await assert.rejects(
    semear({ porto: c.porto, senha: SENHA, excecoes: EXCECOES }),
    (e: Error) => /há 1 conta\(s\).*inventada@vivanomads\.com\.br — nada foi escrito/.test(e.message),
  );
  assert.deepEqual(c.escritas, [], "nada escrito");
});

/*
  ORDEM-DUET-2362 — a conta dedicada à prova de apagar a conta entra no elenco (decisão do Daniel, 11/12: não se gasta a
  conta da Lótus). O endereço fica legível no código (CONTA_PROVA_APAGAR) e a semente recria-a depois de apagada:
    A1 o endereço exacto, no domínio de testes, numa família própria ("prova"), uma só vez no elenco;
    A2 as marcas exactas: morador, com a marca de teste, sem marca de equipe nem de QA/leitor, sem alertas;
    A3 no domínio, não precisa da lista de exceções (e não está nela);
    A4 a semente cria-a quando falta (a prova apagou-a) com a senha do elenco e o nome que diz o que ela é, e na segunda
       corrida só actualiza (nada duplicado);
    A5 a conferência do fim apanha a conta em falta ou com qualquer marca errada.
*/
test("A1 — ORDEM-DUET-2362: a conta da prova de apagar no elenco, endereço exacto, família própria, uma só vez", () => {
  assert.equal(CONTA_PROVA_APAGAR, "prova.apagar.conta@teste.vivanomads.test");
  const c = ELENCO.filter((x) => x.email === CONTA_PROVA_APAGAR);
  assert.equal(c.length, 1);
  assert.equal(c[0].familia, "prova");
  assert.equal(c[0].nome, "Prova Apagar Conta");
  assert.equal(ELENCO.filter((x) => x.familia === "prova").length, 1, "a família tem só esta conta");
  assert.equal((c[0] as { totp?: boolean }).totp, undefined, "sem TOTP");
});

test("A2 — ORDEM-DUET-2362: as marcas exactas (morador, teste, sem equipe nem QA/leitor, sem alertas)", () => {
  const c = ELENCO.find((x) => x.email === CONTA_PROVA_APAGAR)!;
  assert.deepEqual(c.marcas, { role: "tenant", is_teste: true, qa_admin: false, qa_leitor: false, recebe_alertas_operacionais: false });
});

test("A3 — ORDEM-DUET-2362: no domínio de testes, fora da lista de exceções", () => {
  assert.deepEqual(contasForaDoDominio([CONTA_PROVA_APAGAR], []), []);
  assert.ok(!EXCECOES.some((x) => x.email === CONTA_PROVA_APAGAR));
});

test("A4 — ORDEM-DUET-2362: a semente recria a conta apagada (senha do elenco, nome, marcas) e não a duplica", async () => {
  const b = bancoFalso();
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  const conta = b.contas.filter((x) => x.email === CONTA_PROVA_APAGAR);
  assert.equal(conta.length, 1);
  assert.equal(conta[0].senha, SENHA);
  const perfil = b.perfis.get(conta[0].id)!;
  assert.deepEqual(
    { full_name: perfil.full_name, role: perfil.role, is_teste: perfil.is_teste, qa_admin: perfil.qa_admin, qa_leitor: perfil.qa_leitor, alertas: perfil.recebe_alertas_operacionais },
    { full_name: "Prova Apagar Conta", role: "tenant", is_teste: true, qa_admin: false, qa_leitor: false, alertas: false },
  );
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  assert.equal(b.contas.filter((x) => x.email === CONTA_PROVA_APAGAR).length, 1, "segunda corrida: nada duplicado");
  assert.ok(b.escritas.includes(`atualizarConta ${conta[0].id}`), "segunda corrida: só actualiza a senha");
  assert.ok(!b.totp.has(conta[0].id), "sem TOTP");
});

test("A5 — ORDEM-DUET-2362: a conferência apanha a conta em falta e cada marca errada", () => {
  const certos = ELENCO.map((c) => ({ email: c.email, ...c.marcas }));
  assert.deepEqual(conferirElenco({ perfis: certos, qaEntradas: {}, totp: { "equipe.decide@teste.vivanomads.test": true } }), []);
  const sem = certos.filter((p) => p.email !== CONTA_PROVA_APAGAR);
  assert.ok(conferirElenco({ perfis: sem, qaEntradas: {}, totp: { "equipe.decide@teste.vivanomads.test": true } }).some((m) => m.includes(CONTA_PROVA_APAGAR) && m.includes("prova")));
  for (const [marca, errado] of [["role", "owner"], ["is_teste", false], ["qa_admin", true], ["qa_leitor", true], ["recebe_alertas_operacionais", true]] as const) {
    const perfis = certos.map((p) => (p.email === CONTA_PROVA_APAGAR ? { ...p, [marca]: errado } : p));
    const erros = conferirElenco({ perfis, qaEntradas: {}, totp: { "equipe.decide@teste.vivanomads.test": true } });
    assert.ok(erros.some((m) => m.startsWith(`${CONTA_PROVA_APAGAR}: ${marca}`)), `${marca}: ${erros.join("; ")}`);
  }
});

test("A6 — Pista 3 (mordida do #4547): a semente não dá pendência nenhuma à conta da prova (nem imóvel, nem contrato)", () => {
  // O formulário de apagar recusa com anúncios ou contratos: se a semente desse um imóvel ou um contrato a esta conta, a
  // prova de apagar SEM pendências deixava de ser possível depois de cada corrida da semente.
  for (const im of IMOVEIS_DA_SEMENTE) {
    assert.notEqual(im.dono, CONTA_PROVA_APAGAR, `${im.titulo}: dono`);
    assert.notEqual(im.contratoCom, CONTA_PROVA_APAGAR, `${im.titulo}: contrato`);
  }
});

// ORDEM-DUET-2387: os imóveis da semente variada nascem com o documento aprovado, do próprio dono; uma vez só; e o
// imóvel que já existe sem documento (o estado da base de testes em 11/12) ganha-o na corrida seguinte.
test("2387 — cada imóvel da semente tem um documento aprovado, do dono, uma vez só", async () => {
  const b = bancoFalso();
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  assert.equal(b.documentos.length, IMOVEIS_DA_SEMENTE.length);
  for (const im of b.imoveis) {
    const docs = b.documentos.filter((d) => d.property_id === im.id);
    assert.equal(docs.length, 1, im.title);
    assert.equal(docs[0].document_status, "approved");
    assert.equal(docs[0].owner_id, im.owner_id, `o documento é do dono de ${im.title}`);
  }
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  assert.equal(b.documentos.length, IMOVEIS_DA_SEMENTE.length, "a segunda corrida não duplica");
});

test("2387 — o imóvel que já existe sem documento ganha-o; o que já o tem fica como está", async () => {
  const b = bancoFalso();
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  const [primeiro, ...outros] = b.imoveis;
  b.documentos.splice(0, b.documentos.length, ...b.documentos.filter((d) => d.property_id !== primeiro.id));
  const antes = b.escritas.length;
  const linhas: string[] = [];
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES, log: (s) => linhas.push(s) });
  assert.deepEqual(b.escritas.slice(antes).filter((e) => e.startsWith("criarDocumento")), [`criarDocumentoAprovado ${primeiro.id}`]);
  assert.ok(linhas.includes(`✓ documento aprovado: ${primeiro.title}`));
  for (const o of outros) assert.equal(b.documentos.filter((d) => d.property_id === o.id).length, 1);
});

test("2387 — o porto real escreve na qualification_checklists só sem um aprovado, com o dono e approved", () => {
  const src = readFileSync(new URL("../../scripts/teste/semear.mjs", import.meta.url), "utf8");
  const fn = src.slice(src.indexOf("async garantirDocumentoAprovado("), src.indexOf("async acharContrato("));
  assert.match(fn, /\.from\("qualification_checklists"\)\.select\("id"\)\.eq\("property_id", propertyId\)\.eq\("document_status", "approved"\)/);
  assert.match(fn, /if \(\(data \?\? \[\]\)\.length\) return false;/);
  assert.match(fn, /\.insert\(\{ property_id: propertyId, owner_id: ownerId, document_status: "approved", document_reviewed_at: new Date\(\)\.toISOString\(\) \}\)/);
  assert.doesNotMatch(fn, /\.(update|delete|upsert)\(/, "nunca altera nem apaga");
});

// ORDEM-DUET-2387: a corrida de 11/12 (48846598404) parou na D7 com a conta gasta pela prova de apagar a conta — apagada
// no Auth (deleted_at) e com o e-mail trocado por um valor aleatório. O porto REAL (fetch falso) não a lista; uma conta
// viva fora do domínio continua listada (e a D7 recusa-a).
test("2387 — listarContas do porto real ignora só a conta apagada no Auth (deleted_at)", async () => {
  const antes = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request) => {
    const u = new URL(String(url instanceof Request ? url.url : url));
    if (u.pathname.endsWith("/auth/v1/admin/users")) {
      const users = [
        { id: "a1", email: "ana.lima@teste.vivanomads.test", aud: "authenticated" },
        { id: "a2", email: "z40gffAleatorio_semDominio", aud: "authenticated", deleted_at: "2026-12-11T15:20:58Z" },
        { id: "a3", email: "viva@gmail.com", aud: "authenticated" },
        { id: "a4", email: "apagada@gmail.com", aud: "authenticated", deleted_at: "2026-12-11T15:20:58Z" },
        { id: "a5", phone: "5534999999999", aud: "authenticated" },
      ];
      return new Response(JSON.stringify({ users, aud: "authenticated" }), { status: 200, headers: { "content-type": "application/json", "x-total-count": "3" } });
    }
    return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  try {
    const real = await portoSupabase({ url: "http://semente.invalid", chaveServico: "servico", chaveAnon: "anon", senha: "x" });
    const contas = await real.listarContas();
    assert.deepEqual(contas, [{ id: "a1", email: "ana.lima@teste.vivanomads.test" }, { id: "a3", email: "viva@gmail.com" }, { id: "a5", email: "" }]);
    assert.deepEqual(contasForaDoDominio(contas.map((c: { email: string }) => c.email), EXCECOES), ["viva@gmail.com", ""], "as vivas fora do domínio (mesmo sem e-mail) continuam recusadas");
  } finally {
    globalThis.fetch = antes;
  }
});

// Pista 3 (mordida do #4557, ORDEM-DUET-2387): o porto REAL, com fetch falso, nos três caminhos — já aprovado (não
// escreve, devolve false), sem aprovado (escreve uma vez, devolve true) e a escrita recusada pelo banco (a semente PARA:
// um erro engolido deixaria o imóvel sem documento com a semente a dizer que correu bem).
async function portoComDocumentos(aprovados: unknown[], erroNaEscrita?: string) {
  const escritas: { metodo: string; corpo: unknown }[] = [];
  const antes = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = new URL(String(url instanceof Request ? url.url : url));
    const metodo = (init?.method ?? (url instanceof Request ? url.method : "GET")).toUpperCase();
    if (u.pathname.endsWith("/rest/v1/qualification_checklists")) {
      if (metodo === "GET") {
        assert.equal(u.searchParams.get("property_id"), "eq.p1");
        assert.equal(u.searchParams.get("document_status"), "eq.approved");
        return new Response(JSON.stringify(aprovados), { status: 200, headers: { "content-type": "application/json" } });
      }
      escritas.push({ metodo, corpo: JSON.parse(String(init?.body ?? "null")) });
      if (erroNaEscrita) return new Response(JSON.stringify({ message: erroNaEscrita, code: "42501" }), { status: 403, headers: { "content-type": "application/json" } });
      return new Response(null, { status: 201 });
    }
    return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  const real = await portoSupabase({ url: "http://semente.invalid", chaveServico: "servico", chaveAnon: "anon", senha: "x" });
  return { real, escritas, repor: () => (globalThis.fetch = antes) };
}

test("2387 (Pista 3) — porto real: com um aprovado não escreve e devolve false", async () => {
  const p = await portoComDocumentos([{ id: "q1" }]);
  try {
    assert.equal(await p.real.garantirDocumentoAprovado("p1", "dono1"), false);
    assert.deepEqual(p.escritas, []);
  } finally {
    p.repor();
  }
});

test("2387 (Pista 3) — porto real: sem aprovado escreve UMA linha aprovada do dono e devolve true", async () => {
  const p = await portoComDocumentos([]);
  try {
    assert.equal(await p.real.garantirDocumentoAprovado("p1", "dono1"), true);
    assert.equal(p.escritas.length, 1);
    assert.equal(p.escritas[0].metodo, "POST");
    const linha = p.escritas[0].corpo as Record<string, unknown>;
    assert.equal(linha.property_id, "p1");
    assert.equal(linha.owner_id, "dono1");
    assert.equal(linha.document_status, "approved");
  } finally {
    p.repor();
  }
});

test("2387 (Pista 3) — porto real: a escrita recusada pelo banco para a semente (nunca engolida)", async () => {
  const p = await portoComDocumentos([], "permissão negada");
  try {
    await assert.rejects(() => p.real.garantirDocumentoAprovado("p1", "dono1"), /aprovar documento do imóvel: permissão negada/);
  } finally {
    p.repor();
  }
});

test("2387 (Pista 3) — o log de documento aprovado sai só para o imóvel que ganhou o documento", async () => {
  const b = bancoFalso();
  const primeira: string[] = [];
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES, log: (s) => primeira.push(s) });
  assert.equal(primeira.filter((s) => s.startsWith("✓ documento aprovado:")).length, IMOVEIS_DA_SEMENTE.length);
  const segunda: string[] = [];
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES, log: (s) => segunda.push(s) });
  assert.deepEqual(segunda.filter((s) => s.startsWith("✓ documento aprovado:")), [], "na segunda corrida nada foi escrito: nada se anuncia");
});

/*
  §79 do coordenador (18/12/2026): a conta de um só papel. Sem ela, o seletor de modo escondido não se prova (regra 4 do
  modo: o seletor só aparece com dois papéis ou mais, mostraSeletorDeModo). A semente cria uma conta só de morador,
  marcada como de teste, antes da prova de fecho:
    U1 o endereço exacto, no domínio de testes, numa família própria ("papel-unico"), uma só vez no elenco;
    U2 as marcas exactas: morador, com a marca de teste, sem marca de equipe nem de QA/leitor, sem alertas;
    U3 um só papel: nenhum imóvel da semente é dela nem tem contrato com ela, e com esse papel o seletor fica escondido;
    U4 a semente cria-a quando falta, e na segunda corrida só actualiza (nada duplicado);
    U5 a conferência do fim apanha a conta em falta ou com uma marca errada.
*/
test("U1 — §79: a conta só de morador no elenco, endereço exacto, família própria, uma só vez", () => {
  assert.equal(CONTA_SO_MORADOR, "so.morador@teste.vivanomads.test");
  const c = ELENCO.filter((x) => x.email === CONTA_SO_MORADOR);
  assert.equal(c.length, 1);
  assert.equal(c[0].familia, "papel-unico");
  assert.equal(ELENCO.filter((x) => x.familia === "papel-unico").length, 1, "a família tem só esta conta");
  assert.deepEqual(contasForaDoDominio([CONTA_SO_MORADOR], []), [], "no domínio de testes, sem precisar de exceção");
  assert.ok(!EXCECOES.some((x) => x.email === CONTA_SO_MORADOR));
});

test("U2 — §79: as marcas exactas (morador, teste, sem equipe nem QA/leitor, sem alertas)", () => {
  const c = ELENCO.find((x) => x.email === CONTA_SO_MORADOR)!;
  assert.deepEqual(c.marcas, { role: "tenant", is_teste: true, qa_admin: false, qa_leitor: false, recebe_alertas_operacionais: false });
  assert.equal((c as { totp?: boolean }).totp, undefined, "sem TOTP");
});

test("U3 — §79: um só papel — nenhum imóvel nem contrato da semente, e o seletor de modo fica escondido", async () => {
  for (const im of IMOVEIS_DA_SEMENTE) {
    assert.notEqual(im.dono, CONTA_SO_MORADOR, `${im.titulo}: dono`);
    assert.notEqual(im.contratoCom, CONTA_SO_MORADOR, `${im.titulo}: contrato`);
  }
  const { mostraSeletorDeModo, papeisDaConta } = await import("../../src/lib/papel/modo-da-entrada.ts");
  const conta = { morador: true, proprietario: false, avaliador: false };
  assert.equal(papeisDaConta(conta), 1);
  assert.equal(mostraSeletorDeModo(conta), false, "um só papel: o seletor de modo não aparece");
});

test("U4 — §79: a semente cria a conta só de morador quando falta e, na segunda corrida, só a actualiza", async () => {
  const b = bancoFalso();
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  assert.equal(b.contas.filter((c) => c.email === CONTA_SO_MORADOR).length, 1, "criada na primeira corrida");
  await semear({ porto: b.porto, senha: SENHA, excecoes: EXCECOES });
  assert.equal(b.contas.filter((c) => c.email === CONTA_SO_MORADOR).length, 1, "nada duplicado na segunda");
});

test("U5 — §79: a conferência do fim apanha a conta só de morador em falta ou com uma marca errada", () => {
  const todos = ELENCO.map((c) => ({ email: c.email, ...c.marcas }));
  const sem = todos.filter((p) => p.email !== CONTA_SO_MORADOR);
  assert.ok(conferirElenco({ perfis: sem, qaEntradas: {}, totp: { "equipe.decide@teste.vivanomads.test": true } }).some((m) => m.includes(CONTA_SO_MORADOR) && m.includes("papel-unico")));
  const errada = todos.map((p) => (p.email === CONTA_SO_MORADOR ? { ...p, role: "owner" } : p));
  assert.ok(conferirElenco({ perfis: errada, qaEntradas: {}, totp: { "equipe.decide@teste.vivanomads.test": true } }).some((m) => m.includes(CONTA_SO_MORADOR) && /role/.test(m)));
});
