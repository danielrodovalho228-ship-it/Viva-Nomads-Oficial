"use client";

import { grafiaDaCidade } from "@/lib/cidades";
import { useState } from "react";
import Image from "next/image";
import Link from "@/components/ui/link";
import { Building2, Check, Clock, Handshake, Languages, MapPin, MessageSquare, Star, UserRound, Wrench } from "lucide-react";
import { rotuloTaxaManutencao } from "@/lib/conforto/exibicao";
import type { Property } from "@/lib/types";
import type { PerfilProprietario } from "@/lib/data/perfil-proprietario";
import { iniciais, corAvatar } from "@/lib/avatar";
import { isExemplo } from "@/lib/demo-listing";
import { desdeLabel } from "@/lib/perfil/perfil-publico";
import {
  AVISO_EXEMPLO,
  avaliacoesDoProprietarioExemplo,
  proprietarioDoExemplo,
  respostaExemploLabel,
  tempoNaVivaLabel,
} from "@/config/exemplo-proprietarios";
import { seloDoDono } from "@/lib/anuncio/dono-verificado";
import { useNomeDepoisDoAceite } from "@/components/property/use-nome-depois-do-aceite";
import { SeloIdentidadeDono } from "@/components/property/selo-identidade-dono";
import { SeloExemplo } from "@/components/property/selo-exemplo";
import { buttonClasses } from "@/components/ui/button";
import { hojeBR } from "@/lib/utils";
import { textoDaNota } from "@/lib/imovel/rotulo-avaliacoes";
import { SeloLinkedin } from "@/components/confianca/selo-linkedin";
import { ehSeloLinkedin } from "@/lib/linkedin/textos";
import { SeloVinculo } from "@/components/confianca/selo-vinculo";
import { dominioDoSelo, ehSeloVinculo } from "@/lib/vinculo/textos";
import { linhaResumoAnuncio } from "@/lib/perfil/numeros-de-confianca";
import { selosDoExemplo, selosExplicados, type FatosDosSelos, type SeloComFrase } from "@/lib/perfil/selos-explicados";
import { ComExplicacao } from "@/components/confianca/com-explicacao";

function AvatarDono({ nome, foto }: { nome: string; foto: string | null | undefined }) {
  return foto ? (
    <Image src={foto} alt={`Foto de ${nome}`} width={72} height={72} className="h-18 w-18 shrink-0 rounded-full object-cover" />
  ) : (
    <div
      className="grid h-18 w-18 shrink-0 place-items-center rounded-full font-title text-2xl font-semibold text-white"
      style={{ backgroundColor: corAvatar(nome) }}
      aria-hidden
    >
      {iniciais(nome)}
    </div>
  );
}

interface Dados {
  nome: string;
  foto: string | null;
  cidade: string | null;
  /** E1499: os selos verdadeiros, cada um com a sua frase datada (prova ao vivo de 16/12: todos com o toque). */
  selos: SeloComFrase[];
  /** E1498: a linha de resumo do anúncio; null sem estadia concluída (a cerca: nenhum número, nem zero). */
  resumo: string | null;
  reputacao: { media: number; n: number; href: string } | null;
  tempoNaViva: string | null;
  fatos: { icone: typeof Clock; texto: string; testid?: string }[];
  bio: string | null;
  perfilHref: string | null;
}

/**
 * "Sobre o proprietário" (prompt 6 + layout do prompt 9): à esquerda o cartão (iniciais/foto, nome, cidade,
 * selos com ✓); à direita tempo na Viva, fatos, frase e os botões. Nunca telefone nem e-mail: o contato é
 * "Enviar mensagem" (chat da Viva). Anúncio de EXEMPLO: dados ilustrativos, sempre com o selo "Anúncio de
 * exemplo" e o aviso; "Enviar mensagem" só abre o aviso de demonstração (nenhuma conversa é criada).
 */
