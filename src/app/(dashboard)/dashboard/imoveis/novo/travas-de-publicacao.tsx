"use client";

import Link from "@/components/ui/link";
import { CheckCircle2, Clock, ShieldCheck, XCircle } from "lucide-react";
import { travasDePublicacao, type EstadoDocumentoTrava, type ItemTrava } from "@/lib/anuncio/travas-publicacao";
import { IdentidadeOpcional } from "@/components/anuncio/identidade-opcional";

/**
 * E699: o que a publicação vai exigir, dito desde o PASSO 1 (antes só aparecia no passo 10). Some quando está tudo certo.
 * Não trava nada: é só o aviso, com o estado de cada item. Enviar o documento e confirmar a identidade continua onde já era.
 * E1324 (PR 2): a identidade sai das travas — o cartão diz a frase única (IdentidadeOpcional). Textos novos do cartão:
 * PROPOSTA DE TEXTO.
 */
export function TravasDePublicacao({ documento, noGrupo = false }: { documento: EstadoDocumentoTrava; noGrupo?: boolean }) {
  const { itens, mostrar } = travasDePublicacao({ documento });
  // E1328 (etapa D, Passo 1, regra W-1): no grupo fechado "O que a publicação vai pedir" — só o estado de cada item e a
  // frase de que ele só trava a publicação; a identidade opcional já é a linha do fim do bloco (TipoVista).
  if (noGrupo)
    return (
      <div className="pb-4" data-testid="travas-publicacao">
        <ListaDasTravas itens={itens} />
        <p className="mt-2 text-xs text-muted">{SO_TRAVA_A_PUBLICACAO}</p>
      </div>
    );
  // E1324: a frase da identidade opcional aparece sempre no Passo 1 — sozinha quando o documento já está em dia.
  if (!mostrar)
    return (
      <div className="rounded-xl border border-sage-200 bg-white p-4" data-testid="travas-publicacao-identidade">
        <IdentidadeOpcional />
      </div>
    );
  return (
    <div className="rounded-xl border border-sage-200 bg-white p-4" data-testid="travas-publicacao">
      <p className="flex items-center gap-2 text-sm font-medium text-ink">
        <ShieldCheck className="h-4 w-4 text-forest" aria-hidden /> Para publicar, a Viva pede o documento do imóvel
      </p>
      <ListaDasTravas itens={itens} />
      <p className="mt-2 text-xs text-muted">{SO_TRAVA_A_PUBLICACAO}</p>
      <div className="mt-3 border-t border-line pt-3">
        <IdentidadeOpcional />
      </div>
    </div>
  );
}

const SO_TRAVA_A_PUBLICACAO = "Você pode ir preenchendo o anúncio e enviar o documento quando quiser; ele só trava a publicação.";

/** O estado de cada item que a publicação pede (o mesmo no cartão do Passo 1 e no grupo fechado). */
function ListaDasTravas({ itens }: { itens: ItemTrava[] }) {
  return (
    <ul className="mt-2 space-y-2 text-sm">
      {itens.map((i) => (
        <li key={i.chave} className="flex items-center gap-2" data-testid={`trava-${i.chave}`} data-estado={i.estado}>
          {i.estado === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-forest" aria-hidden />
          ) : i.estado === "em_analise" || i.estado === "carregando" ? (
            <Clock className="h-4 w-4 shrink-0 text-muted" aria-hidden />
          ) : (
            <XCircle className="h-4 w-4 shrink-0 text-red-500" aria-hidden />
          )}
          <span className={i.estado === "ok" ? "text-ink" : "text-muted"}>
            {i.rotulo}
            {i.estado === "falta" && " — falta"}
            {i.estado === "em_analise" && " — em análise"}
            {i.estado === "carregando" && i.detalhe && ` — ${i.detalhe}`}
          </span>
          {i.href && (
            <Link href={i.href} className="ml-1 font-medium text-forest underline underline-offset-4" data-testid={`trava-${i.chave}-resolver`}>
              {i.estado === "falta" ? "Resolver" : "Ver em Segurança"}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}
