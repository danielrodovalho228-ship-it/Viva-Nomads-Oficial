/*
  E1161 — o banco falso do harness, em memória. Responde às leituras e escritas que o notify() (perfil, sino) e os
  chamadores testados fazem: select/eq/neq/in/is/not/gte/lte/lt/or/order/limit/maybeSingle/single, insert/update/upsert/
  delete e o then. A coluna "chave" é única (como automacoes_envios): repetir dá o erro 23505.
  Conta as leituras de "profiles" (a regra lê o perfil UMA vez por chamada) e pode fazer a leitura do perfil falhar.
*/
export type Linha = Record<string, unknown>;
export type Tabelas = Record<string, Linha[]>;

export interface BancoFalso {
  tabelas: Tabelas;
  leiturasDePerfil: number;
  /** true: toda leitura de "profiles" devolve erro (a falha da leitura do perfil). */
  perfilFalha: boolean;
  from(tabela: string): unknown;
  rpc(): Promise<{ data: null; error: null }>;
  auth: { admin: { getUserById(id: string): Promise<{ data: { user: { email: string | null } | null } }> } };
}

let seq = 0;

export function novoBanco(tabelas: Tabelas = {}): BancoFalso {
  const banco: BancoFalso = {
    tabelas,
    leiturasDePerfil: 0,
    perfilFalha: false,
    from(tabela: string) {
      return consulta(banco, tabela);
    },
    async rpc() {
      return { data: null, error: null };
    },
    auth: {
      admin: {
        async getUserById(id: string) {
          const p = (banco.tabelas.profiles ?? []).find((l) => l.id === id);
          return { data: { user: p ? { email: (p.email as string | null) ?? null } : null } };
        },
      },
    },
  };
  return banco;
}

type Filtro = (l: Linha) => boolean;

function consulta(banco: BancoFalso, tabela: string) {
  const filtros: Filtro[] = [];
  let modo: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  let carga: Linha | Linha[] | null = null;
  let ordem: { col: string; asc: boolean } | null = null;
  let limite: number | null = null;
  let devolverLinhas = false;
  const linhas = () => (banco.tabelas[tabela] ??= []);

  const executar = (): { data: unknown; error: { code: string; message: string } | null } => {
    if (tabela === "profiles" && modo === "select") {
      banco.leiturasDePerfil++;
      if (banco.perfilFalha) return { data: null, error: { code: "XX000", message: "falha simulada" } };
    }
    const alvo = () => linhas().filter((l) => filtros.every((f) => f(l)));
    if (modo === "insert" || modo === "upsert") {
      const novas = (Array.isArray(carga) ? carga : [carga ?? {}]).map((l) => ({ id: `id-${++seq}`, ...l }));
      for (const n of novas) {
        if ("chave" in n && linhas().some((l) => l.chave === n.chave)) {
          if (modo === "upsert") continue;
          return { data: null, error: { code: "23505", message: "chave repetida" } };
        }
        linhas().push(n);
      }
      return { data: devolverLinhas ? novas : null, error: null };
    }
    if (modo === "update") {
      const mudadas = alvo();
      for (const l of mudadas) Object.assign(l, carga);
      return { data: devolverLinhas ? mudadas : null, error: null };
    }
    if (modo === "delete") {
      const fora = new Set(alvo());
      banco.tabelas[tabela] = linhas().filter((l) => !fora.has(l));
      return { data: null, error: null };
    }
    let r = alvo();
    if (ordem) {
      const { col, asc } = ordem;
      r = [...r].sort((a, b) => (String(a[col] ?? "") < String(b[col] ?? "") ? -1 : String(a[col] ?? "") > String(b[col] ?? "") ? 1 : 0) * (asc ? 1 : -1));
    }
    if (limite != null) r = r.slice(0, limite);
    return { data: r, error: null };
  };

  const b: Record<string, unknown> = {
    select() {
      if (modo !== "select") devolverLinhas = true;
      return b;
    },
    eq(k: string, v: unknown) {
      filtros.push((l) => l[k] === v);
      return b;
    },
    neq(k: string, v: unknown) {
      filtros.push((l) => l[k] !== v);
      return b;
    },
    in(k: string, vs: unknown[]) {
      filtros.push((l) => vs.includes(l[k]));
      return b;
    },
    is(k: string, v: unknown) {
      filtros.push((l) => (v === null ? l[k] == null : l[k] === v));
      return b;
    },
    not(k: string, op: string, v: unknown) {
      if (op === "is" && v === null) filtros.push((l) => l[k] != null);
      return b;
    },
    gte(k: string, v: unknown) {
      filtros.push((l) => String(l[k]) >= String(v));
      return b;
    },
    lte(k: string, v: unknown) {
      filtros.push((l) => String(l[k]) <= String(v));
      return b;
    },
    lt(k: string, v: unknown) {
      filtros.push((l) => String(l[k]) < String(v));
      return b;
    },
    or() {
      return b;
    },
    order(col: string, o?: { ascending?: boolean }) {
      ordem = { col, asc: o?.ascending !== false };
      return b;
    },
    limit(n: number) {
      limite = n;
      return b;
    },
    insert(l: Linha | Linha[]) {
      modo = "insert";
      carga = l;
      return b;
    },
    upsert(l: Linha | Linha[]) {
      modo = "upsert";
      carga = l;
      return b;
    },
    update(l: Linha) {
      modo = "update";
      carga = l;
      return b;
    },
    delete() {
      modo = "delete";
      return b;
    },
    async maybeSingle() {
      const r = executar();
      if (r.error) return r;
      const d = r.data as Linha[] | null;
      return { data: Array.isArray(d) ? (d[0] ?? null) : d, error: null };
    },
    async single() {
      return (b.maybeSingle as () => Promise<unknown>)();
    },
    then(ok: (v: unknown) => unknown, falha?: (e: unknown) => unknown) {
      return Promise.resolve(executar()).then(ok, falha);
    },
  };
  return b;
}