export function OwnerCard({
  property,
  proprietario,
  onMensagem,
  taxaManutencao = null,
  documentoImovel = null,
  zona,
  zonaRegra,
}: {
  property: Property;
  proprietario?: PerfilProprietario | null;
  onMensagem?: () => void;
  /** Prompt 59-A: taxa de solução de manutenção no prazo (12 meses); só existe com 3 ou mais chamados resolvidos. */
  taxaManutencao?: { taxa: number; resolvidos: number } | null;
  /** E1499: o documento vigente aprovado DESTE imóvel (tipo lido e data), para o selo "Documento do imóvel conferido". */
  documentoImovel?: FatosDosSelos["documentoImovel"];
  /** Grupo 6 da página nova: o perfil tapa-se como dados na medida por bloco (a página de hoje não passa zona). */
  zona?: { tipo: string; razao: string };
  /** Grupo 6 da página nova: o selo, o aviso e a mensagem do exemplo tapam-se como regra. */
  zonaRegra?: { tipo: string; razao: string };
}) {
  const exemplo = isExemplo(property);
  const tapar = zona ? { "data-fidelidade": "tapar", "data-fidelidade-tipo": zona.tipo, "data-fidelidade-razao": zona.razao } : {};
  const taparRegra = zonaRegra ? { "data-fidelidade": "tapar", "data-fidelidade-tipo": zonaRegra.tipo, "data-fidelidade-razao": zonaRegra.razao } : {};
  // E1105/E1106 (ORDEM-478): um selo só de identidade do dono, de uma fonte só (estadoIdentidade): confirmada ou conferida pela equipa.
  const selo = seloDoDono(property, proprietario?.identidadeConfirmada);
  // E427: a página é estática (o HTML só leva o nome abreviado). Quem tem o aceite com este dono recebe o nome COMPLETO do
  // servidor depois de abrir — o mesmo de "Quem recebe" e de /proprietario/[id]; os demais ficam com o abreviado.
  const donoId = proprietario?.id ?? property.ownerId;
  const nomeAceite = useNomeDepoisDoAceite(donoId, exemplo);
  const hoje = hojeBR();

  let d: Dados | null = null;
  if (exemplo) {
    const p = proprietarioDoExemplo(property.id);
    if (p) {
      const todas = avaliacoesDoProprietarioExemplo(p);
      const media = todas.reduce((s, a) => s + a.nota, 0) / (todas.length || 1);
      d = {
        nome: p.nome,
        foto: null,
        cidade: p.cidade,
        // Exemplo: selos ilustrativos; o toque diz que são ilustrativos (prova ao vivo de 16/12: nenhum selo sem frase).
        selos: selosDoExemplo(p.selos),
        resumo: null,
        reputacao: todas.length ? { media, n: todas.length, href: `/proprietario/${p.id}#avaliacoes` } : null,
        tempoNaViva: tempoNaVivaLabel(p.desde, hoje),
        fatos: [
          { icone: Building2, texto: `${p.imoveis.length} imóveis na Viva` },
          { icone: UserRound, texto: `${p.estadiasConcluidas} estadias concluídas` },
          { icone: Clock, texto: respostaExemploLabel(p.respostaHoras), testid: "proprietario-resposta" },
          { icone: Languages, texto: `Fala ${p.idiomas.join(", ")}` },
        ],
        bio: p.bio,
        perfilHref: `/proprietario/${p.id}`,
      };
    }
  } else {
    const owner = property.owner;
    const nome = proprietario?.nome ?? owner?.name ?? property.ownerName;
    if (nome) {
      const desde = proprietario?.desde ?? owner?.memberSince ?? null;
      const fatos: Dados["fatos"] = [];
      // E1498: a linha de resumo (estadias · nota · Na Viva desde) só com estadia concluída; sem ela, fica o "Na Viva desde".
      const resumo = proprietario ? linhaResumoAnuncio({ numeros: proprietario.numeros, reputacao: proprietario.reputacao, desde }) : null;
      const desdeTxt = desdeLabel(desde);
      if (desdeTxt && !resumo) fatos.push({ icone: Handshake, texto: desdeTxt });
      if (proprietario) {
        if (proprietario.imoveisAtivos != null) fatos.push({ icone: Building2, texto: `${proprietario.imoveisAtivos} ${proprietario.imoveisAtivos === 1 ? "imóvel" : "imóveis"} na Viva` });
        fatos.push(
          proprietario.resposta
            ? { icone: Clock, texto: `Responde ${proprietario.resposta.taxa}% das conversas, ${proprietario.resposta.tempo}`, testid: "proprietario-resposta" }
            : { icone: Clock, texto: "Novo na Viva", testid: "proprietario-resposta" },
        );
        if (proprietario.idiomas.length > 0) fatos.push({ icone: Languages, texto: `Fala ${proprietario.idiomas.join(", ")}` });
        const taxa = rotuloTaxaManutencao(taxaManutencao);
        if (taxa) fatos.push({ icone: Wrench, texto: taxa, testid: "proprietario-manutencao-prazo" });
      }
      d = {
        nome,
        foto: proprietario ? proprietario.fotoUrl : (owner?.avatarUrl ?? null),
        cidade: proprietario?.cidade ?? null,
        selos: proprietario ? selosExplicados(proprietario.selos, { ...proprietario.fatosSelos, documentoImovel }) : [],
        resumo,
        reputacao:
          proprietario && proprietario.reputacao.n > 0
            ? { media: proprietario.reputacao.media, n: proprietario.reputacao.n, href: `/proprietario/${proprietario.id}#avaliacoes` }
            : null,
        tempoNaViva: desde ? tempoNaVivaLabel(desde.slice(0, 7), hoje) : null,
        fatos,
        bio: proprietario?.bio ?? null,
        perfilHref: proprietario ? `/proprietario/${proprietario.id}` : null,
      };
    }
  }
  if (!d) return null;

  const podeMensagem = !exemplo && !!onMensagem;
  const nomeExibido = nomeAceite ?? d.nome;

  return (
    <section aria-labelledby="proprietario-title" data-testid="sobre-proprietario">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 id="proprietario-title" className="font-title text-2xl font-semibold text-ink">
          Sobre o proprietário
        </h2>
        {exemplo && <SeloExemplo zona={zonaRegra} />}
      </div>
      {exemplo && (
        <p className="mt-2 text-sm text-muted" data-testid="proprietario-exemplo" {...taparRegra}>
          {AVISO_EXEMPLO}
        </p>
      )}

      <div className="mt-4 grid gap-4 rounded-xl border border-sage-200 p-4 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* Esquerda: o cartão. */}
        <div className="flex flex-col items-center rounded-xl bg-surface-2 p-4 text-center" {...tapar}>
          <AvatarDono nome={nomeExibido} foto={d.foto} />
          <p className="mt-3 font-title text-lg font-semibold text-ink" data-testid="proprietario-nome">
            {nomeExibido}
          </p>
          {d.cidade && (
            <p className="mt-1 inline-flex items-center gap-1 text-sm text-muted">
              <MapPin className="h-4 w-4" aria-hidden /> {grafiaDaCidade(d.cidade)}
            </p>
          )}
          {d.reputacao && (
            <Link
              href={d.reputacao.href}
              className="alvo-toque mt-2 inline-flex items-center gap-1 text-sm font-medium text-ink hover:text-forest"
              data-testid="proprietario-reputacao"
            >
              <Star className="h-4 w-4 fill-champagne text-champagne" aria-hidden />
              {/* E925: a nota do proprietário diz de quem é (no topo da página fica a do imóvel). */}
              {textoDaNota(d.reputacao.media, d.reputacao.n, "proprietario")}
            </Link>
          )}
          {/* Selos só com verificação REAL registrada; no exemplo, ilustrativos e marcados. */}
          <ul className="mt-3 grid gap-1 text-left text-sm text-ink" data-testid="proprietario-selos">
            {selo?.tipo === "identidade" && (
              <li>
                <SeloIdentidadeDono texto={selo.texto} />
              </li>
            )}
            {d.selos.map(({ rotulo: s, frase }) => (
              <li key={s}>
                <ComExplicacao frase={frase}>
                  {ehSeloLinkedin(s) ? (
                    <SeloLinkedin />
                  ) : ehSeloVinculo(s) ? (
                    <SeloVinculo dominio={dominioDoSelo(s)} />
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      <Check className="h-4 w-4 text-forest" aria-hidden />
                      {s}
                    </span>
                  )}
                </ComExplicacao>
              </li>
            ))}
          </ul>
        </div>

        {/* Direita: tempo na Viva, fatos, frase e botões. */}
        <div className="min-w-0">
          {d.tempoNaViva && (
            <div {...tapar}>
              <p className="text-xs font-semibold uppercase text-muted">Tempo na Viva</p>
              <p className="font-title text-lg font-semibold text-ink" data-testid="proprietario-tempo">
                {d.tempoNaViva.replace(/^Na Viva há /, "")}
              </p>
            </div>
          )}
          {d.resumo && (
            <p className="mt-3 text-sm font-semibold text-ink" data-testid="proprietario-resumo" {...tapar}>
              {d.resumo}
            </p>
          )}
          {d.fatos.length > 0 && (
            <ul className="mt-3 grid gap-2 text-sm text-ink" {...tapar}>
              {d.fatos.map((f) => (
                <li key={f.texto} className="flex items-start gap-2" data-testid={f.testid}>
                  <f.icone className="mt-1 h-4 w-4 shrink-0 text-sage" aria-hidden /> {f.texto}
                </li>
              ))}
            </ul>
          )}
          {d.bio && <p className="mt-4 text-sm leading-relaxed text-muted" data-testid="proprietario-bio">{d.bio}</p>}

          {(d.perfilHref || podeMensagem) && (
            <div className="mt-4 grid gap-2 sm:grid-cols-2" data-testid="proprietario-botoes">
              {d.perfilHref && (
                <Link href={d.perfilHref} data-testid="proprietario-perfil" className={buttonClasses({ variant: "secondary", size: "md", className: "w-full" })}>
                  Ver perfil completo
                </Link>
              )}
              {podeMensagem && (
                <button
                  type="button"
                  onClick={onMensagem}
                  className={buttonClasses({ variant: "secondary", size: "md", className: "w-full" })}
                >
                  <MessageSquare className="h-4 w-4" aria-hidden /> Enviar mensagem
                </button>
              )}
            </div>
          )}
          {exemplo && (
            <p role="status" data-testid="mensagem-demo" className="mt-3 rounded-xl bg-sage-100 p-3 text-sm text-ink" {...taparRegra}>
              Este é um anúncio de exemplo: aqui não há botão de mensagem. Nos anúncios reais, a conversa acontece
              pelo chat da Viva; telefone, e-mail e redes sociais nunca são trocados.
            </p>
          )}
        </div>
      </div>

      {/* Transparência do operador (sublocação autorizada) */}
      {property.ownershipType !== "own" && property.subleaseAuthorized && (
        <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-sage-100 px-3 py-2 text-xs font-medium text-forest" {...tapar}>
          <Handshake className="h-3.5 w-3.5" />
          {property.ownershipType === "managed"
            ? "Administrado por gestor em nome do proprietário"
            : "Operado por gestor profissional, com sublocação autorizada pelo proprietário"}
        </p>
      )}
    </section>
  );
}
