/*
  E1436 (fatia central) — o bloco "Nível do seu anúncio" do Passo 4, nos textos do mockup e1436-cadastro-completo (Etapa 4).
  PURO: recebe o que nivelDoImovel / nivelAgoraEFalta já calculam (a regra do nível não muda aqui — o nível é o da área
  mais fraca) e devolve as frases da tela: o porquê, "Como chegar ao …" numerado, a linha do Premium e área a área.
  Roda: node --test src/lib/anuncio/e1436-fatia-central.test.ts
*/
import {
  AREAS,
  ITENS_NIVEL,
  ROTULO_AREA,
  ROTULO_NIVEL,
  type Area,
  type ItemNivel,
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
  /** false = nenhuma medição da internet ainda: a área diz "por medir" (mockup). Omitido: mostra o nível. */
  internetMedida?: boolean;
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

const CONTRACAO: Record<string, string> = { o: "do", a: "da", os: "dos", as: "das" };

/** "a mesa e a cadeira de trabalho" → "da mesa e da cadeira de trabalho": "de" com cada artigo (mockup, Etapa 4). */
export function comDe(t: string): string {
  if (!/^(o|a|os|as) /.test(t)) return `de ${t}`;
  return t
    .replace(/^(o|a|os|as) /, (_, art: string) => `${CONTRACAO[art]} `)
    .replace(/ e (o|a|os|as) /g, (_, art: string) => ` e ${CONTRACAO[art]} `);
}

/** O que a foto do item mostra, com o artigo (config/niveis.ts); sem ele, o rótulo em minúscula. */
const fotoDe = (chave: string, rotulo: string) =>
  (ITENS_NIVEL as readonly ItemNivel[]).find((i) => i.chave === chave)?.fotoDe ?? rotulo.toLowerCase();

const rotuloNivel = (n: NivelOuAdequacao) =>
  n === "em_adequacao" ? "abaixo do Essencial" : ROTULO_NIVEL[n];

export function resumoDoNivelPasso4(e: EntradaResumoPasso4): ResumoNivelPasso4 {
  const alvo = e.proximo && e.proximo !== "essencial" ? e.proximo : null;
  const fotosDaArea = (a: Area) => (alvo ? (e.falta.find((g) => g.area === a)?.itens ?? []).filter((i) => i.prova === "foto") : []);
  // Área a área (mockup, Etapa 4): a área que trava diz que foto falta ("de trabalho" sai — a área já o diz), a internet
  // sem medição diz "por medir" e o ruído diz de onde vem.
  const areas = AREAS.map((a) => {
    if (a === "internet" && e.internetMedida === false)
      return { area: a, texto: "Internet: por medir. A medição é feita no imóvel, pelo celular" };
    let texto = `${ROTULO_AREA[a]}: ${rotuloNivel(e.porArea[a])}`;
    if (a === "ruido") texto += ", pelas perguntas do endereço";
    const fotos = fotosDaArea(a).map((i) => comDe(fotoDe(i.chave, i.rotulo).replace(new RegExp(` de ${minuscula(a)}$`), "")));
    if (fotos.length > 0) texto += `. Sem ${fotos.length === 1 ? "a foto" : "as fotos"} ${listaPt(fotos)}, esta área não sobe`;
    return { area: a, texto };
  });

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

  const comoChegar: string[] = [];
  if (alvo) {
    for (const g of e.falta)
      for (const i of g.itens) {
        const passo =
          i.prova === "foto"
            ? `Tire a foto ${comDe(fotoDe(i.chave, i.rotulo))}, no imóvel, pelo celular.`
            : i.prova === "medida"
              ? "Meça a internet no imóvel, pelo celular, para a área de internet entrar na conta."
              : "Responda às perguntas do ruído do endereço.";
        if (!comoChegar.includes(passo)) comoChegar.push(passo);
      }
    // "É o único item que falta." quando só uma foto falta (mockup, Etapa 4); a medição e o ruído não são fotos a tirar.
    const fotos = comoChegar.filter((p) => p.startsWith("Tire a foto "));
    if (fotos.length === 1) comoChegar[comoChegar.indexOf(fotos[0])] = `${fotos[0]} É o único item que falta.`;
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
