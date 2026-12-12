import "server-only";
/*
  A leitura da cópia do aceite para o painel de fechamento (cliente de serviço). As regras puras estão em fecho-do-aceite.ts.
   - Banco sem a 0390 (tabela ausente): sem cópia, o caminho de antes.
   - Banco sem a 0395 (sem a coluna limpeza_preparo): lê de novo só o aluguel; a limpeza cai para o anúncio do dia.
   - Outra falha lança ValoresDoAceiteIlegiveis: o painel não mostra valores de outra fonte.
*/
import { copiaDoFecho, type CopiaDoFecho } from "@/lib/contrato/fecho-do-aceite";
import { ValoresDoAceiteIlegiveis } from "@/lib/contrato/valores-do-aceite-servidor";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- o cliente do banco, real ou o falso das travas
type Db = any;
type Erro = { code?: string; message?: string } | null | undefined;

/** A tabela ainda não existe (banco antes da 0390): o Postgres (42P01) ou o PostgREST (PGRST205). */
const tabelaAusente = (e: Erro) => e?.code === "42P01" || e?.code === "PGRST205";
/** A coluna ainda não existe (banco antes da 0395): o Postgres (42703) ou o PostgREST (PGRST204). */
const colunaAusente = (e: Erro) => e?.code === "42703" || e?.code === "PGRST204";

/** A cópia do aceite da candidatura para o painel (null = sem cópia: aceite anterior à 0390, ou banco sem a 0390). */
export async function copiaParaOFecho(db: Db, leadId: string): Promise<CopiaDoFecho | null> {
  const ler = (colunas: string) => db.from("valores_do_aceite").select(colunas).eq("lead_id", leadId).maybeSingle();
  let { data, error } = await ler("aluguel_mensal, limpeza_preparo");
  if (colunaAusente(error)) ({ data, error } = await ler("aluguel_mensal"));
  if (error) {
    if (tabelaAusente(error)) return null;
    throw new ValoresDoAceiteIlegiveis(`valores_do_aceite: ${error.message}`);
  }
  return data ? copiaDoFecho(data) : null;
}
