import { lerMassa } from "./varredura";

/** As 14 telas da Superfície 6 (painel do morador), varridas com a conta INQUILINA (t2343, t2345). */
export function telasS6(): { linha: string; rota: string }[] {
  const massa = lerMassa();
  return [
    { linha: "morador-inicio", rota: "/dashboard" },
    { linha: "morador-estadia", rota: `/dashboard/estadia/${massa?.contrato ?? "sem-massa"}` },
    { linha: "morador-favoritos", rota: "/dashboard/favoritos" },
    { linha: "morador-buscas", rota: "/dashboard/buscas" },
    { linha: "morador-mensagens", rota: "/dashboard/mensagens" },
    { linha: "morador-pedidos", rota: "/dashboard/pedidos" },
    { linha: "morador-pedir", rota: "/pedidos/novo" },
    { linha: "morador-servico", rota: "/dashboard/servicos" },
    { linha: "morador-candidaturas", rota: "/dashboard/candidaturas" },
    { linha: "morador-visitas", rota: "/dashboard/visitas" },
    { linha: "morador-propostas", rota: "/dashboard/propostas" },
    { linha: "morador-solicitacoes", rota: "/dashboard/solicitacoes" },
    { linha: "morador-notificacoes", rota: "/dashboard/notificacoes" },
    { linha: "morador-conta", rota: "/dashboard/conta" },
  ];
}
