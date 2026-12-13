import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CascaConta } from "@/components/account/casca-conta";
import { Panel } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { identidadeEConfianca } from "@/lib/data/minha-conta-actions";
import {
  conteudoDaTela,
  contatosDaTela,
  HREF_FALAR_COM_A_VIVA,
  telaDaIdentidade,
  TEXTO_LINKEDIN,
  TEXTO_SO_O_RESULTADO,
} from "@/lib/conta/identidade-e-confianca";

export const metadata = { title: "Identidade e confiança", robots: { index: false } };

function Selo({ texto, ok }: { texto: string | null; ok: boolean }) {
  if (!texto) return null;
  return (
    <span className={cn("shrink-0 rounded-full px-2 py-1 text-xs font-semibold", ok ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-900")}>
      {texto}
    </span>
  );
}

/**
 * Minha conta F2 (mockup minha-conta, telas 3 e 10 a 13): a identidade pelo estado de hoje (confirmada, por confirmar,
 * em análise, expirada, recusada, ou "não foi possível ler"), os contactos, os selos opcionais e o que a Viva guarda.
 * A porta para confirmar é a de sempre (/dashboard/verificacao); a senha, as duas etapas e as sessões ficam em
 * Segurança e verificações.
 */
export default async function IdentidadeEConfiancaPage() {
  const d = await identidadeEConfianca();
  const tela = telaDaIdentidade(d?.estado ?? null, d?.situacao ?? null);
  const c = conteudoDaTela(tela, d?.estado ?? null);
  const contatos = d ? contatosDaTela(d) : [];
  return (
    <CascaConta ativo="seguranca" subtitulo={c.sub}>
      <div className="space-y-4" data-testid="identidade-confianca" data-tela={tela}>
        <h2 className="font-title text-lg font-semibold text-ink">{c.titulo}</h2>
        <Panel>
          <ul className="divide-y divide-line">
            <li className="flex items-start justify-between gap-3 pb-3" data-testid="identidade-cartao">
              <span className="min-w-0">
                <span className="block font-medium text-ink">{c.cartao.rotulo}</span>
                <span className="block text-sm text-muted">{c.cartao.detalhe}</span>
              </span>
              <Selo texto={c.cartao.selo} ok={c.cartao.ok} />
            </li>
            {contatos.map((l) => (
              <li key={l.chave} className="flex items-start justify-between gap-3 py-3" data-testid="identidade-contato" data-chave={l.chave}>
                <span className="min-w-0">
                  <span className="block font-medium text-ink">{l.rotulo}</span>
                  <span className="block truncate text-sm text-muted">{l.detalhe}</span>
                </span>
                <Selo texto={l.selo} ok={l.ok} />
              </li>
            ))}
          </ul>
        </Panel>

        {c.blocos.map((b) => (
          <Panel key={b.titulo} data-testid="identidade-bloco">
            <p className="font-medium text-ink">{b.titulo}</p>
            <p className="mt-1 text-sm text-muted">{b.texto}</p>
          </Panel>
        ))}

        {c.acao && (
          <ButtonLink href={c.acao.href} variant="gold" size="lg" className="w-full" data-testid="identidade-confirmar">
            {c.acao.texto}
          </ButtonLink>
        )}
        {c.falarComAViva && (
          <p className="text-sm text-muted" data-testid="identidade-falar">
            <Link href={HREF_FALAR_COM_A_VIVA} className="font-semibold text-ink underline underline-offset-4 hover:text-forest">
              Falar com a Viva
            </Link>
          </p>
        )}

        {d?.linkedin?.ativo && (
          <Panel data-testid="identidade-selos">
            <p className="font-medium text-ink">Selos que pode ligar, se quiser</p>
            <Link href="/dashboard/conta/seguranca" className="mt-2 flex min-h-11 items-center justify-between gap-3" data-testid="identidade-linkedin">
              <span className="min-w-0">
                <span className="block text-sm font-medium text-ink">{d.linkedin.conectado ? "LinkedIn conectado" : "LinkedIn"}</span>
                <span className="block text-sm text-muted">{TEXTO_LINKEDIN}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
            </Link>
          </Panel>
        )}

        <p className="text-sm text-muted" data-testid="identidade-guarda">
          {TEXTO_SO_O_RESULTADO}
        </p>
      </div>
    </CascaConta>
  );
}
