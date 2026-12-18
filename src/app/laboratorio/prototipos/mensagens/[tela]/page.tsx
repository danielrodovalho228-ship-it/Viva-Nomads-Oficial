import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { emProducaoVercel } from "@/lib/test-guard";
import { ListaVaziaV29 } from "@/components/mensagens/lista-conversas-v29";
import { notaDaLista } from "@/lib/mensagens/lista-v29";
import { ENSAIO_LISTA_MORADORA, ENSAIO_LISTA_PROPRIETARIO } from "@/lib/mensagens/lista-v29-ensaio";
import { PrototipoLista } from "./prototipo-lista";
import { ConversaV29 } from "@/components/mensagens/conversa-v29";
import { ENSAIO_CONVERSAS } from "@/lib/mensagens/conversa-v29-ensaio";

// O protótipo nunca é indexado nem exposto por engano.
export const metadata: Metadata = { title: "Protótipo das Mensagens", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * §29, fatia 1 — as telas 1, 2 e 8 do mockup mensagens-sequencia-completa-celular-17-12.html com o componente REAL da
 * lista (components/mensagens/lista-conversas-v29.tsx) e os dados de ensaio do mockup (lib/mensagens/lista-v29-ensaio.ts).
 * É a prova de fidelidade (t9729, 0,5% a 390). Só existe no laboratório e no ambiente de teste: em produção, 404.
 * Endereços: /laboratorio/prototipos/mensagens/1, /2 e /8.
 * §29, fatia 2 — as telas 7, 9 e 14 (a conversa da estadia, a encerrada e a pergunta sem resposta) com o componente REAL
 * da conversa (components/mensagens/conversa-v29.tsx) e o ensaio montado pelas regras (lib/mensagens/conversa-v29-ensaio.ts).
 * Prova: t9731. Endereços: /7, /9 e /14.
 */
export default async function PrototipoMensagens({ params }: { params: Promise<{ tela: string }> }) {
  if (emProducaoVercel()) notFound();
  const { tela } = await params;
  const corpo =
    tela === "1" ? <PrototipoLista itens={ENSAIO_LISTA_MORADORA} nota={notaDaLista("morador")} />
    : tela === "2" ? <ListaVaziaV29 />
    : tela === "8" ? <PrototipoLista itens={ENSAIO_LISTA_PROPRIETARIO} nota={notaDaLista("proprietario")} />
    : tela === "7" || tela === "9" || tela === "14" ? <ConversaV29 {...ENSAIO_CONVERSAS[tela]()} />
    : null;
  if (!corpo) notFound();
  return (
    <main id="conteudo" data-testid="mensagens-prototipo" data-tela={tela} className="mx-auto min-h-screen max-w-[390px] bg-[#f6f7f6]">
      {corpo}
    </main>
  );
}
