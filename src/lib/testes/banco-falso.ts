/*
  Um banco falso FIEL para as travas que correm ações e rotinas reais (E1248): guarda as linhas em memória, aplica os
  filtros do supabase-js (eq, neq, in, is, not, gt, gte, lte, lt), devolve só as colunas que o select pede (as relações vêm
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
  const antesDe = (tabela: string, op: "update" | "insert" | "upsert" | "select" | "delete" | "rpc", fn: (b: Record<string, Linha[]>) => void) => void ganchos.push({ tabela, op, fn });
  let seq = 0;
  /** O relógio do banco (o default now() das colunas de hora), atrasado em relação ao da aplicação, em ms. */
  const relogio = { atrasoMs: 0 };
  const tabela = (nome: string) => {
    const filtros: ((l: Linha) => boolean)[] = [];
    let cols: string[] | null = null;
    let op: { t: "select" } | { t: "update"; v: Linha } | { t: "delete" } | { t: "insert"; v: Linha[] } | { t: "upsert"; v: Linha[]; conflito: string[]; ignorar: boolean } = { t: "select" };
    let limite: number | null = null;
    let inicio = 0;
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
        // O gémeo da guarda da retirada (0374, o gatilho caucao_desconto_itens_retirada_na_disputa): depois do acordo ou do
        // resultado, a retirada é recusada inteira; numa disputa, conta como movimento, e sem contestado a ficar a proposta
        // aberta fica sem efeito.
        if (nome === "caucao_desconto_itens" && op.v.status === "retirado") {
          for (const l of alvo.filter((x) => x.status !== "retirado")) {
            const pz = (banco.caucao_prazos ?? []).find((x) => x.contrato_id === l.contrato_id);
            if (pz?.disputa_fim_em != null) return { data: null, error: { code: "P0001", message: "caucao: depois do acordo ou do resultado, os descontos não mudam", hint: "disputa_encerrada" } as { code: string; message: string } };
          }
          for (const l of alvo.filter((x) => x.status !== "retirado")) {
            const pz = (banco.caucao_prazos ?? []).find((x) => x.contrato_id === l.contrato_id);
            const outros = linhas().filter((x) => x.contrato_id === l.contrato_id && x.id !== l.id && x.status === "contestado" && !alvo.includes(x));
            if (pz?.respostas_em != null && (l.status === "contestado" || outros.length)) {
              Object.assign(pz, { disputa_movimento_em: new Date().toISOString(), aviso_arquivamento_em: null });
              if (!outros.length) for (const pr of (banco.caucao_propostas_acordo ?? []).filter((x) => x.contrato_id === l.contrato_id && x.status === "aberta")) Object.assign(pr, { status: "sem_efeito", respondida_em: new Date().toISOString() });
              else {
                // Lote 35, ponto B: o piso novo, sem o item que sai; a proposta aberta abaixo dele fica sem efeito.
                const { piso } = limitesDe(String(l.contrato_id), String(l.id));
                for (const pr of (banco.caucao_propostas_acordo ?? []).filter((x) => x.contrato_id === l.contrato_id && x.status === "aberta" && Number(x.valor) < piso)) Object.assign(pr, { status: "sem_efeito", respondida_em: new Date().toISOString() });
              }
            }
          }
        }
        for (const l of alvo) Object.assign(l, op.v);
        return { data: alvo.map(projetar), error: null };
      }
      if (op.t === "delete") {
        banco[nome] = linhas().filter((l) => !alvo.includes(l));
        return { data: null, error: null };
      }
      const r = alvo.map(projetar);
      return { data: r.slice(inicio, limite == null ? undefined : inicio + limite), error: null };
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
      gt: (c: string, v: string | number) => (filtros.push((l) => l[c] != null && (l[c] as string | number) > v), q),
      gte: (c: string, v: string | number) => (filtros.push((l) => l[c] != null && (l[c] as string | number) >= v), q),
      lte: (c: string, v: string | number) => (filtros.push((l) => l[c] != null && (l[c] as string | number) <= v), q),
      lt: (c: string, v: string | number) => (filtros.push((l) => l[c] != null && (l[c] as string | number) < v), q),
      order: () => q,
      limit: (n: number) => ((limite = n), q),
      range: (a: number, b: number) => ((inicio = a), (limite = b - a + 1), q),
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
    /** Gémeo da registrar_devolucao_com_itens_e1248 (0423, §39(3)): as mesmas recusas, e o acerto e os itens juntos. */
    registrar_devolucao_com_itens_e1248: (a) => {
      const recusa = (message: string) => ({ data: null, error: { code: "23514", message } });
      const itens = Array.isArray(a.p_itens) ? (a.p_itens as { item_id: string; valor: number }[]) : [];
      if (!itens.length) return recusa("Desconto sem item da vistoria de saída.");
      const cent = (n: unknown) => Math.round(Number(n) * 100);
      const desconto = cent(a.p_caucao) - cent(a.p_valor);
      if (desconto <= 0) return recusa("Sem desconto, a devolução não leva itens.");
      const conf = (banco.conferencias ?? []).find((f) => f.contrato_id === a.p_contrato && f.tipo === "saida");
      if (!conf) return recusa("O contrato não tem vistoria de saída.");
      if (new Set(itens.map((i) => i.item_id)).size !== itens.length) return recusa("Um item da vistoria entra uma vez só.");
      if (itens.some((i) => !(Number(i.valor) > 0))) return recusa("O valor de cada item tem de ser maior que zero.");
      const validos = itens.filter((i) => (banco.conferencia_itens ?? []).some((c) => c.id === i.item_id && c.conferencia_id === conf.id && c.foto_path != null));
      if (validos.length !== itens.length) return recusa("Item fora da vistoria de saída deste contrato, ou sem foto.");
      if (itens.reduce((s, i) => s + cent(i.valor), 0) !== desconto) return recusa("A soma dos itens não é a caução menos o devolvido.");
      const id = globalThis.crypto.randomUUID();
      (banco.caucao_acertos ??= []).push({
        id,
        contrato_id: a.p_contrato,
        tipo: "desconto",
        caucao_total: a.p_caucao,
        valor_devolvido: a.p_valor,
        data_devolucao: a.p_data,
        meio: a.p_meio,
        status: "aguardando_confirmacao",
        registrado_por: a.p_registrado_por,
        created_at: new Date().toISOString(),
        confirmado_em: null,
        aviso_em: null,
        confirmacao_via: null,
        contestado_em: null,
        central_decisao: null,
        comprovante_path: null,
      });
      for (const i of itens) (banco.caucao_acerto_itens ??= []).push({ id: globalThis.crypto.randomUUID(), acerto_id: id, contrato_id: a.p_contrato, item_id: i.item_id, valor: cent(i.valor) / 100, criado_em: new Date().toISOString() });
      return { data: id, error: null };
    },
    /** Gémeo da resolver_atendimento (0411, Central fatia 2a): o registo antes da mudança; resolvido/encerrado fica como está. */
    resolver_atendimento: (a) => {
      const c = (banco.chamados ?? []).find((x) => x.id === a.p_chamado);
      if (!c) return { data: null, error: { code: "P0002", message: "chamado não encontrado" } };
      const de = String(c.status ?? "");
      if (de === "resolvido" || de === "encerrado") return { data: null, error: null };
      const agora = new Date().toISOString();
      const registo = (banco.registo_acoes_equipe ??= []);
      const assunto = String(c.assunto ?? "").trim() || "sem assunto";
      registo.push({ id: registo.length + 1, autor_id: a.p_autor, acao: "atendimento_resolvido", alvo_tipo: "atendimento", alvo_id: String(a.p_chamado), alvo_rotulo: `Chamado ${String(c.numero_publico ?? "")} · ${assunto}`.slice(0, 160), motivo: null, criado_em: agora });
      Object.assign(c, { status: "resolvido", resolvido_em: agora, atualizado_em: agora });
      (banco.chamado_eventos ??= []).push({ chamado_id: a.p_chamado, ator_tipo: "admin", ator_id: a.p_autor, acao: "status", de, para: "resolvido", detalhe: a.p_detalhe ?? null });
      return { data: registo.length, error: null };
    },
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
    // As três funções da disputa (0374, E1261 PR 3): os gémeos das que a t1817 prova no Postgres. Cada uma confere que a
    // disputa existe e não acabou, e grava tudo ou nada; todo movimento limpa o aviso dos 83 dias e fecha o arquivamento
    // aberto. O gancho de "caucao_prazos"/"rpc" corre antes, como a corrida de outra pessoa.
    propor_acordo_caucao: (a) => {
      const g = ganchos.findIndex((x) => x.tabela === "caucao_prazos" && x.op === "rpc");
      if (g >= 0) ganchos.splice(g, 1)[0].fn(banco);
      if (!["dono", "morador"].includes(String(a.p_papel)) || typeof a.p_valor !== "number" || a.p_valor < 0) return { data: null, error: { code: "22023", message: "propor_acordo_caucao: proposta incoerente" } };
      const d = disputaDe(String(a.p_contrato));
      if (d.motivo) return { data: { ok: false, motivo: d.motivo }, error: null };
      if (Math.round(Number(a.p_valor) * 100) / 100 !== Number(a.p_valor)) return { data: null, error: { code: "22023", message: "propor_acordo_caucao: o valor tem de ser em centavos" } };
      if (foraDosLimites(String(a.p_contrato), Number(a.p_valor))) return { data: { ok: false, motivo: "fora_dos_limites" }, error: null };
      const propostas = (banco.caucao_propostas_acordo ??= []);
      const aberta = propostas.find((x) => x.contrato_id === a.p_contrato && x.status === "aberta");
      const agora = String(a.p_agora);
      if (a.p_recusar == null) {
        if (aberta) return { data: { ok: false, motivo: "ja_ha_proposta" }, error: null };
      } else {
        if (!aberta || aberta.id !== a.p_recusar) return { data: { ok: false, motivo: "ja_respondida" }, error: null };
        if (aberta.papel === a.p_papel) return { data: { ok: false, motivo: "propria" }, error: null };
        Object.assign(aberta, { status: "recusada", respondida_em: agora, respondida_por: a.p_autor });
      }
      const nova = { id: globalThis.crypto.randomUUID(), contrato_id: a.p_contrato, papel: a.p_papel, autor_id: a.p_autor, valor: a.p_valor, status: "aberta", criada_em: agora, respondida_em: null, respondida_por: null };
      propostas.push(nova);
      const retomada = fecharArquivamento(String(a.p_contrato), agora, String(a.p_papel));
      Object.assign(d.prazo!, { disputa_movimento_em: agora, aviso_arquivamento_em: null, atualizado_em: agora });
      return { data: { ok: true, proposta: nova.id, recusada: a.p_recusar == null ? null : aberta!.id, retomada }, error: null };
    },
    aceitar_acordo_caucao: (a) => {
      const g = ganchos.findIndex((x) => x.tabela === "caucao_prazos" && x.op === "rpc");
      if (g >= 0) ganchos.splice(g, 1)[0].fn(banco);
      if (!["dono", "morador"].includes(String(a.p_papel)) || !a.p_proposta) return { data: null, error: { code: "22023", message: "aceitar_acordo_caucao: aceite incoerente" } };
      const l = (banco.caucao_prazos ?? []).find((x) => x.contrato_id === a.p_contrato);
      if (!l || l.respostas_em == null) return { data: { ok: false, motivo: "sem_disputa" }, error: null };
      if (l.disputa_fim_em != null || l.devolvida_em != null) return { data: { ok: false, motivo: "encerrada" }, error: null };
      const p = (banco.caucao_propostas_acordo ?? []).find((x) => x.id === a.p_proposta && x.contrato_id === a.p_contrato);
      if (!p) return { data: { ok: false, motivo: "sem_proposta" }, error: null };
      // A 0375 (lote 38, 5): a sem efeito responde sem_efeito; a aceita ou a recusada, ja_respondida.
      if (p.status === "sem_efeito") return { data: { ok: false, motivo: "sem_efeito" }, error: null };
      if (p.status !== "aberta") return { data: { ok: false, motivo: "ja_respondida" }, error: null };
      if (p.papel === a.p_papel) return { data: { ok: false, motivo: "propria" }, error: null };
      // A 0375 (lote 36, 3): fora dos limites, a proposta fica sem efeito, e a resposta leva o valor, o piso e a caução.
      if (foraDosLimites(String(a.p_contrato), Number(p.valor))) {
        const { caucao, piso } = limitesDe(String(a.p_contrato));
        Object.assign(p, { status: "sem_efeito", respondida_em: String(a.p_agora) });
        return { data: { ok: false, motivo: "fora_dos_limites", valor: Number(p.valor), piso, caucao }, error: null };
      }
      const agora = String(a.p_agora);
      Object.assign(p, { status: "aceita", respondida_em: agora, respondida_por: a.p_por });
      const retomada = fecharArquivamento(String(a.p_contrato), agora, String(a.p_papel));
      Object.assign(l, { disputa_fim_em: agora, disputa_saida: "acordo", disputa_valor: p.valor, disputa_registrado_por: a.p_por, disputa_registrado_papel: a.p_papel, disputa_proposta_id: p.id, disputa_movimento_em: agora, aviso_arquivamento_em: null, atualizado_em: agora });
      return { data: { ok: true, valor: p.valor, proposta: p.id, retomada }, error: null };
    },
    registrar_resultado_caucao: (a) => {
      const g = ganchos.findIndex((x) => x.tabela === "caucao_prazos" && x.op === "rpc");
      if (g >= 0) ganchos.splice(g, 1)[0].fn(banco);
      if (!["vistoriador", "juizado"].includes(String(a.p_saida)) || !["dono", "morador"].includes(String(a.p_papel)) || typeof a.p_valor !== "number" || a.p_valor < 0) return { data: null, error: { code: "22023", message: "registrar_resultado_caucao: resultado incoerente" } };
      if (!String(a.p_documento ?? "").trim()) return { data: { ok: false, motivo: "sem_documento" }, error: null };
      const d = disputaDe(String(a.p_contrato));
      if (d.motivo) return { data: { ok: false, motivo: d.motivo }, error: null };
      if (Math.round(Number(a.p_valor) * 100) / 100 !== Number(a.p_valor)) return { data: null, error: { code: "22023", message: "registrar_resultado_caucao: o valor tem de ser em centavos" } };
      if (foraDosLimites(String(a.p_contrato), Number(a.p_valor))) return { data: { ok: false, motivo: "fora_dos_limites" }, error: null };
      const agora = String(a.p_agora);
      const aberta = (banco.caucao_propostas_acordo ?? []).find((x) => x.contrato_id === a.p_contrato && x.status === "aberta");
      if (aberta) Object.assign(aberta, { status: "sem_efeito", respondida_em: agora });
      const retomada = fecharArquivamento(String(a.p_contrato), agora, String(a.p_papel));
      Object.assign(d.prazo!, { disputa_fim_em: agora, disputa_saida: a.p_saida, disputa_valor: a.p_valor, disputa_documento_path: String(a.p_documento).trim(), disputa_registrado_por: a.p_por, disputa_registrado_papel: a.p_papel, disputa_movimento_em: agora, aviso_arquivamento_em: null, atualizado_em: agora });
      return { data: { ok: true, sem_efeito: aberta?.id ?? null, retomada }, error: null };
    },
    // O registo único de documentos (0201/0216 + o DOS da 0374): o contador por tipo e ano, e a linha do registo; numa
    // versão nova, o número da anterior com a versão seguinte (o molde de registrarDocumento).
    proximo_numero_documento: (a) => {
      const prefixo = ({ termo_devolucao_caucao: "DEV", recibo_aluguel: "REC", comprovante_caucao: "CAU" } as Record<string, string>)[String(a.p_tipo)] ?? String(a.p_tipo);
      const ano = new Date().getUTCFullYear();
      const cont = (banco.documentos_fiscais_contador ??= []);
      let c = cont.find((x) => x.tipo === a.p_tipo && x.ano === ano);
      if (!c) cont.push((c = { ano, tipo: a.p_tipo, ultimo: 0 }));
      c.ultimo = Number(c.ultimo) + 1;
      return { data: `${prefixo}-${ano}-${String(c.ultimo).padStart(6, "0")}`, error: null };
    },
    registrar_documento: (a) => {
      const reg = (banco.documentos_registro ??= []);
      if (reg.some((x) => x.numero === a.p_numero && x.versao === a.p_versao)) return { data: null, error: { code: "23505", message: "número e versão já registrados" } };
      const linha = { id: globalThis.crypto.randomUUID(), prefixo: a.p_prefixo, tipo: a.p_tipo, numero: a.p_numero, versao: a.p_versao, ref_tabela: a.p_ref_tabela, ref_id: a.p_ref_id, hash_sha256: a.p_hash, codigo_verificacao: a.p_codigo, partes: a.p_partes, status: "valido", registro_seq: reg.length + 1 };
      reg.push(linha);
      return { data: [{ id: linha.id, numero: linha.numero, versao: linha.versao, registro_seq: linha.registro_seq }], error: null };
    },
    // E1260 (0380): o gémeo de encerrar_contrato — numa transação só; o pedido conclui antes de o contrato mudar; o
    // gatilho da 0380 (o contrato que sai de ativo leva o pedido aberto a sem efeito) corre aqui também.
    encerrar_contrato: (a) => {
      const pedidos = (banco.contrato_encerramento_pedidos ??= []);
      const eventos = (banco.contrato_eventos ??= []);
      const agora = new Date().toISOString();
      const p = a.p_pedido ? pedidos.find((x) => x.id === a.p_pedido) : null;
      if (a.p_pedido && (!p || p.contrato_id !== a.p_contrato)) return { data: "nao_encontrado", error: null };
      if (p && p.status !== "aberto" && p.status !== "em_conducao") return { data: "ja_resolvido", error: null };
      const c = (banco.contratos ?? []).find((x) => x.id === a.p_contrato);
      if (!c) return { data: "nao_encontrado", error: null };
      if (c.status !== "ativo") {
        if (p) {
          Object.assign(p, { status: "sem_efeito", resolvido_motivo: `o contrato já não estava ativo: ${c.status}`, resolvido_em: agora, atualizado_em: agora });
          eventos.push({ id: globalThis.crypto.randomUUID(), contrato_id: c.id, tipo: "encerramento_sem_efeito", autor_id: null, dados: { pedido: p.id, estado: c.status }, criado_em: agora });
        }
        return { data: "sem_efeito", error: null };
      }
      // E1289 (0381): sem as duas assinaturas, nada muda.
      if (c.assinado_proprietario_em == null || c.assinado_inquilino_em == null) return { data: "nao_assinado", error: null };
      if (p) Object.assign(p, { status: "concluido", resolvido_em: agora, atualizado_em: agora });
      Object.assign(c, { status: "encerrado_em_acerto", encerrado_em: agora });
      gatilhoSemEfeito(c);
      return { data: "encerrado", error: null };
    },
    // E1289 (0381): o gémeo de cancelar_contrato_pela_equipe — o contrato primeiro, depois o pedido; a regra do dinheiro
    // da 0377; D-A (o pedido conclui com o motivo antes de o contrato mudar); o gatilho da 0380 fecha os outros abertos.
    cancelar_contrato_pela_equipe: (a) => {
      const pedidos = (banco.contrato_encerramento_pedidos ??= []);
      const c = (banco.contratos ?? []).find((x) => x.id === a.p_contrato);
      if (!c) return { data: "nao_encontrado", error: null };
      const p = a.p_pedido ? pedidos.find((x) => x.id === a.p_pedido) : null;
      if (a.p_pedido && (!p || p.contrato_id !== a.p_contrato)) return { data: "nao_encontrado", error: null };
      if (p && p.status !== "aberto" && p.status !== "em_conducao") return { data: "ja_resolvido", error: null };
      if (c.status !== "ativo") return { data: "nao_ativo", error: null };
      if (c.assinado_proprietario_em != null && c.assinado_inquilino_em != null) return { data: "assinado", error: null };
      const comDinheiro =
        (banco.pagamentos_bloco ?? []).some((x) => x.contrato_id === c.id && x.anulado_em == null) ||
        (banco.caucao_acertos ?? []).some((x) => x.contrato_id === c.id) ||
        (banco.cobrancas_fechamento ?? []).some((x) => x.tipo === "comissao" && x.status === "pago" && x.lead_id != null && x.lead_id === c.lead_id && (x.proposta_id ?? null) === (c.proposta_id ?? null));
      if (comDinheiro) return { data: "com_dinheiro", error: null };
      const agora = new Date().toISOString();
      const motivo = "cancelado pela equipe antes das assinaturas";
      if (p) Object.assign(p, { status: "concluido", resolvido_motivo: motivo, resolvido_em: agora, atualizado_em: agora });
      Object.assign(c, { status: "cancelado", cancelado_por: "admin" });
      gatilhoSemEfeito(c);
      (banco.contrato_eventos ??= []).push({ id: globalThis.crypto.randomUUID(), contrato_id: c.id, tipo: "contrato_cancelado", autor_id: a.p_autor ?? null, dados: { motivo, pedido: a.p_pedido ?? null }, criado_em: agora });
      return { data: "cancelado", error: null };
    },
    // E1289 (0382, acréscimo T): o gémeo de cancelar_taxa_de_cancelado — uma escrita só, com o filtro do estado
    // (pendente ou vencido) na própria escrita; a paga nunca é tocada; só o cancelado sem as duas assinaturas; o evento.
    cancelar_taxa_de_cancelado: (a) => {
      if (!["equipe", "rotina", "central"].includes(String(a.p_origem))) return { data: null, error: { code: "22023", message: "cancelar_taxa_de_cancelado: origem inválida" } };
      const c = (banco.contratos ?? []).find((x) => x.id === a.p_contrato);
      if (!c) return { data: "nao_encontrado", error: null };
      if (c.status !== "cancelado") return { data: "nao_cancelado", error: null };
      if (c.assinado_proprietario_em != null && c.assinado_inquilino_em != null) return { data: "assinado", error: null };
      const daTaxa = (x: Linha) => x.tipo === "comissao" && x.lead_id != null && x.lead_id === c.lead_id && (x.proposta_id ?? null) === (c.proposta_id ?? null);
      const taxas = (banco.cobrancas_fechamento ?? []).filter(daTaxa);
      const aberta = taxas.find((x) => x.status === "pendente" || x.status === "vencido");
      if (aberta) {
        const agora = new Date().toISOString();
        const de = aberta.status;
        Object.assign(aberta, { status: "cancelado", cancelada_em: agora, cancelada_de: de });
        (banco.contrato_eventos ??= []).push({ id: globalThis.crypto.randomUUID(), contrato_id: c.id, tipo: "taxa_cancelada", autor_id: a.p_autor ?? null, dados: { cobranca: aberta.id, de, origem: a.p_origem }, criado_em: agora });
        return { data: "cancelada", error: null };
      }
      if (taxas.some((x) => x.status === "pago")) return { data: "paga", error: null };
      if (taxas.some((x) => x.status === "cancelado")) return { data: "ja_cancelada", error: null };
      return { data: "sem_taxa", error: null };
    },
    arquivar_pedidos_encerramento_parados: (a) => {
      const limite = Date.parse(String(a.p_agora)) - 90 * 86_400_000;
      let n = 0;
      for (const p of banco.contrato_encerramento_pedidos ?? []) {
        if ((p.status === "aberto" || p.status === "em_conducao") && Date.parse(String(p.atualizado_em)) <= limite) {
          Object.assign(p, { status: "arquivado", resolvido_motivo: "90 dias sem andamento na Central", resolvido_em: String(a.p_agora) });
          (banco.contrato_eventos ??= []).push({ id: globalThis.crypto.randomUUID(), contrato_id: p.contrato_id, tipo: "encerramento_arquivado", autor_id: null, dados: { pedido: p.id, texto: "Pedido de encerramento arquivado: 90 dias sem andamento na Central." }, criado_em: String(a.p_agora) });
          n += 1;
        }
      }
      return { data: n, error: null };
    },
    arquivar_disputa_caucao: (a) => {
      const d = disputaDe(String(a.p_contrato));
      if (d.motivo) return { data: { ok: false, motivo: d.motivo }, error: null };
      const arq = (banco.caucao_disputa_arquivamentos ??= []);
      if (arq.some((x) => x.contrato_id === a.p_contrato && x.retomada_em == null)) return { data: { ok: false, motivo: "ja_arquivada" }, error: null };
      const brasilia = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));
      const base = String(d.prazo!.disputa_movimento_em ?? d.prazo!.respostas_em);
      const dias = Math.round((Date.parse(brasilia(String(a.p_agora)) + "T00:00:00Z") - Date.parse(brasilia(base) + "T00:00:00Z")) / 86_400_000);
      if (dias < 90) return { data: { ok: false, motivo: "cedo" }, error: null };
      arq.push({ id: globalThis.crypto.randomUUID(), contrato_id: a.p_contrato, arquivada_em: String(a.p_agora), avisado_em: null, retomada_em: null, retomada_papel: null });
      return { data: { ok: true }, error: null };
    },
  };
  /** O gatilho da 0380 (trg_pedido_encerramento_sem_efeito): o contrato que saiu de ativo leva os pedidos abertos a sem efeito. */
  function gatilhoSemEfeito(c: Linha): void {
    const agora = new Date().toISOString();
    for (const o of (banco.contrato_encerramento_pedidos ?? []).filter((x) => x.contrato_id === c.id && (x.status === "aberto" || x.status === "em_conducao"))) {
      Object.assign(o, { status: "sem_efeito", resolvido_motivo: "o contrato foi encerrado por outro caminho", resolvido_em: agora, atualizado_em: agora });
      (banco.contrato_eventos ??= []).push({ id: globalThis.crypto.randomUUID(), contrato_id: c.id, tipo: "encerramento_sem_efeito", autor_id: null, dados: { pedido: o.id, estado: c.status }, criado_em: agora });
    }
  }
  /** A disputa do contrato, como as funções da 0374 a conferem: o motivo da recusa, ou a linha dos prazos. */
  /** O gémeo de limites_da_disputa_caucao (0374, lote 35): a caução confirmada e não anulada; o piso sem os retirados (e sem `sem`). */
  function limitesDe(contrato: string, sem?: string): { caucao: number; piso: number } {
    const cent = (v: number) => Math.round(v * 100);
    const caucao = (banco.pagamentos_bloco ?? []).filter((x) => x.contrato_id === contrato && x.tipo === "caucao" && x.confirmado_pelo_inquilino === true && x.anulado_em == null).reduce((s, x) => s + cent(Number(x.valor)), 0);
    const descontos = (banco.caucao_desconto_itens ?? []).filter((x) => x.contrato_id === contrato && x.status !== "retirado" && x.id !== sem).reduce((s, x) => s + cent(Number(x.valor)), 0);
    return { caucao: caucao / 100, piso: Math.max(0, caucao - descontos) / 100 };
  }
  function foraDosLimites(contrato: string, valor: number): boolean {
    const { caucao, piso } = limitesDe(contrato);
    return Math.round(valor * 100) < Math.round(piso * 100) || Math.round(valor * 100) > Math.round(caucao * 100);
  }
  function disputaDe(contrato: string): { motivo: string | null; prazo: Linha | null } {
    const l = (banco.caucao_prazos ?? []).find((x) => x.contrato_id === contrato) ?? null;
    if (!l || l.respostas_em == null) return { motivo: "sem_disputa", prazo: l };
    if (l.disputa_fim_em != null || l.devolvida_em != null) return { motivo: "encerrada", prazo: l };
    const itens = (banco.caucao_desconto_itens ?? []).filter((i) => i.contrato_id === contrato);
    if (!itens.some((i) => i.status === "contestado")) return { motivo: itens.some((i) => i.status === "retirado" && i.status_antes_retirada === "contestado") ? "encerrada" : "sem_disputa", prazo: l };
    return { motivo: null, prazo: l };
  }
  function fecharArquivamento(contrato: string, agora: string, papel: string): boolean {
    const aberto = (banco.caucao_disputa_arquivamentos ?? []).find((x) => x.contrato_id === contrato && x.retomada_em == null);
    if (aberto) Object.assign(aberto, { retomada_em: agora, retomada_papel: papel });
    return !!aberto;
  }
  const rpc = async (nome?: string, args?: Record<string, unknown>) => {
    if (nome && falhas.has(`rpc:${nome}`)) return { data: null, error: { code: "XX000", message: `falha forçada em rpc:${nome}` } };
    return nome && funcoes[nome] ? funcoes[nome](args ?? {}) : { data: null, error: null };
  };
  return { banco, arquivos, falhas, antesDe, relogio, admin: { from: tabela, storage, auth, rpc } };
}
