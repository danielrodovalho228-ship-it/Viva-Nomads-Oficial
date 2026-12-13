/*
  Proposta e contrato, fatia 2 (mockups aprovados de 12/12/2026), telas 5, 6, 7, 9 e 13: o estado das assinaturas, o
  prazo da assinatura com o lembrete, a entrada depois das duas assinaturas e os documentos do contrato. Só exibição:
  as regras moram em src/lib/contrato/telas-contrato.ts e os dados chegam prontos de contrato-detalhe.tsx. A assinatura
  continua no serviço de hoje (AssinarContrato, o código por e-mail). Dúvidas entre as partes: a MESMA conversa.
*/
import Link from "next/link";
import { Panel } from "@/components/dashboard/primitives";
import { dataBR } from "@/lib/utils";
import { formatBRLExato } from "@/lib/precos";
import { CAUCAO_FRASE } from "@/config/textos-regulados";
import {
  TEXTO_ENTRADA_DIRETA,
  TEXTO_REGRA_DOCUMENTO_FISCAL,
  TEXTO_SE_O_PRAZO_PASSAR,
  assinaturasDoContrato,
  documentoFiscalDeQuemRecebe,
  entradaDoContrato,
  lembreteCabe,
  podeLembrar,
  prazoDaAssinatura,
  tituloDasAssinaturas,
  type Papel,
} from "@/lib/contrato/telas-contrato";
import { LembrarAssinatura } from "./lembrar-assinatura";

export interface DadosTelasDoContrato {
  contratoId: string;
  papel: Papel;
  status: string;
  nomes: { proprietario: string; inquilino: string };
  conversaUrl: string;
  assinadoProprietarioEm: string | null;
  assinadoInquilinoEm: string | null;
  fechada: boolean;
  ancoraAssinaturaEm: string | null;
  ultimoLembreteEm: string | null;
  primeiroPagamento: number;
  caucaoPrimeiroBloco: number;
  tipoPessoaDeQuemRecebe: string | null;
  /** O instante da leitura (servidor): o prazo e o "um lembrete por dia" contam a partir dele. */
  agoraMs: number;
}

const primeiroNome = (n: string) => n.trim().split(/\s+/)[0] || n;

