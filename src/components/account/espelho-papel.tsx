"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, Clock, Eye } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { ComExplicacao } from "@/components/confianca/com-explicacao";
import { ROTULO_EMAIL, selosExplicados } from "@/lib/perfil/selos-explicados";
import { EspelhoPerfil } from "@/components/account/espelho-perfil";
import { meuPerfilPublico, type MeuPerfilPublico } from "@/lib/data/papeis-actions";
import { fatosDoEspelho } from "@/lib/perfil/fatos-do-dono";
import Link from "@/components/ui/link";
import { TITULO_ESPELHO, TITULO_ESPELHO_DONO, verComo } from "@/lib/perfil/espelho";
import { PILULA_TITULO_ESPELHO, CAIXA_ICONE_ESPELHO, ICONE_PILULA_ESPELHO, LINHA_RESPOSTA_ESPELHO, ICONE_RESPOSTA_ESPELHO } from "@/components/account/espelho-classes";
import { estadoDoEspelho } from "@/lib/perfil/espelho-estado";

type Papel = "morador" | "proprietario";

/**
 * E55 — o espelho acompanha o PAPEL EM USO (a mesma fonte da barra: o modo da conta). Morador: o cartão que o
 * proprietário vê quando ele pede para morar. Proprietário: a faixa do proprietário da página do imóvel (foto, nome,
 * "Na Viva desde", tempo de resposta e só os selos que são fato). Quem tem os dois papéis vê o do papel em uso e um link
 * "Ver como [o outro papel]".
 */
export function EspelhoPorPapel(p: { papel: Papel; foto: string | null; nome: string; emailConfirmado: boolean; bio: string; profissao?: string | null; idiomas?: readonly string[]; inicial?: MeuPerfilPublico | null }) {
  // E799: fonte única e estável — a prévia só mostra um cartão depois da leitura do servidor (ser dono = ter imóvel).
  // Enquanto ela não chega, espera sem nome nem papel; se falhar, diz e oferece "tentar de novo". Nunca chuta o de morador.
  // E972: com `inicial` (lido pela página de SERVIDOR junto com o perfil), a prévia já nasce com o cartão — sem
  // esqueleto nos primeiros segundos. Sem ele (a leitura do servidor falhou), vale o caminho de antes: lê do navegador.
  const temInicial = !!p.inicial;
  const [publico, setPublico] = useState<MeuPerfilPublico | null>(p.inicial ?? null);
  const [leitura, setLeitura] = useState<"carregando" | "falha" | "ok">(temInicial ? "ok" : "carregando");
  const [tentativa, setTentativa] = useState(0);
  const [visto, setVisto] = useState<Papel | null>(null);
  useEffect(() => {
    // A primeira leitura já veio do servidor; o navegador só relê quando a pessoa pede "tentar de novo".
    if (temInicial && tentativa === 0) return;
    let vivo = true;
    meuPerfilPublico()
      .then((r) => {
        if (!vivo) return;
        setPublico(r);
        setLeitura(r ? "ok" : "falha");
      })
      .catch(() => vivo && setLeitura("falha"));
    return () => {
      vivo = false;
    };
  }, [tentativa, temInicial]);
  const ehDono = !!publico?.ehDono;
  const estado = estadoDoEspelho({ leitura, ehDono, papelDoModo: p.papel, visto });
  const outro: Papel = estado === "morador" ? "proprietario" : "morador";
  return (
    <div className="space-y-2" data-testid="espelho-papel" data-papel={estado}>
      {estado === "carregando" ? (
        <section className="rounded-xl bg-white p-4 sm:p-6 xl:p-4" aria-busy="true" aria-label="Carregando a prévia do seu perfil" data-testid="espelho-carregando">
          <div className="mx-auto h-8 w-3/4 animate-pulse rounded-full bg-surface-2" />
          <div className="mx-auto mt-4 h-16 w-16 animate-pulse rounded-full bg-surface-2" />
          <div className="mx-auto mt-3 h-5 w-1/2 animate-pulse rounded-lg bg-surface-2" />
          <div className="mt-4 h-16 animate-pulse rounded-xl bg-surface-2" />
        </section>
      ) : estado === "falha" ? (
        <section className="rounded-xl border border-line bg-white p-4 text-sm text-ink sm:p-6" role="status" data-testid="espelho-falha">
          <p>Não foi possível carregar a prévia do seu perfil agora.</p>
          <button
            type="button"
            onClick={() => {
              setLeitura("carregando");
              setTentativa((n) => n + 1);
            }}
            className="mt-2 inline-flex min-h-11 items-center font-semibold text-forest underline underline-offset-4"
            data-testid="espelho-tentar-de-novo"
          >
            Tentar de novo
          </button>
        </section>
      ) : estado === "proprietario" && publico ? (
        <EspelhoDono publico={publico} foto={p.foto ?? publico.fotoUrl} />
      ) : (
        <EspelhoPerfil foto={p.foto} nome={p.nome} emailConfirmado={p.emailConfirmado} fraseEmail={fraseDoEmail(publico)} bio={p.bio} titulo={TITULO_ESPELHO} profissao={p.profissao} idiomas={p.idiomas} />
      )}
      {leitura === "ok" && ehDono && (
        <p className="text-center">
          <button type="button" onClick={() => setVisto(outro)} className="inline-flex min-h-11 items-center text-sm font-semibold text-ink underline underline-offset-4 hover:text-forest" data-testid="espelho-ver-como">
            {verComo(outro)}
          </button>
        </p>
      )}
    </div>
  );
}

