"use client";

import { Fragment } from "react";
import Link from "@/components/ui/link";
import type { ModoDoMenu } from "@/config/menu-por-papel";
import { linhasDoConvite, type SeletorDeModo } from "@/lib/menu-unico/menu-unico";
import { EST_SELETOR } from "@/lib/menu-unico/seletor-estilo";
import { colunasDaPilula, pesosDaPilula, pilulaCompacta, polegarDaPilula, type CelulaDaPilula } from "@/lib/menu-unico/pilula-do-seletor";

/**
 * E1487, emenda variante A (decisão do Daniel de 15/12): o seletor de modo DENTRO do menu único, logo abaixo do cartão do
 * perfil, com o desenho do mockup A (docs/mockups/troca-modo-morador-proprietario.html, bloco `.modo`): o rótulo "VOCÊ
 * ESTÁ COMO", a pílula com o polegar verde-escuro que desliza e a linha de apoio por baixo. O contorno tracejado e a
 * etiqueta NOVO do mockup são a marca de "coisa nova" dos mockups (combinado com o Daniel), não fazem parte da tela: o
 * contorno fica transparente (a geometria é a mesma) e a etiqueta não existe.
 *
 * O toque num papel chama `trocar` (a casca grava o papel, fecha o menu e abre o Início do modo, sem recarregar). A conta
 * sem imóvel vê "Anunciar meu imóvel": um link para o cadastro, que não muda o modo.
 */

/** A duração da troca no seletor (o polegar, as listas e a linha de apoio). A casca fecha o menu ao fim dela. */
export const DURACAO_TROCA_DE_MODO_MS = 450;
/** A curva do mockup (smoothstep, x²·(3−2x)): simétrica, lenta nas pontas. */
export const CURVA_TROCA_DE_MODO = "cubic-bezier(0.45, 0, 0.55, 1)";

// Os ícones do mockup A (I.casa e I.chave), traço a traço.
function Casa() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" className="size-4" aria-hidden>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5" />
    </svg>
  );
}
function Chave() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" className="size-4" aria-hidden>
      <circle cx="8" cy="15" r="4.5" />
      <path d="M11.5 11.5 20 3" />
      <path d="M16.5 6.5 19 9" />
    </svg>
  );
}
function Avaliador() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" className="size-4" aria-hidden>
      <path d="M7 3h7l4 4v14H7z" />
      <path d="M14 3v4h4" />
      <path d="m9.5 17.5 2 2 3.5-4" />
    </svg>
  );
}
const ICONES = { casa: Casa, chave: Chave, avaliador: Avaliador } as const;


