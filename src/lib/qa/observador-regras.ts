/*
  QA-LOGIN-B v2 — regra pura do admin observador da QA (o servidor está em ./observador.ts).
  Roda: node --test src/lib/qa/observador-regras.test.ts
*/

/**
 * E591: /admin/socios para a observadora — a Caixa dos Sócios (correspondência privada) segue fechada; o aviso diz o
 * motivo e onde conferir as premissas do E559 (fonte única em premissas-financeiras.ts, mostradas no /simulacao).
 */
export const TEXTO_CAIXA_RESTRITA_QA = {
  motivo: "A Caixa dos Sócios é restrita aos sócios: é a correspondência deles e fica fechada para a conta de QA.",
  caminho: "As premissas do modelo de custos estão em Premissas (leitura), no menu Equipe: o mesmo modelo do /simulacao, só leitura.",
} as const;

export const MSG_OBSERVADOR =
  "Esta é a conta de QA (admin observador): ela só vê. Esta ação está fechada para ela — use uma conta de teste ou peça a alguém da equipe.";

/** O que a ação toca. Perfis diretos ou registros cujos donos o servidor descobre. `semPerfil`: alvos sem conta (ex.: pedido de parceria). */
export interface AlvoObservador {
  perfis?: (string | null | undefined)[];
  imoveis?: (string | null | undefined)[];
  pedidosMoradia?: (string | null | undefined)[];
  documentos?: (string | null | undefined)[];
  semPerfil?: number;
}

/**
 * Recusa ou segue. Quem não é observador sempre segue. Para o observador: sem alvo (`alvoTodoTeste` null) a ação é
 * proibida sempre; com alvo, só segue se tudo o que ela toca for de teste.
 */
export function decidirObservador(ehObservador: boolean, alvoTodoTeste: boolean | null): string | null {
  if (!ehObservador) return null;
  return alvoTodoTeste === true ? null : MSG_OBSERVADOR;
}

/** Leituras de que a decisão precisa (o servidor liga no banco; o teste, em dados falsos). */
export interface DepsObservador {
  qaAdmin(userId: string): Promise<boolean>;
  donos(tabela: "properties" | "pedidos_moradia" | "qualification_checklists", ids: string[]): Promise<string[]>;
  perfisTeste(ids: string[]): Promise<Set<string>>;
}

const limpos = (xs: (string | null | undefined)[] | undefined) => [...new Set((xs ?? []).filter((x): x is string => !!x))];

/**
 * A decisão inteira: quem não é observador segue; para o observador, sem alvo → recusa; com alvo → só segue se
 * todo perfil por trás dele for de teste. Alvo sem dono identificável (ou `semPerfil`) conta como real.
 */
export async function recusaComDeps(d: DepsObservador, userId: string | null | undefined, alvo?: AlvoObservador): Promise<string | null> {
  if (!userId || !(await d.qaAdmin(userId))) return null;
  if (!alvo) return decidirObservador(true, null);
  const perfis = new Set(limpos(alvo.perfis));
  let semDono = (alvo.semPerfil ?? 0) > 0;
  for (const [tabela, ids] of [
    ["properties", limpos(alvo.imoveis)],
    ["pedidos_moradia", limpos(alvo.pedidosMoradia)],
    ["qualification_checklists", limpos(alvo.documentos)],
  ] as const) {
    if (!ids.length) continue;
    const donos = await d.donos(tabela, ids);
    if (donos.length < ids.length) semDono = true;
    for (const x of donos) perfis.add(x);
  }
  if (semDono || perfis.size === 0) return decidirObservador(true, false);
  const teste = await d.perfisTeste([...perfis]);
  return decidirObservador(true, [...perfis].every((id) => teste.has(id)));
}

/** Uma linha de fila na tela e o que a ação dela toca (o mesmo alvo que a server action passa a recusaObservador). */
export interface LinhaDaTela {
  id: string;
  /** Sem alvo: a ação é proibida sempre para o observador (ex.: chave, suporte, interesse sem conta). */
  alvo?: AlvoObservador;
}

/** Chave do mapa de donos: `tabela:id`. */
export const chaveDono = (tabela: "properties" | "pedidos_moradia" | "qualification_checklists", id: string) => `${tabela}:${id}`;

/**
 * Pendência 3 do QA-LOGIN-B v2 — a tela espelha a recusa do servidor: para o admin observador, os ids das linhas em
 * que a ação seria recusada (dado real, alvo sem dono, ou sem alvo). Quem não é observador: nenhuma linha.
 * `donoDe`: `chaveDono(tabela, id)` → dono; `teste`: perfis is_teste.
 */
export function linhasSoLeitura(ehObservador: boolean, linhas: readonly LinhaDaTela[], donoDe: ReadonlyMap<string, string>, teste: ReadonlySet<string>): string[] {
  if (!ehObservador) return [];
  return linhas
    .filter(({ alvo }) => {
      if (!alvo) return true;
      const perfis = new Set(limpos(alvo.perfis));
      let semDono = (alvo.semPerfil ?? 0) > 0;
      for (const [tabela, ids] of [
        ["properties", limpos(alvo.imoveis)],
        ["pedidos_moradia", limpos(alvo.pedidosMoradia)],
        ["qualification_checklists", limpos(alvo.documentos)],
      ] as const) {
        for (const id of ids) {
          const dono = donoDe.get(chaveDono(tabela, id));
          if (dono) perfis.add(dono);
          else semDono = true;
        }
      }
      if (semDono || perfis.size === 0) return true;
      return ![...perfis].every((p) => teste.has(p));
    })
    .map((l) => l.id);
}

/**
 * E1246 REABERTO (ORDEM-DUET 1471): a conta de QA NUNCA decide dinheiro na Central (anular um registro, decidir uma
 * devolução contestada) — nem sobre dado de teste. Conta de QA: qa_admin, qa_leitor, ou a que entrou pela porta de QA
 * (qa_entradas). A leitura dela não muda. PROPOSTA DE TEXTO.
 */
export const MSG_QA_SEM_DINHEIRO = "Esta é uma conta de QA: ela não decide dinheiro na Central. A decisão fica para alguém da equipe.";

/**
 * E1275 (ORDEM-DUET 1634): a conta de QA nunca encerra contratos, em porta nenhuma (a jornada de teste e a Central).
 * A mesma regra de três marcas do dinheiro; o texto é genérico (aqui não é dinheiro).
 */
export const MSG_QA_SEM_ENCERRAR = "Esta é uma conta de QA: ela não encerra contratos. A decisão fica para alguém da equipe.";

export interface MarcasQa {
  qaAdmin: boolean;
  qaLeitor: boolean;
  entrouPelaPortaQa: boolean;
}

/** A regra única: qualquer das três marcas de QA recusa com a frase dada; sem nenhuma, segue. */
export function decidirContaQa(p: MarcasQa, mensagem: string): string | null {
  return p.qaAdmin || p.qaLeitor || p.entrouPelaPortaQa ? mensagem : null;
}

export function decidirQaNoDinheiro(p: MarcasQa): string | null {
  return decidirContaQa(p, MSG_QA_SEM_DINHEIRO);
}