/** Telas 5, 6 e 13: quem assinou e quando, a vez de cada lado, o prazo e o lembrete. */
export function AssinaturasDoContrato({ d }: { d: DadosTelasDoContrato }) {
  const linhas = assinaturasDoContrato({ papel: d.papel, nomes: d.nomes, assinadoProprietarioEm: d.assinadoProprietarioEm, assinadoInquilinoEm: d.assinadoInquilinoEm, fechada: d.fechada });
  const pelasDuas = !!d.assinadoProprietarioEm && !!d.assinadoInquilinoEm;
  const aberta = d.status === "ativo" && !pelasDuas && !d.fechada;
  const prazo = aberta ? prazoDaAssinatura(d.ancoraAssinaturaEm, d.agoraMs) : null;
  const cabe = lembreteCabe({ papel: d.papel, assinadoProprietarioEm: d.assinadoProprietarioEm, assinadoInquilinoEm: d.assinadoInquilinoEm, fechada: d.fechada, status: d.status });
  const outro = d.papel === "proprietario" ? d.nomes.inquilino : d.nomes.proprietario;
  return (
    <div className="mt-4 rounded-xl border border-line bg-white p-4" data-testid="contrato-assinaturas" data-pelas-duas={pelasDuas ? "1" : "0"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-title text-sm font-semibold text-ink" data-testid="contrato-assinaturas-titulo">
          {tituloDasAssinaturas(d)}
        </h3>
        {prazo && (
          <span className="rounded-full border border-sage-200 bg-sage-100 px-3 py-1 text-xs font-medium text-forest" data-testid="contrato-prazo-assinatura">
            {prazo}
          </span>
        )}
      </div>
      <ul className="mt-3 space-y-2">
        {linhas.map((l) => (
          <li key={l.quem} className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm" data-testid={`contrato-assinatura-${l.quem}`} data-estado={l.estado}>
            <span className="font-medium text-ink">
              {l.nome} <span className="font-normal text-muted">· {l.quem === "inquilino" ? "moradora ou morador" : "proprietário"}</span>
            </span>
            <span className={l.estado === "assinou" ? "text-forest" : "text-muted"}>{l.texto}</span>
          </li>
        ))}
      </ul>
      {aberta && d.ancoraAssinaturaEm && (
        <p className="mt-3 text-[13px] text-muted" data-testid="contrato-se-o-prazo-passar">
          {TEXTO_SE_O_PRAZO_PASSAR}
        </p>
      )}
      {cabe && <LembrarAssinatura contratoId={d.contratoId} nome={primeiroNome(outro)} podeAgora={podeLembrar(d.ultimoLembreteEm, d.agoraMs)} />}
      <p className="mt-3 text-sm">
        <Link href={d.conversaUrl} className="font-medium text-forest underline underline-offset-4" data-testid="contrato-falar-na-conversa">
          Dúvidas sobre o contrato? Falar com {primeiroNome(outro)} na conversa
        </Link>
      </p>
    </div>
  );
}

/** Tela 7: depois das duas assinaturas, a entrada — o 1.º pagamento e a caução, direto ao proprietário. */
export function EntradaDoContrato({ d }: { d: DadosTelasDoContrato }) {
  const e = entradaDoContrato({
    assinadoPelasDuas: !!d.assinadoProprietarioEm && !!d.assinadoInquilinoEm,
    primeiroPagamento: d.primeiroPagamento,
    caucao: d.caucaoPrimeiroBloco,
  });
  if (!e || d.status !== "ativo") return null;
  return (
    <Panel className="mt-4 p-4" data-testid="contrato-entrada">
      <h2 className="font-title text-base font-semibold text-ink">Contrato ativo · a entrada</h2>
      <dl className="mt-3 space-y-1 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-muted">1.º pagamento (com a limpeza de preparo)</dt>
          <dd className="font-medium text-ink" data-testid="contrato-entrada-primeiro">
            {formatBRLExato(e.primeiroPagamento)}
          </dd>
        </div>
        {e.caucao !== null && (
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Caução</dt>
            <dd className="font-medium text-ink" data-testid="contrato-entrada-caucao">
              {formatBRLExato(e.caucao)}
            </dd>
          </div>
        )}
        <div className="flex justify-between gap-3 border-t border-line pt-1">
          <dt className="font-medium text-ink">Total da entrada</dt>
          <dd className="font-semibold text-ink" data-testid="contrato-entrada-total">
            {formatBRLExato(e.total)}
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-[13px] text-muted" data-testid="contrato-entrada-direta">
        {TEXTO_ENTRADA_DIRETA}
      </p>
      {e.caucao !== null && <p className="mt-1 text-[13px] text-muted" data-testid="contrato-entrada-caucao-frase">{CAUCAO_FRASE}</p>}
    </Panel>
  );
}

export interface DocumentoDoContrato {
  id: string;
  rotulo: string;
  numero: string;
  valor: number;
  criadoEm: string;
  anulada: boolean;
}
export interface PagamentoConfirmado {
  pagamentoId: string;
  tipo: string;
  total: number;
  documentoId: string | null;
  anulada: boolean;
}

/**
 * Tela 9: os documentos do contrato. A regra decidida: a cada pagamento confirmado, o documento fiscal de quem recebe —
 * recibo se CPF, nota fiscal se CNPJ. Pagamento confirmado sem documento de quem recebe em CNPJ: "nota fiscal a anexar"
 * (só exibição; o anexo e a pendência no painel ainda não existem no código).
 */
export function DocumentosDoContrato({
  d,
  docs,
}: {
  d: Pick<DadosTelasDoContrato, "tipoPessoaDeQuemRecebe" | "papel">;
  docs: { documentos: DocumentoDoContrato[]; recibos: PagamentoConfirmado[] } | "falhou";
}) {
  const tipo = documentoFiscalDeQuemRecebe(d.tipoPessoaDeQuemRecebe);
  return (
    <Panel className="mt-4 p-4" data-testid="contrato-documentos">
      <h2 className="font-title text-base font-semibold text-ink">Documentos do contrato</h2>
      <p className="mt-1 text-sm text-muted" data-testid="contrato-documentos-regra">
        {TEXTO_REGRA_DOCUMENTO_FISCAL}
      </p>
      {tipo && (
        <p className="mt-1 text-sm text-ink" data-testid="contrato-documentos-tipo" data-tipo={tipo}>
          Neste contrato, quem recebe {tipo === "recibo" ? "é CPF: cada pagamento confirmado traz o recibo." : "é CNPJ: cada pagamento confirmado traz a nota fiscal."}
        </p>
      )}
      {docs === "falhou" ? (
        <p className="mt-3 text-sm text-red-700" role="status" data-testid="contrato-documentos-falhou">
          Não foi possível carregar os documentos agora. Recarregue a página em instantes.
        </p>
      ) : (
        <>
          {docs.recibos.length === 0 && docs.documentos.length === 0 && (
            <p className="mt-3 text-sm text-muted" data-testid="contrato-documentos-vazio">
              Ainda sem pagamento confirmado. O primeiro documento entra aqui quando a entrada for confirmada.
            </p>
          )}
          <ul className="mt-3 space-y-2">
            {docs.documentos.map((doc) => (
              <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 text-sm" data-testid="contrato-documento">
                <span className="text-ink">
                  {doc.rotulo} {doc.numero} · {formatBRLExato(doc.valor)} · {dataBR(doc.criadoEm)}
                  {doc.anulada && <span className="ml-2 rounded-full bg-amber-50 px-2 py-1 text-xs text-amber-800">Anulado</span>}
                </span>
                <a href={`/api/documentos/${doc.id}`} className="font-medium text-forest underline underline-offset-4" data-testid="contrato-documento-baixar">
                  Baixar PDF
                </a>
              </li>
            ))}
            {tipo === "nota" &&
              docs.recibos
                .filter((r) => !r.documentoId && !r.anulada)
                .map((r) => (
                  <li key={r.pagamentoId} className="flex flex-wrap items-center justify-between gap-2 text-sm" data-testid="contrato-nota-a-anexar">
                    <span className="text-ink">
                      {r.tipo} · {formatBRLExato(r.total)}
                    </span>
                    <span className="rounded-full bg-amber-50 px-2 py-1 text-xs text-amber-800">
                      {d.papel === "proprietario" ? "Nota fiscal a anexar por você" : "Nota fiscal a anexar pelo proprietário"}
                    </span>
                  </li>
                ))}
          </ul>
        </>
      )}
    </Panel>
  );
}