export function SeletorDeModoDoMenu({
  seletor,
  trocar,
  ocupado,
  aoAnunciar,
}: {
  seletor: SeletorDeModo;
  trocar: (papel: ModoDoMenu) => void;
  /** Uma troca a caminho: os botões não respondem a um segundo toque. */
  ocupado?: boolean;
  /** O link do cadastro fecha o menu (como qualquer folha). */
  aoAnunciar?: () => void;
}) {
  // §44 regra 4: um papel só → sem pílula; fica a porta do cadastro, como link simples.
  if (!seletor.pilula) return seletor.anunciar ? <ConviteSemPilula anunciar={seletor.anunciar} aoAnunciar={aoAnunciar} /> : null;
  const vagas = seletor.opcoes.length + (seletor.anunciar ? 1 : 0);
  const indice = Math.max(0, seletor.opcoes.findIndex((o) => o.ativo));
  const ativo = seletor.opcoes[indice];
  // Item 31: com três células, as colunas pela largura de cada nome e o polegar pela mesma conta (nada corta nem encosta).
  const compacta = pilulaCompacta(vagas);
  const celulas: CelulaDaPilula[] = [
    ...seletor.opcoes.map((o) => ({ tipo: "opcao" as const, rotulo: o.rotulo })),
    ...(seletor.anunciar ? [{ tipo: "convite" as const, linhas: linhasDoConvite(seletor.anunciar.rotulo) }] : []),
  ];
  const pesos = pesosDaPilula(celulas);
  const movimento = { transitionDuration: `${DURACAO_TROCA_DE_MODO_MS}ms`, transitionTimingFunction: CURVA_TROCA_DE_MODO };
  return (
    <div
      className={EST_SELETOR.bloco}
      data-testid="mu-seletor-modo"
      data-modo={ativo?.papel}
    >
      <p className={EST_SELETOR.rotulo} id="mu-seletor-rotulo">
        Você está como
      </p>
      <div
        role="radiogroup"
        aria-labelledby="mu-seletor-rotulo"
        className={compacta ? EST_SELETOR.pilulaCompacta : EST_SELETOR.pilula}
        style={compacta ? { gridTemplateColumns: colunasDaPilula(pesos) } : undefined}
        data-testid="mu-seletor-pilula"
        data-compacta={compacta ? "sim" : undefined}
      >
        <div
          aria-hidden
          className={compacta ? EST_SELETOR.polegarCompacto : EST_SELETOR.polegar}
          style={
            compacta
              ? { ...polegarDaPilula(pesos, indice), ...movimento }
              : { width: `calc(${100 / vagas}% - ${8 / vagas}px)`, transform: `translateX(${indice * 100}%)`, ...movimento }
          }
          data-testid="mu-seletor-polegar"
        />
        {seletor.opcoes.map((o) => {
          const Icone = ICONES[o.icone];
          return (
            <button
              key={o.papel}
              type="button"
              role="radio"
              aria-checked={o.ativo}
              disabled={ocupado}
              onClick={() => !o.ativo && trocar(o.papel)}
              className={`${compacta ? EST_SELETOR.opcaoCompacta : EST_SELETOR.opcao} ${o.ativo ? EST_SELETOR.ativa : EST_SELETOR.outra}`}
              data-testid={`mu-seletor-${o.papel}`}
            >
              {/* Item 31: na pílula compacta (três papéis) o nome vai sem ícone — com ele, "Proprietário" não cabe. */}
              {!compacta && <Icone />}
              {o.rotulo}
              {/* E1487-A (o trio, ponto 3): há algo aguardando no papel inativo (a nota diz o quê, por baixo). */}
              {o.ponto && <span aria-hidden className={compacta ? EST_SELETOR.pontoCompacto : EST_SELETOR.ponto} data-testid={`mu-seletor-ponto-${o.papel}`} />}
            </button>
          );
        })}
        {seletor.anunciar && (
          <Link
            href={seletor.anunciar.href}
            onClick={aoAnunciar}
            className={`${EST_SELETOR.anunciar} ${EST_SELETOR.outra}`}
            data-testid="mu-seletor-anunciar"
          >
            {/* Sem ícone e em duas linhas ("Anunciar" / "meu imóvel"): numa linha o nome inteiro não deixa 8 px de folga
                ao polegar e à borda a 360 (Pista 4, SM-3). O mockup não desenha esta opção. */}
            {/* O espaço entre as linhas (texto só de espaço num flex: não se desenha) mantém o nome inteiro para o leitor de ecrã. */}
            {linhasDoConvite(seletor.anunciar.rotulo).map((l, i) => (
              <Fragment key={l}>
                {i > 0 && " "}
                <span className="block">{l}</span>
              </Fragment>
            ))}
          </Link>
        )}
      </div>
      <p className={EST_SELETOR.dica} data-testid="mu-seletor-dica" aria-live="polite">
        {seletor.dica}
      </p>
      {seletor.notas.map((n) => (
        <p key={n} className={EST_SELETOR.nota} data-testid="mu-seletor-nota">
          <span aria-hidden className={EST_SELETOR.pontoDaNota} />
          {n}
        </p>
      ))}
    </div>
  );
}

/** §44 regra 4: a conta de um papel só — sem pílula; o convite do cadastro sozinho, como link simples. */
function ConviteSemPilula({ anunciar, aoAnunciar }: { anunciar: { rotulo: string; href: string }; aoAnunciar?: () => void }) {
  return (
    <div className={EST_SELETOR.bloco} data-testid="mu-seletor-modo" data-pilula="nao">
      <Link href={anunciar.href} onClick={aoAnunciar} className={EST_SELETOR.anunciarSozinho} data-testid="mu-seletor-anunciar">
        {anunciar.rotulo}
      </Link>
    </div>
  );
}
