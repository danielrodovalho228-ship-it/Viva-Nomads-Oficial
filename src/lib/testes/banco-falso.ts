/*
  Um banco falso FIEL para as travas que correm ações e rotinas reais (E1248): guarda as linhas em memória, aplica os
  filtros do supabase-js (eq, neq, in, is, not, gte, lte, lt), devolve só as colunas que o select pede (as relações vêm
  como objetos já guardados na linha; "!inner" ignora-se), aplica as escritas (insert, update, delete, upsert) e tem um
  armazenamento de arquivos (upload, download). Uma falha pode ser forçada por tabela e operação. O maybeSingle com mais
  de uma linha dá erro, como o cliente real (ORDEM-DUET 1403). Só para testes.
*/
type Linha = Record<string, unknown>;

function partes(s: string): string[] {
  const out: string[] = [];
  let nivel = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(") nivel++;
    if (ch === ")") nivel--;
    if (ch === "," && nivel === 0) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
const nomeDaColuna = (c: string) => c.split("(")[0].replace("!inner", "").trim();

export function criarBanco(inicial: Record<string, Linha[]> = {}) {
  const banco: Record<string, Linha[]> = { ...inicial };
  const arquivos = new Map<string, Uint8Array>();
  const falhas = new Set<string>();
  /** As corridas (ORDEM-DUET 1361): uma mudança feita por "outra pessoa" logo antes de a operação correr, uma vez. */
  const ganchos: { tabela: string; op: string; fn: (b: Record<string, Linha[]>) => void }[] = [];
  const antesDe = (tabela: string, op: "update" | "insert" | "upsert" | "select" | "delete", fn: (b: Record<string, Linha[]>) => void) => void ganchos.push({ tabela, op, fn });
  let seq = 0;
  /** O relógio do banco (o default now() das colunas de hora), atrasado em relação ao da aplicação, em ms. */
  const relogio = { atrasoMs: 0 };
  const tabela = (nome: string) => {
    const filtros: ((l: Linha) => boolean)[] = [];
    let cols: string[] | null = null;
    let op: { t: "select" } | { t: "update"; v: Linha } | { t: "delete" } | { t: "insert"; v: Linha[] } | { t: "upsert"; v: Linha[]; conflito: string[]; ignorar: boolean } = { t: "select" };
    let limite: number | null = null;
    const linhas = () => (banco[nome] ??= []);
    const projetar = (l: Linha) => {
      if (!cols || cols.includes("*")) return { ...l };
      const o: Linha = {};
      for (const c of cols) o[nomeDaColuna(c)] = l[nomeDaColuna(c)];
      return o;
    };
    const executar = (): { data: unknown; error: { code: string; message: string } | null } => {
      if (falhas.has(`${nome}:${op.t}`)) return { data: null, error: { code: "XX000", message: `falha forçada em ${nome}:${op.t}` } };
      const g = ganchos.findIndex((x) => x.tabela === nome && x.op === op.t);
      if (g >= 0) ganchos.splice(g, 1)[0].fn(banco);
      if (op.t === "insert" || op.t === "upsert") {
        const agoraDoBanco = () => Date.now() - relogio.atrasoMs;
        const nova = (l: Linha) => ({ id: globalThis.crypto.randomUUID(), created_at: new Date(agoraDoBanco() + ++seq).toISOString(), criado_em: new Date(agoraDoBanco() + seq).toISOString(), lido_em: null, resolvido_em: null, ...l });
        if (op.t === "insert") {
          const novas = op.v.map(nova);
          linhas().push(...novas);
          return { data: novas.map(projetar), error: null };
        }
        // "Gravar ou atualizar", como o PostgREST: a linha que já existe (pelas colunas do conflito) atualiza-se — ou fica
        // como está, com ignoreDuplicates (e não volta na resposta); só a que falta é gravada.
        const { conflito, ignorar } = op;
        const tocadas: Linha[] = [];
        for (const l of op.v) {
          const existente = linhas().find((x) => conflito.every((c) => x[c] === l[c]));
          if (existente) {
            if (!ignorar) tocadas.push(Object.assign(existente, l));
          } else {
            const n = nova(l);
            linhas().push(n);
            tocadas.push(n);
          }
        }
        return { data: tocadas.map(projetar), error: null };
      }
      const alvo = linhas().filter((l) => filtros.every((f) => f(l)));
      if (op.t === "update") {
        for (const l of alvo) Object.assign(l, op.v);
        return { data: alvo.map(projetar), error: null };
      }
      if (op.t === "delete") {
        banco[nome] = linhas().filter((l) => !alvo.includes(l));
        return { data: null, error: null };
      }
      const r = alvo.map(projetar);
      return { data: limite == null ? r : r.slice(0, limite), error: null };
    };
    const q: Record<string, unknown> = {
      select(s?: string) {
        if (s) cols = partes(s);
        return q;
      },
      eq: (c: string, v: unknown) => (filtros.push((l) => l[c] === v), q),
      neq: (c: string, v: unknown) => (filtros.push((l) => l[c] !== v), q),
      in: (c: string, vs: unknown[]) => (filtros.push((l) => vs.includes(l[c])), q),
      is: (c: string, v: unknown) => (filtros.push((l) => (l[c] ?? null) === v), q),
      not: (c: string, o: string, v: unknown) => (filtros.push((l) => (o === "is" ? (l[c] ?? null) !== v : true)), q),
      gte: (c: string, v: string | number) => (filtros.push((l) => l[c] != null && (l[c] as string | number) >= v), q),
      lte: (c: string, v: string | number) => (filtros.push((l) => l[c] != null && (l[c] as string | number) <= v), q),
      lt: (c: string, v: string | number) => (filtros.push((l) => l[c] != null && (l[c] as string | number) < v), q),
      order: () => q,
      limit: (n: number) => ((limite = n), q),
      update: (v: Linha) => ((op = { t: "update", v }), q),
      delete: () => ((op = { t: "delete" }), q),
      insert: (v: Linha | Linha[]) => ((op = { t: "insert", v: Array.isArray(v) ? v : [v] }), q),
      upsert: (v: Linha | Linha[], o?: { onConflict?: string; ignoreDuplicates?: boolean }) => (
        (op = { t: "upsert", v: Array.isArray(v) ? v : [v], conflito: (o?.onConflict ?? "id").split(",").map((c) => c.trim()), ignorar: o?.ignoreDuplicates === true }), q
      ),
      // Fiel ao supabase-js (ORDEM-DUET 1403): mais de uma linha é erro (PGRST116), não a primeira delas.
      maybeSingle: async () => {
        const r = executar();
        if (r.error) return r;
        if (Array.isArray(r.data) && r.data.length > 1) return { data: null, error: { code: "PGRST116", message: `JSON object requested, multiple (${r.data.length}) rows returned` } };
        return { data: Array.isArray(r.data) ? ((r.data as Linha[])[0] ?? null) : r.data, error: null };
      },
      single: async () => {
        const r = executar();
        return r.error ? r : { data: Array.isArray(r.data) ? ((r.data as Linha[])[0] ?? null) : r.data, error: null };
      },
      then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(executar()).then(ok, ko),
    };
    return q;
  };
  const storage = {
    from: (bucket: string) => ({
      upload: async (path: string, bytes: Uint8Array) => {
        if (falhas.has(`storage:${bucket}`)) return { data: null, error: { message: "falha forçada" } };
        arquivos.set(`${bucket}/${path}`, bytes);
        return { data: { path }, error: null };
      },
      remove: async (paths: string[]) => {
        for (const path of paths) arquivos.delete(`${bucket}/${path}`);
        return { data: paths.map((name) => ({ name })), error: null };
      },
      download: async (path: string) => {
        const b = arquivos.get(`${bucket}/${path}`);
        return b ? { data: new Blob([b as BlobPart]), error: null } : { data: null, error: { message: "não existe" } };
      },
    }),
  };
  const auth = { admin: { getUserById: async (id: string) => ({ data: { user: { id, email: `${id.slice(0, 8)}@teste.invalid` } }, error: null }) } };
  /*
    As funções do banco com gémeo fiel aqui (o resto responde vazio, como antes). gravar_parecer_caucao (0372, lote 29,
    ponto 1): numa transação só, a hora condicional do parecer e os itens — tudo ou nada; "já dado" quando a hora existe.
    As falhas forçadas: "rpc:<nome>" (a chamada cai) e "caucao_desconto_itens:insert" (a inserção falha e a hora desfaz-se).
    O gancho de "caucao_prazos"/"update" corre antes, como a corrida de outra pessoa.
  */
  const funcoes: Record<string, (a: Record<string, unknown>) => { data: unknown; error: { code: string; message: string } | null }> = {
    gravar_parecer_caucao: (a) => {
      const g = ganchos.findIndex((x) => x.tabela === "caucao_prazos" && x.op === "update");
      if (g >= 0) ganchos.splice(g, 1)[0].fn(banco);
      const itens = (a.p_itens ?? []) as Linha[];
      if (a.p_sem_desconto === itens.length > 0 || (!a.p_sem_desconto && !itens.length)) return { data: null, error: { code: "22023", message: "gravar_parecer_caucao: parecer incoerente" } };
      const l = (banco.caucao_prazos ?? []).find((x) => x.contrato_id === a.p_contrato && x.parecer_em == null && x.devolvida_em == null);
      if (!l) return { data: { ok: false, motivo: "ja_dado" }, error: null };
      if (falhas.has("caucao_desconto_itens:insert")) return { data: null, error: { code: "23514", message: "falha forçada em caucao_desconto_itens:insert" } };
      const agora = String(a.p_agora);
      Object.assign(l, { parecer_em: agora, atualizado_em: agora }, a.p_sem_desconto ? { liberacao_integral_em: agora, liberacao_motivo: "parecer_sem_desconto" } : {});
      (banco.caucao_desconto_itens ??= []).push(...itens.map((i) => ({ id: globalThis.crypto.randomUUID(), criado_em: new Date(Date.now() + ++seq).toISOString(), contrato_id: a.p_contrato, status: "proposto", ...i })));
      return { data: { ok: true, itens: itens.length }, error: null };
    },
    // responder_descontos_caucao (0373, E1261 PR 2): o envio das respostas, de uma vez, ou nada — o gémeo da função que a
    // t1815 prova no Postgres. Os retirados entretanto descartam-se; todos retirados, ou outra diferença, nada se grava.
    responder_descontos_caucao: (a) => {
      const lista = (a.p_respostas ?? []) as { id: string; resposta: string; motivo?: string | null }[];
      for (const r of lista) {
        const m = String(r.motivo ?? "").trim().length;
        if (!["aceito", "contestado"].includes(r.resposta) || (r.resposta === "contestado" && (m < 5 || m > 500))) return { data: null, error: { code: "22023", message: "responder_descontos_caucao: resposta incoerente" } };
      }
      const ids = lista.map((r) => r.id);
      if (new Set(ids).size !== ids.length) return { data: { ok: false, motivo: "lista_mudada" }, error: null };
      const g = ganchos.findIndex((x) => x.tabela === "caucao_desconto_itens" && x.op === "update");
      if (g >= 0) ganchos.splice(g, 1)[0].fn(banco);
      const l = (banco.caucao_prazos ?? []).find((x) => x.contrato_id === a.p_contrato);
      if (!l || l.parecer_em == null || l.devolvida_em != null) return { data: { ok: false, motivo: "sem_parecer" }, error: null };
      if (l.respostas_em != null) return { data: { ok: false, motivo: "ja_respondido" }, error: null };
      const agora = Date.parse(String(a.p_agora));
      if (l.aviso_parecer_em != null && agora >= Date.parse(String(l.aviso_parecer_em)) + 120 * 3_600_000) return { data: { ok: false, motivo: "fora_do_prazo" }, error: null };
      const itens = (banco.caucao_desconto_itens ?? []).filter((i) => i.contrato_id === a.p_contrato);
      const descartados = itens.filter((i) => i.status === "retirado" && ids.includes(String(i.id))).map((i) => String(i.id));
      const ativos = itens.filter((i) => i.status !== "retirado");
      if (ativos.some((i) => !ids.includes(String(i.id)) || i.status !== "proposto")) return { data: { ok: false, motivo: "lista_mudada" }, error: null };
      if (!ativos.length) return { data: { ok: false, motivo: "todos_retirados" }, error: null };
      if (ids.length !== ativos.length + descartados.length) return { data: { ok: false, motivo: "lista_mudada" }, error: null };
      if (falhas.has("caucao_desconto_itens:update")) return { data: null, error: { code: "XX000", message: "falha forçada em caucao_desconto_itens:update" } };
      let aceitos = 0;
      let contestados = 0;
      for (const r of lista) {
        if (descartados.includes(r.id)) continue;
        const i = ativos.find((x) => x.id === r.id)!;
        if (r.resposta === "aceito") {
          i.status = "aceito";
          aceitos++;
        } else {
          Object.assign(i, { status: "contestado", contestacao_texto: String(r.motivo).trim(), contestado_em: String(a.p_agora) });
          contestados++;
        }
      }
      Object.assign(l, { respostas_em: String(a.p_agora), atualizado_em: String(a.p_agora) });
      return { data: { ok: true, aceitos, contestados, descartados }, error: null };
    },
  };
  const rpc = async (nome?: string, args?: Record<string, unknown>) => {
    if (nome && falhas.has(`rpc:${nome}`)) return { data: null, error: { code: "XX000", message: `falha forçada em rpc:${nome}` } };
    return nome && funcoes[nome] ? funcoes[nome](args ?? {}) : { data: null, error: null };
  };
  return { banco, arquivos, falhas, antesDe, relogio, admin: { from: tabela, storage, auth, rpc } };
}
