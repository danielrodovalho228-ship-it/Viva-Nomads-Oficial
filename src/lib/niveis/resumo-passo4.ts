/*
  E1436 (fatia central) — o bloco "Nível do seu anúncio" do Passo 4, nos textos do mockup e1436-cadastro-completo (Etapa 4).
  PURO: recebe o que nivelDoImovel / nivelAgoraEFalta já calculam (a regra do nível não muda aqui — o nível é o da área
  mais fraca) e devolve as frases da tela: o porquê, "Como chegar ao …" numerado, a linha do Premium e área a área.
  Roda: node --test src/lib/anuncio/e1436-fatia-central.test.ts
*/
import {
  AREAS,
  ROTULO_AREA,
  ROTULO_NIVEL,
  type Area,
  type Nivel,
  type NivelOuAdequacao,
  type ProvaItem,
} from "../../config/niveis.ts";

export interface EntradaResumoPasso4 {
  nivel: NivelOuAdequacao;
  proximo: Nivel | null;
  porArea: Record<Area, NivelOuAdequacao>;
  /** O que falta para o próximo nível, por área (nivelAgoraEFalta().falta). */
  falta: readonly {
    area: Area;
    itens: readonly { chave: string; rotulo: string; prova: ProvaItem }[];
  }[];
}

export interface ResumoNivelPasso4 {
  frase: string;
  comoChegarTitulo: string | null;
  comoChegar: string[];
  premium: string | null;
  areas: { area: Area; texto: string }[];
}

/** "o trabalho", "a sala": o artigo de cada área, para a frase de uma área só. */
const ARTIGO: Record<Area, "o" | "a"> = {
  sono: "o",
  clima: "o",
  banho: "o",
  cozinha: "a",
  sala: "a",
  trabalho: "o",
  internet: "a",
  lavanderia: "a",
  ruido: "o",
};

const minuscula = (a: Area) => ROTULO_AREA[a].toLowerCase();

/** "a, b e c". */
export function listaPt(itens: readonly string[]): string {
  if (itens.length <= 1) return itens.join("");
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

const rotuloNivel = (n: NivelOuAdequacao) =>
  n === "em_adequacao" ? "abaixo do Essencial" : ROTULO_NIVEL[n];

export function resumoDoNivelPasso4(e: EntradaResumoPasso4): ResumoNivelPasso4 {
  const areas = AREAS.map((a) => ({
    area: a,
    texto: `${ROTULO_AREA[a]}: ${rotuloNivel(e.porArea[a])}`,
  }));

  let frase: string;
  if (e.nivel === "em_adequacao") {
    frase =
      "Abaixo do Essencial: o anúncio não publica até as 12 declarações do padrão mínimo estarem confirmadas.";
  } else {
    const fracas = AREAS.filter((a) => e.porArea[a] === e.nivel);
    const todasIguais = AREAS.every((a) => e.porArea[a] === e.nivel);
    const porque =
      todasIguais || fracas.length === 0
        ? ""
        : fracas.length === 1
          ? `, por causa da área de ${minuscula(fracas[0])}`
          : `, por causa das áreas de ${listaPt(fracas.map(minuscula))}`;
    frase = `Hoje o seu anúncio está em ${ROTULO_NIVEL[e.nivel]}${porque}.`;
  }

  const alvo = e.proximo && e.proximo !== "essencial" ? e.proximo : null;
  const comoChegar: string[] = [];
  if (alvo) {
    for (const g of e.falta)
      for (const i of g.itens) {
        const passo =
          i.prova === "foto"
            ? `Tire a foto de ${i.rotulo.toLowerCase()}, no imóvel, pelo celular.`
            : i.prova === "medida"
              ? "Meça a internet no imóvel, pelo celular, para a área de internet entrar na conta."
              : "Responda às perguntas do ruído do endereço.";
        if (!comoChegar.includes(passo)) comoChegar.push(passo);
      }
  }

  const abaixo = AREAS.filter((a) => e.porArea[a] !== "premium");
  const premium =
    e.nivel === "premium" || abaixo.length === 0
      ? null
      : abaixo.length === 1
        ? `Para o Premium, todas as áreas têm de estar em Premium. Hoje falta ${ARTIGO[abaixo[0]]} ${minuscula(abaixo[0])} subir.`
        : `Para o Premium, todas as áreas têm de estar em Premium. Hoje faltam ${listaPt(abaixo.map(minuscula))} subirem.`;

  return {
    frase,
    comoChegarTitulo: alvo ? `Como chegar ao ${ROTULO_NIVEL[alvo]}` : null,
    comoChegar,
    premium,
    areas,
  };
}