/** Prova ao vivo de 16/12: a frase datada do selo do e-mail (E1499); sem a data que o prova, null (o selo não aparece). */
function fraseDoEmail(publico: MeuPerfilPublico | null): string | null {
  if (!publico) return null;
  return selosExplicados(publico.selos, publico.fatosSelos ?? {}).find((s) => s.rotulo === ROTULO_EMAIL)?.frase ?? null;
}

/**
 * A faixa do proprietário como o morador a vê na página do imóvel. Item 54 (ronda de prova das 03h do Gerente, 19/12): o
 * desde, os imóveis e a resposta saem de fatosDoEspelho (a fonte da página pública), com o mesmo texto e data-fato; e
 * "Abrir a sua página pública" leva à mesma href do topo (/proprietario/<id>, de meuPerfilPublico).
 */
function EspelhoDono({ publico, foto }: { publico: MeuPerfilPublico; foto: string | null }) {
  const fatos = fatosDoEspelho({ desde: publico.desde, imoveisAtivos: publico.imoveisAtivos, resposta: publico.resposta, ehDono: true });
  const desde = fatos.find((f) => f.chave === "desde");
  const imoveis = fatos.find((f) => f.chave === "imoveis");
  const resposta = fatos.find((f) => f.chave === "resposta");
  const selos = selosExplicados(publico.selos, publico.fatosSelos ?? {});
  return (
    <section className="scroll-mt-24 rounded-xl bg-white p-4 sm:p-6 xl:p-4 lg:sticky lg:top-24" aria-labelledby="espelho-titulo" data-testid="espelho-perfil">
      <h2 id="espelho-titulo" className="flex justify-start lg:justify-center">
        <span className={PILULA_TITULO_ESPELHO} data-testid="espelho-titulo">
          <span className={CAIXA_ICONE_ESPELHO}>
            <Eye className={ICONE_PILULA_ESPELHO} aria-hidden />
          </span>
          <span className="min-w-0">{TITULO_ESPELHO_DONO}</span>
        </span>
      </h2>
      <div className="mt-4 flex items-start gap-4 lg:flex-col lg:items-center lg:text-center" data-testid="espelho-dono">
        <Avatar name={publico.nome} size={64} photoUrl={foto ?? undefined} />
        <div className="min-w-0 flex-1 lg:w-full">
          <p className="font-title text-xl font-semibold text-ink" data-testid="espelho-nome">
            {publico.nome}
          </p>
          {desde && (
            <p className="mt-1 text-sm text-muted" data-testid="espelho-desde" data-fato="desde">
              {desde.texto}
            </p>
          )}
          {imoveis && (
            <p className="mt-1 text-sm text-muted" data-testid="espelho-imoveis" data-fato="imoveis">
              {imoveis.texto}
            </p>
          )}
          {resposta && publico.resposta ? (
            <p className={LINHA_RESPOSTA_ESPELHO} data-testid="espelho-resposta">
              <span className={CAIXA_ICONE_ESPELHO}>
                <Clock className={ICONE_RESPOSTA_ESPELHO} aria-hidden />
              </span>
              {/* E504: UM texto só (template) — em flex, pedaços de texto soltos saíam colados na leitura/cópia ("Responde45%…conversas,em"). */}
              <span data-fato="resposta">{resposta.texto}</span>
            </p>
          ) : (
            resposta && (
              <p className="mt-1 text-sm text-muted" data-testid="espelho-novo" data-fato="resposta">
                {resposta.texto}
              </p>
            )
          )}
          {/* Prova ao vivo de 16/12: os selos da faixa, cada um com o toque que abre a sua frase datada (E1499). */}
          {selos.length > 0 && (
            <p className="mt-2 flex flex-wrap gap-2 lg:justify-center" data-testid="espelho-selos">
              {selos.map(({ rotulo: s, frase }) => (
                <ComExplicacao key={s} frase={frase}>
                  <span className="inline-flex items-center gap-1 rounded-full bg-forest px-3 py-1 text-xs font-semibold text-white">
                    <BadgeCheck className="h-4 w-4" aria-hidden /> {s}
                  </span>
                </ComExplicacao>
              ))}
            </p>
          )}
          {publico.href && (
            <Link href={publico.href} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-ink underline underline-offset-4 hover:text-forest" data-testid="espelho-abrir-pagina">
              Abrir a sua página pública
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
