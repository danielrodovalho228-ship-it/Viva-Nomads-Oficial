import { lerMassa } from "./varredura";

/** As 14 telas da Superfície 6 (painel do morador), varridas com a conta INQUILINA (t2343, t2345). */
export function telasS6(): { linha: string; rota: string; destino?: string }[] {
  const massa = lerMassa();
  return [
    { linha: "morador-inicio", rota: "/dashboard" },
    { linha: "morador-estadia", rota: `/dashboard/estadia/${massa?.contrato ?? "sem-massa"}` },
    { linha: "morador-favoritos", rota: "/dashboard/favoritos" },
    { linha: "morador-buscas", rota: "/dashboard/buscas" },
    { linha: "morador-mensagens", rota: "/dashboard/mensagens" },
    { linha: "morador-pedidos", rota: "/dashboard/pedidos" },
    // ASSERÇÃO ALTERADA (ordem 664, varredura do laboratório; antes esperava ficar em /pedidos/novo).
    // E1391 D4 (PR #4529): "/pedidos/novo, com sessão, vai para /dashboard/pedidos/novo com a mesma query; o visitante
    // segue na página pública". A conta INQUILINA tem sessão: a tela abre /pedidos/novo e tem de ASSENTAR na casca do
    // painel. Destino literal (não derivado do proxy): se o redirecionamento sumir, o endereço fica em /pedidos/novo e cai.
    { linha: "morador-pedir", rota: "/pedidos/novo", destino: "/dashboard/pedidos/novo" },
    { linha: "morador-servico", rota: "/dashboard/servicos" },
    { linha: "morador-candidaturas", rota: "/dashboard/candidaturas" },
    { linha: "morador-visitas", rota: "/dashboard/visitas" },
    { linha: "morador-propostas", rota: "/dashboard/propostas" },
    { linha: "morador-solicitacoes", rota: "/dashboard/solicitacoes" },
    { linha: "morador-notificacoes", rota: "/dashboard/notificacoes" },
    { linha: "morador-conta", rota: "/dashboard/conta" },
  ];
}
