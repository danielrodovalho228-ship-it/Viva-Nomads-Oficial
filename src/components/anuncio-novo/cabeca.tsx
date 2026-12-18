/*
  Página nova do anúncio, grupo 1 da fidelidade (topo da 390; medida por bloco, decisão do coordenador de 18/12). A
  cabeça como no mockup do celular: o título, a nota e o lugar, os factos, as pílulas e, só no celular, os custos e o
  tempo de resposta (a 1280 os custos estão na caixa do preço da coluna da direita). Componente de SERVIDOR.
  Nada novo: os números e os rótulos vêm de composicaoDeCustos (os do cadastro, pelas contas de sempre); a caução
  segue a REGRA_CAUCAO; a nota só a partir de 5 avaliações (textoNotaPublica); o nível de tituloNivel; o tempo de
  resposta de linhaRespostaJuntoAoPreco, só com dado real (o medido das conversas ou o do exemplo).
  As linhas que os dados ou uma regra mudam em relação ao mockup ficam marcadas data-fidelidade="tapar", com o tipo e
  a razão (cerca 3; a lista está no LEIA-ME de docs/capturas/anuncio-novo).
*/
import type { Property } from "@/lib/types";
import { EA } from "@/lib/anuncio/anuncio-novo-estilo";
import { REGRA_CAUCAO } from "@/lib/caucao-regra";
import { composicaoDeCustos, ROTULO_CAUCAO, ROTULO_TOTAL_MES } from "@/lib/anuncio/composicao-custos";
import { IconeRelogio } from "@/components/property/icones-desenho";
import { RAZOES_DA_PAGINA } from "@/lib/anuncio/blocos-do-anuncio";

const R = RAZOES_DA_PAGINA;

export function CabecaDoAnuncio({
  titulo,
  linhaDaNota,
  fatos,
  prontoParaMorar,
  nivel,
  property,
  resposta,
}: {
  titulo: string;
  linhaDaNota: string;
  fatos: string;
  prontoParaMorar: boolean;
  nivel: string | null;
  property: Property;
  resposta: string | null;
}) {
  return (
    <div className={EA.cabeca} data-bloco="cabeca">
      <h1 className={EA.titulo}>{titulo}</h1>
      <p className={EA.meta} data-testid="anuncio-novo-meta">
        {linhaDaNota}
      </p>
      <p className={EA.fatos}>{fatos}</p>
      {(prontoParaMorar || nivel) && (
        <div className={EA.pilulas} data-testid="anuncio-novo-pilulas">
          {prontoParaMorar && <span className={EA.pilulaVerde}>Pronto para Morar</span>}
          {nivel && <span className={EA.pilula}>{nivel}</span>}
        </div>
      )}
      <CustosDaCabeca property={property} />
      {resposta && (
        <p className={`${EA.resposta} ${EA.custos}`} data-testid="anuncio-novo-resposta">
          <IconeRelogio className={EA.respostaIcone} aria-hidden />
          {resposta}
        </p>
      )}
    </div>
  );
}

function Linha({ rotulo, valor, zona, testId }: { rotulo: string; valor: string; zona: (typeof R)[keyof typeof R]; testId?: string }) {
  return (
    <div className={EA.custoLinha} data-fidelidade="tapar" data-fidelidade-tipo={zona.tipo} data-fidelidade-razao={zona.razao} data-testid={testId}>
      <span className={EA.custoRotulo}>{rotulo}</span>
      <b className={EA.custoValor}>{valor}</b>
    </div>
  );
}

/** Os custos na ordem do mockup: o mês, o total do mês, o que é fora do mês, o total da estadia, a caução e a taxa. */
function CustosDaCabeca({ property }: { property: Property }) {
  if (!(Number.isFinite(property.monthlyPrice) && property.monthlyPrice > 0)) return null;
  const c = composicaoDeCustos(property);
  const foraDoMes = c.foraDoMes.filter((l) => l.chave !== "caucao");
  return (
    <div className={EA.custos} data-testid="anuncio-novo-custos">
      {c.mensais.map((l) => (
        <Linha key={l.chave} rotulo={l.rotulo} valor={l.valor} zona={R.divisaoDoMes} />
      ))}
      <div className={EA.custoPreco}>
        {c.totalMes}
        <small className={EA.custoPrecoRotulo}>{ROTULO_TOTAL_MES}</small>
      </div>
      {c.contasAParte && (
        <p className={EA.custoNota} data-fidelidade="tapar" data-fidelidade-tipo={R.contas.tipo} data-fidelidade-razao={R.contas.razao}>
          {c.contasAParte}
        </p>
      )}
      {foraDoMes.map((l) => (
        <Linha key={l.chave} rotulo={l.rotulo} valor={l.valor} zona={R.limpezas} />
      ))}
      <div className={EA.custoTotal}>
        {c.rotuloTotalEstadia}: <b className={EA.custoTotalValor}>{c.totalEstadia}</b>
      </div>
      {/* A caução: a linha do rótulo e, por baixo, a regra (no lugar do valor e da nota «Guardada na Viva» do mockup). */}
      <div data-fidelidade="tapar" data-fidelidade-tipo={R.caucao.tipo} data-fidelidade-razao={R.caucao.razao} data-testid="anuncio-novo-caucao-cabeca">
        <div className={EA.custoLinha}>
          <span className={EA.custoRotulo}>{ROTULO_CAUCAO}</span>
        </div>
        <p className={EA.custoNota}>{REGRA_CAUCAO}</p>
      </div>
      <div className={EA.custoLinha}>
        <span className={EA.custoRotulo}>{c.taxaViva.rotulo}</span>
        <b className={EA.custoValor}>{c.taxaViva.valor}</b>
      </div>
      <p className={EA.custoNotaFinal} data-fidelidade="tapar" data-fidelidade-tipo={R.nota.tipo} data-fidelidade-razao={R.nota.razao}>
        {c.nota}
      </p>
    </div>
  );
}
