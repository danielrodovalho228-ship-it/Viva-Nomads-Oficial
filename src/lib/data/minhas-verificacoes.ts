import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { estadoIdentidade } from "@/lib/identidade/estado-servidor";
import { situacaoDoInquilino } from "@/lib/data/pedidos-compat";
import { lerChaveSms } from "@/lib/data/chave-sms";
import { telefoneConfirmado } from "@/lib/pedidos/confirmacao";
import { temImovelAnunciado } from "@/lib/data/menu-actions";
import { IDENTIDADE_FORNECEDOR_CONTRATADO } from "@/lib/flags";
import {
  identidadeNosSelos,
  linhaDaIdentidadeVerif,
  linhaDoEmail,
  linhaDoTelefone,
  paraQueServe,
  validadeDaIdentidade,
  type LinhaVerif,
  type ValidadeVerif,
} from "@/lib/verificacoes/minhas-verificacoes";

/*
  Menu, tela 5: o que Ferramentas do morador › Minhas verificações mostra. A identidade pela fonte única
  (estadoIdentidade, cliente de serviço, como as outras telas); o e-mail e o telefone pela leitura única do contato
  (situacaoDoInquilino, a mesma do pedido de moradia: falha fechada, na dúvida nada confirmado) com a regra
  telefoneConfirmado; a chave SMS_ATIVO pela fonte única (lerChaveSms). Ter casa (dono) pelo fato único do menu
  (temImovelAnunciado), só para a ponte da tela 12 dizer "das suas casas" a quem as tem (prova ao vivo, item 2).
*/
export interface MinhasVerificacoes {
  /** Item 54 (c): null com a chave §34 desligada (o selo da identidade não aparece no perfil). */
  identidade: LinhaVerif | null;
  telefone: LinhaVerif;
  email: LinhaVerif;
  validade: ValidadeVerif | null;
  paraQueServe: string;
  dono: boolean;
}

export async function minhasVerificacoes(): Promise<MinhasVerificacoes | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const admin = createAdminClient();
  const [ident, contato, sms, dono] = await Promise.all([
    admin ? estadoIdentidade(admin, user.id).catch(() => null) : Promise.resolve(null),
    admin ? situacaoDoInquilino(admin, user.id) : Promise.resolve({ emailConfirmadoEm: user.email_confirmed_at ?? null, telefoneConfirmadoEm: null, telefoneVerificadoEm: null }),
    lerChaveSms(),
    temImovelAnunciado(),
  ]);
  return {
    identidade: identidadeNosSelos(linhaDaIdentidadeVerif(ident), IDENTIDADE_FORNECEDOR_CONTRATADO),
    telefone: linhaDoTelefone(telefoneConfirmado(contato), sms.ligada),
    email: linhaDoEmail(!!contato.emailConfirmadoEm),
    validade: IDENTIDADE_FORNECEDOR_CONTRATADO ? validadeDaIdentidade(ident) : null,
    paraQueServe: paraQueServe(sms.ligada),
    dono,
  };
}
