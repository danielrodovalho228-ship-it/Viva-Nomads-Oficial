import { getContratosDoInquilino, getMeusContratos } from "@/lib/data/contratos-actions";
import { documentosDosContratos } from "@/lib/data/documentos-actions";
import { pareceresDosContratos } from "@/lib/data/parecer-dados";
import { descontosDosContratos } from "@/lib/data/descontos-dados";
import { disputasDosContratos } from "@/lib/data/disputa-dados";
import { devolucaoNosItensDosContratos } from "@/lib/data/devolucao-itens-dados";
import { listMyProperties } from "@/lib/data/properties";
import { PageTitle } from "@/components/dashboard/primitives";
import { ContratosClient } from "./contratos-client";
import { ContratosInquilino } from "./contratos-inquilino";
import { ContratosPorModo } from "./contratos-por-modo";
import { hojeBR } from "@/lib/utils";
import { BlocoRecibosDono } from "@/components/recibos/blocos-recibos";
import { estadosConferenciaEntradaDaPessoa } from "@/lib/data/conferencia-lista";
import { contratoComConferenciaPendente } from "@/lib/contratos/area-dono";
import { resolveInitialMode } from "@/lib/data/mode-actions";

/**
 * "Contratos & blocos" (Dashboard Fase 4): o servidor busca os contratos REAIS
 * do proprietário (contrato-mãe + blocos + pagamentos declarados); a renderização
 * fica no client, que suporta o modo demonstração do admin (fonte vira o seed).
 * A data de hoje é resolvida no servidor e passada ao client para os estados dos
 * blocos serem determinísticos (SSR-safe).
 * Prompt 28: a mesma rota mostra os contratos do INQUILINO (aguardando assinatura ainda não é locação).
 */
export default async function ContratosPage() {
  // E497: o modo do perfil (mesma regra do login) decide o lado já no servidor — sem pintar um lado e trocar depois.
  const [contratos, doInquilino, imoveis, modoInicial] = await Promise.all([getMeusContratos({ exigir: true }), getContratosDoInquilino({ exigir: true }), listMyProperties({ exigir: true }), resolveInitialMode().catch(() => null)]);
  const temImovel = imoveis.length > 0 || contratos.length > 0;
  const hojeISO = hojeBR();
  // Recibos, comprovantes e a devolução da caução de cada contrato (o RLS filtra).
  const ids = contratos.map((c) => c.id);
  // E1261 PR 1: o parecer da saída, no regime dos itens (com a chave desligada, nada).
  // E1261 PR 2: os descontos do parecer, com a retirada.
  // E1261 PR 3: a disputa, com as propostas, o resultado e o dossiê.
  // E1261 PR 4: a devolução no regime dos itens — o estado, a lista e o formulário sem valor escrito.
  const [extras, conferencias, pareceres, descontos, disputas, devolucoes] = temImovel
    ? await Promise.all([documentosDosContratos(ids), estadosConferenciaEntradaDaPessoa(ids), pareceresDosContratos(ids), descontosDosContratos(ids, "dono"), disputasDosContratos(ids, "dono"), devolucaoNosItensDosContratos(ids, "dono")])
    : [{}, new Map(), {}, {}, {}, {}];
  const conferenciaPendente = contratoComConferenciaPendente(contratos, conferencias);
  // E1421: o título é o nome da aba do papel. Quem está no papel de dono e ainda não tem imóvel vê esta lista do
  // morador (ContratosPorModo) — com o nome da aba do dono, o mesmo do cabeçalho do app.
  const tituloInquilino = !temImovel && modoInicial === "owner" ? "Contratos" : "Contrato";
  const inquilino = (
    <section className="mb-8" data-testid="secao-contratos-inquilino">
      <PageTitle title={tituloInquilino} subtitle="Seus contratos de locação: assine aqui na plataforma e acompanhe a situação de cada um." />
      <ContratosInquilino contratos={doInquilino} />
    </section>
  );
  const dono = temImovel ? (
    <>
      {/* Prompt 39-B1: "Recibos e notas" no celular é um bloco da aba Ganhos (no computador, item do menu). */}
      <BlocoRecibosDono />
      <ContratosClient contratos={contratos} hojeISO={hojeISO} extras={extras} pareceres={pareceres} descontos={descontos} disputas={disputas} devolucoes={devolucoes} conferenciaPendente={conferenciaPendente} />
    </>
  ) : null;
  return <ContratosPorModo inquilino={inquilino} dono={dono} temInquilino={doInquilino.length > 0} modoInicial={modoInicial} />;
}
