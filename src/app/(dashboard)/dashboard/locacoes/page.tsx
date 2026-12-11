import { getMinhasLocacoes } from "@/lib/data/contratos-actions";
import { documentosDosContratos } from "@/lib/data/documentos-actions";
import { getSelosDasLocacoes } from "@/lib/data/locacoes-selo";
import { LocacoesClient } from "./locacoes-client";
import { BlocoRecibosMorador } from "@/components/recibos/blocos-recibos";
import { descontosDosContratos } from "@/lib/data/descontos-dados";
import { disputasDosContratos } from "@/lib/data/disputa-dados";
import { devolucaoNosItensDosContratos } from "@/lib/data/devolucao-itens-dados";

export const metadata = { title: "Minhas estadias" };

export default async function LocacoesPage() {
  // Prompt 28: Locações = as ativas e as encerradas; o contrato aguardando assinatura fica em Contratos.
  const locacoes = (await getMinhasLocacoes({ exigir: true })).filter((l) => l.status !== "ativo" || l.etapa !== "aguardando_assinatura");
  // E176 (D1 + papel persiste): a aba "Estadia" do morador aparece sempre; sem estadia, o estado vazio leva à busca.
  // O dono em modo morador não é mais jogado para os Contratos do dono (isso trocava o papel em silêncio).
  // Recibos, comprovantes e a devolução da caução de cada locação (o RLS filtra).
  const extras = await documentosDosContratos(locacoes.map((l) => l.id));
  const selos = await getSelosDasLocacoes(locacoes.map((l) => l.id));
  // E1261 PR 2: os descontos do parecer, para a resposta item a item (com a chave desligada, nada).
  const descontos = await descontosDosContratos(locacoes.map((l) => l.id), "morador");
  // E1261 PR 3: a disputa, com as propostas, o resultado e o dossiê.
  const disputas = await disputasDosContratos(locacoes.map((l) => l.id), "morador");
  // E1261 PR 4: a devolução no regime dos itens — o estado, a lista, "Não recebi este valor" e a linha da fronteira.
  const devolucoes = await devolucaoNosItensDosContratos(locacoes.map((l) => l.id), "morador");
  return (
    <>
      <LocacoesClient locacoes={locacoes} extras={extras} selos={selos} descontos={descontos} disputas={disputas} devolucoes={devolucoes} />
      {/* Prompt 39-B1: recibos, Caução, resumo para reembolso e resumo anual de cada estadia. */}
      <BlocoRecibosMorador />
    </>
  );
}
