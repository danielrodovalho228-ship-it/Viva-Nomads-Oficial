/*
  Fatia 4 da página nova do anúncio: os blocos da medida por bloco (decisão do coordenador, 18/12, opção A). PURO.
  Cada bloco tem o mesmo id na página (o atributo data-bloco) e na referência do mockup (um seletor, ou o cartão pelo
  título da secção). A t9613 regista as caixas dos blocos da referência em referencia-<largura>.json; a t9612 mede-os.
*/
import type { TipoDeZona } from "./fidelidade-por-bloco";

export type Largura = 390 | 1280;

/**
 * Onde está o bloco no mockup: um seletor dentro da raiz (se achar vários elementos, mede-se a caixa que os junta), ou o
 * .card cujo título (.sec) começa por este texto.
 */
export type NoMockup = { seletor: string } | { cartao: string };

export interface DefinicaoDeBloco {
  id: string;
  mockup: NoMockup;
  /** O bloco inteiro é moldura (tapado e fora das medidas de píxeis, de estrutura e do arranjo); não existe na página. */
  moldura?: string;
  /** O seletor na página, quando não é [data-bloco="id"] (a barra de baixo é um componente partilhado). */
  pagina?: string;
}

/** O seletor do bloco na página; vários elementos com o mesmo data-bloco medem-se pela caixa que os junta. */
export function seletorNaPagina(b: DefinicaoDeBloco): string {
  return b.pagina ?? `[data-bloco="${b.id}"]`;
}

const CARTOES: readonly DefinicaoDeBloco[] = [
  { id: "sobre", mockup: { cartao: "Sobre o imóvel" } },
  { id: "destaques", mockup: { cartao: "Destaques" } },
  { id: "localizacao", mockup: { cartao: "Localização" } },
  { id: "perto", mockup: { cartao: "O que tem por perto" } },
  { id: "caminho", mockup: { cartao: "Ver o caminho para morar" } },
  { id: "disponibilidade", mockup: { cartao: "Disponibilidade" } },
  { id: "incluso", mockup: { cartao: "O imóvel e o que está incluso" } },
  { id: "trabalho", mockup: { cartao: "Espaço de trabalho" } },
  { id: "regras", mockup: { cartao: "Regras da estadia" } },
  { id: "bom-saber", mockup: { cartao: "Bom saber" } },
  { id: "nivel", mockup: { cartao: "Nível Essencial" } },
  { id: "privacidade", mockup: { cartao: "Privacidade" } },
  { id: "avaliacoes", mockup: { cartao: "Avaliações" } },
];

/** O cabeçalho é comum a todas as páginas e não é do anúncio: tapa-se como moldura (resposta do coordenador). */
const CABECALHO: DefinicaoDeBloco = { id: "cabecalho", mockup: { seletor: ".hd" }, moldura: "cabeçalho comum a todas as páginas, com linha de conformidade própria" };

/** Os blocos de cada largura, pela ordem do mockup. */
export const BLOCOS: Record<Largura, readonly DefinicaoDeBloco[]> = {
  390: [
    CABECALHO,
    { id: "faixa", mockup: { seletor: ".banner" } },
    { id: "galeria", mockup: { seletor: ".gal" } },
    { id: "cabeca", mockup: { seletor: ".ttl" } },
    ...CARTOES,
    { id: "proprietario", mockup: { cartao: "Sobre o proprietário" } },
    { id: "outros", mockup: { cartao: "Outros imóveis em" } },
    { id: "barra", mockup: { seletor: ".bb" }, pagina: '[data-testid="barra-fixa-imovel"]' },
  ],
  1280: [
    CABECALHO,
    { id: "faixa", mockup: { seletor: ".banner" } },
    { id: "cabeca", mockup: { seletor: ".wrap > .ttl, .wrap > .meta, .wrap > .pills" } },
    { id: "galeria", mockup: { seletor: ".gal" } },
    ...CARTOES,
    { id: "preco", mockup: { seletor: ".price" } },
    { id: "proprietario", mockup: { cartao: "Sobre o proprietário" } },
    { id: "outros", mockup: { cartao: "Outros imóveis em" } },
  ],
};

export interface RazaoDeZona {
  bloco: string;
  tipo: TipoDeZona;
  razao: string;
}

/**
 * As notas de desenho (tipo 3): texto do designer escrito como se fosse página. Na referência tapa-se o elemento de
 * texto que contém o trecho; a lista vai para quem desenha os mockups. Só entram as que não deixam dúvida.
 */
export const NOTAS_DE_DESENHO: readonly (RazaoDeZona & { trecho: string; larguras: readonly Largura[] })[] = [
  { bloco: "regras", tipo: "nota", trecho: "Acaba a contradição", razao: "explica a melhoria do mockup, não é texto da página", larguras: [390, 1280] },
  { bloco: "bom-saber", tipo: "nota", trecho: "Fechado, cada tema resume-se", razao: "descreve o comportamento e as outras telas do mockup", larguras: [390] },
  { bloco: "nivel", tipo: "nota", trecho: "Fechado, o bloco fica curto", razao: "descreve o comportamento e as outras telas do mockup", larguras: [390] },
  { bloco: "incluso", tipo: "nota", trecho: "A lista completa abre aqui", razao: "comenta o tamanho da lista num imóvel completo", larguras: [390, 1280] },
  { bloco: "perto", tipo: "nota", trecho: "Neste imóvel é só isto", razao: "remete para a página e explica a regra do mockup", larguras: [1280] },
  { bloco: "trabalho", tipo: "nota", trecho: "Mesa, cadeira e silêncio são exemplo", razao: "diz que o conteúdo do cartão é exemplo", larguras: [390, 1280] },
  { bloco: "cabeca", tipo: "nota", trecho: "A divisão é exemplo neste anúncio", razao: "diz que a divisão dos custos é exemplo; partilha o parágrafo com texto da página, que fica tapado com ela", larguras: [390] },
  { bloco: "preco", tipo: "nota", trecho: "A divisão é exemplo neste anúncio", razao: "diz que a divisão dos custos é exemplo; partilha o parágrafo com texto da página, que fica tapado com ela", larguras: [1280] },
  { bloco: "outros", tipo: "nota", trecho: "Cartões de exemplo", razao: "diz que os cartões do mockup são de exemplo", larguras: [390, 1280] },
];

/**
 * As zonas de dados (tipo 1) e de regra (tipo 2) da referência: o que o mockup mostra com números de ilustração ou contra
 * uma regra decidida. Tapa-se o elemento de texto que contém o trecho, procurado só dentro do seu bloco; com linha: true,
 * tapa-se a linha inteira (o pai: o rótulo e o valor). Grupo 1 (topo da 390): a cabeça com os custos.
 */
export const ZONAS_DA_REFERENCIA: readonly (RazaoDeZona & { trecho: string; linha?: boolean; larguras: readonly Largura[] })[] = [
  { bloco: "cabeca", tipo: "regra", trecho: "4,5", razao: "a média só aparece a partir de 5 avaliações; o exemplo tem 2", larguras: [390] },
  { bloco: "cabeca", tipo: "dados", trecho: "Aluguel", linha: true, razao: "a divisão do mês do mockup é ilustração; a da página vem do cadastro (composicaoDeCustos)", larguras: [390] },
  { bloco: "cabeca", tipo: "dados", trecho: "Condomínio", linha: true, razao: "a divisão do mês do mockup é ilustração; a da página vem do cadastro (composicaoDeCustos)", larguras: [390] },
  { bloco: "cabeca", tipo: "dados", trecho: "Contas (valor fixo por mês)", linha: true, razao: "a divisão do mês do mockup é ilustração; a da página vem do cadastro (composicaoDeCustos)", larguras: [390] },
  { bloco: "cabeca", tipo: "dados", trecho: "Limpeza de preparo", linha: true, razao: "as limpezas únicas do mockup são ilustração; as da página vêm do cadastro", larguras: [390] },
  { bloco: "cabeca", tipo: "regra", trecho: "Caução (devolvida na saída)", linha: true, razao: "a caução segue a REGRA_CAUCAO, não um valor", larguras: [390] },
  { bloco: "destaques", tipo: "dados", trecho: "Quintal amplo", razao: "os destaques do mockup são ilustração; os da página vêm do cadastro (destaquesDoImovel)", larguras: [390] },
  { bloco: "destaques", tipo: "dados", trecho: "Vaga de garagem", razao: "os destaques do mockup são ilustração; os da página vêm do cadastro (destaquesDoImovel)", larguras: [390] },
  { bloco: "destaques", tipo: "dados", trecho: "Ar-condicionado", razao: "os destaques do mockup são ilustração; os da página vêm do cadastro (destaquesDoImovel)", larguras: [390] },
  { bloco: "localizacao", tipo: "dados", trecho: "Tibery, Uberlândia (MG)", razao: "o lugar vem do cadastro (bairro e cidade), sem a UF", larguras: [390] },
  { bloco: "caminho", tipo: "regra", trecho: "Envie o pedido", razao: "os passos do mockup são outros; os da página vêm de PASSOS_MORADOR (E530)", larguras: [390] },
  { bloco: "caminho", tipo: "regra", trecho: "combinam os detalhes", razao: "os passos do mockup são outros; os da página vêm de PASSOS_MORADOR (E530)", larguras: [390] },
  { bloco: "caminho", tipo: "regra", trecho: "Assinem o contrato", razao: "os passos do mockup são outros; os da página vêm de PASSOS_MORADOR (E530)", larguras: [390] },
  { bloco: "caminho", tipo: "regra", trecho: "Receba as chaves", razao: "os passos do mockup são outros; os da página vêm de PASSOS_MORADOR (E530)", larguras: [390] },
  { bloco: "cabeca", tipo: "regra", trecho: "Guardada na Viva durante a estadia", razao: "a caução segue a REGRA_CAUCAO; a página não afirma onde fica guardada", larguras: [390] },
  { bloco: "incluso", tipo: "dados", trecho: "Mobiliada e equipada", razao: "as comodidades do mockup são ilustração; as da página vêm do cadastro (comodidades)", larguras: [390] },
  { bloco: "incluso", tipo: "dados", trecho: "Máquina de lavar e secar", razao: "as comodidades do mockup são ilustração; as da página vêm do cadastro (comodidades)", larguras: [390] },
  { bloco: "incluso", tipo: "dados", trecho: "Cozinha equipada", razao: "as comodidades do mockup são ilustração; as da página vêm do cadastro (comodidades)", larguras: [390] },
  { bloco: "incluso", tipo: "dados", trecho: "Ar-condicionado", razao: "as comodidades do mockup são ilustração; as da página vêm do cadastro (comodidades)", larguras: [390] },
  { bloco: "incluso", tipo: "dados", trecho: "Churrasqueira e quintal", razao: "as comodidades do mockup são ilustração; as da página vêm do cadastro (comodidades)", larguras: [390] },
  { bloco: "incluso", tipo: "dados", trecho: "Ver tudo o que tem", linha: true, razao: "o botão só aparece quando a lista passa das principais (LIMITE_PRINCIPAIS); a do exemplo não passa", larguras: [390] },
  { bloco: "incluso", tipo: "dados", trecho: "Lava-louças · TV", razao: "o que não tem vem do cadastro (comodidadesQueNaoTem), não da ilustração do mockup", larguras: [390] },
  { bloco: "trabalho", tipo: "dados", trecho: "Internet de 100 Mbps", linha: true, razao: "os itens de trabalho do mockup são exemplo (a nota do cartão o diz); os da página vêm do cadastro", larguras: [390] },
  { bloco: "trabalho", tipo: "dados", trecho: "Mesa de trabalho dedicada", linha: true, razao: "os itens de trabalho do mockup são exemplo (a nota do cartão o diz); os da página vêm do cadastro", larguras: [390] },
  { bloco: "trabalho", tipo: "dados", trecho: "Cadeira confortável", linha: true, razao: "os itens de trabalho do mockup são exemplo (a nota do cartão o diz); os da página vêm do cadastro", larguras: [390] },
  { bloco: "trabalho", tipo: "dados", trecho: "Silêncio para trabalhar", linha: true, razao: "os itens de trabalho do mockup são exemplo (a nota do cartão o diz); os da página vêm do cadastro", larguras: [390] },
  { bloco: "regras", tipo: "dados", trecho: "Duração", linha: true, razao: "as regras do mockup são ilustração; as da página vêm do cadastro (regrasDaEstadia)", larguras: [390] },
  { bloco: "regras", tipo: "dados", trecho: "Pets", linha: true, razao: "as regras do mockup são ilustração; as da página vêm do cadastro (regrasDaEstadia)", larguras: [390] },
  { bloco: "regras", tipo: "dados", trecho: "Crianças", linha: true, razao: "as regras do mockup são ilustração; as da página vêm do cadastro (regrasDaEstadia)", larguras: [390] },
  { bloco: "regras", tipo: "dados", trecho: "Silêncio", linha: true, razao: "as regras do mockup são ilustração; as da página vêm do cadastro (regrasDaEstadia)", larguras: [390] },
  { bloco: "bom-saber", tipo: "regra", trecho: "O pagamento é feito dentro da Viva", razao: "a Viva não toca no dinheiro do aluguel: o valor do mês vai direto ao proprietário", larguras: [390] },
  { bloco: "bom-saber", tipo: "regra", trecho: "Urgente: resposta em até 4 h", razao: "o resumo da manutenção vem dos prazos da casa, com as três etapas; o mockup encurta-o", larguras: [390] },
  { bloco: "privacidade", tipo: "dados", trecho: "Sem câmeras no interior", razao: "as linhas de privacidade do mockup são exemplo; as da página vêm do que o anunciante declarou (linhasPrivacidadePublica)", larguras: [390] },
  { bloco: "privacidade", tipo: "dados", trecho: "Câmeras externas: portaria do condomínio", razao: "as linhas de privacidade do mockup são exemplo; as da página vêm do que o anunciante declarou (linhasPrivacidadePublica)", larguras: [390] },
  { bloco: "privacidade", tipo: "dados", trecho: "Acesso: chave", razao: "as linhas de privacidade do mockup são exemplo; as da página vêm do que o anunciante declarou (linhasPrivacidadePublica)", larguras: [390] },
  { bloco: "avaliacoes", tipo: "dados", trecho: "mar. 2026", razao: "as avaliações do mockup são ilustração; as da página vêm do exemplo (exemplo-proprietarios), com o nome, a data e a estadia num cabeçalho à parte", larguras: [390] },
  { bloco: "avaliacoes", tipo: "dados", trecho: "Que bom que a mudança", razao: "as avaliações do mockup são ilustração; as da página vêm do exemplo (exemplo-proprietarios), com o nome, a data e a estadia num cabeçalho à parte", larguras: [390] },
  { bloco: "avaliacoes", tipo: "dados", trecho: "out. 2025", razao: "as avaliações do mockup são ilustração; as da página vêm do exemplo (exemplo-proprietarios), com o nome, a data e a estadia num cabeçalho à parte", larguras: [390] },
  { bloco: "avaliacoes", tipo: "regra", trecho: "Ver todas as avaliações", linha: true, razao: "com duas avaliações não há outras para abrir: «Ver todas as avaliações» só aparece com mais de duas (maisRecentesPrimeiro)", larguras: [390] },
  { bloco: "avaliacoes", tipo: "regra", trecho: "Avaliações de estadias verificadas", razao: "a página diz como se avalia: «Escrever avaliação» fica desativado até uma estadia verificada", larguras: [390] },
  { bloco: "proprietario", tipo: "dados", trecho: "Uberlândia (MG)", razao: "o perfil do mockup é ilustração; o da página vem de proprietarioDoExemplo, no mesmo cartão da página de hoje", larguras: [390] },
  { bloco: "proprietario", tipo: "dados", trecho: "5 imóveis na Viva", razao: "o perfil do mockup é ilustração; o da página vem de proprietarioDoExemplo, no mesmo cartão da página de hoje", larguras: [390] },
  { bloco: "proprietario", tipo: "dados", trecho: "E-mail confirmado", razao: "o perfil do mockup é ilustração; o da página vem de proprietarioDoExemplo, no mesmo cartão da página de hoje", larguras: [390] },
  { bloco: "proprietario", tipo: "dados", trecho: "Tempo na Viva", razao: "o perfil do mockup é ilustração; o da página vem de proprietarioDoExemplo, no mesmo cartão da página de hoje", larguras: [390] },
  { bloco: "proprietario", tipo: "regra", trecho: "Fazer uma pergunta", linha: true, razao: "o exemplo não tem botão de mensagem; «Fazer uma pergunta» com a CAF é uma promessa nova do mockup, que fica nas Dúvidas", larguras: [390] },
  { bloco: "proprietario", tipo: "regra", trecho: "Só com sessão iniciada", razao: "o exemplo não tem botão de mensagem; «Fazer uma pergunta» com a CAF é uma promessa nova do mockup, que fica nas Dúvidas", larguras: [390] },
  { bloco: "outros", tipo: "dados", trecho: "Santa Mônica", linha: true, razao: "os cartões do mockup são exemplo; os da página vêm da busca (dados.similar), no mesmo cartão da busca", larguras: [390] },
  { bloco: "outros", tipo: "dados", trecho: "Tibery", linha: true, razao: "os cartões do mockup são exemplo; os da página vêm da busca (dados.similar), no mesmo cartão da busca", larguras: [390] },
  { bloco: "barra", tipo: "dados", trecho: "R$ 4.100/mês", razao: "o preço do mockup partilha a caixa com a frase do pedido; o da página vem do cadastro (barraFixaImovel)", larguras: [390] },
  { bloco: "barra", tipo: "regra", trecho: "Enviar o pedido", razao: "no anúncio de exemplo não se pede: a barra leva a faixa do exemplo e a saída para os imóveis reais (E694, E1294)", larguras: [390] },
  { bloco: "barra", tipo: "regra", trecho: "Pedir para morar", razao: "no anúncio de exemplo não se pede: a barra leva a faixa do exemplo e a saída para os imóveis reais (E694, E1294)", larguras: [390] },
];

/**
 * As zonas tapadas da PÁGINA (data-fidelidade="tapar"), com o tipo e a razão: os componentes usam estas razões, e a
 * trava confere que cada uma está no LEIA-ME. Grupo 1 (topo da 390).
 */
export const RAZOES_DA_PAGINA = {
  fotos: { tipo: "dados", razao: "as fotos do exemplo; as reais vêm das peças da Code 7 (#4856)" },
  divisaoDoMes: { tipo: "dados", razao: "a divisão do mês vem do cadastro (composicaoDeCustos), não da ilustração do mockup" },
  limpezas: { tipo: "dados", razao: "as limpezas únicas vêm do cadastro, não da ilustração do mockup" },
  contas: { tipo: "dados", razao: "as contas medidas à parte são dado do cadastro, que o mockup não tem" },
  caucao: { tipo: "regra", razao: "a caução segue a REGRA_CAUCAO, não um valor" },
  nota: { tipo: "nota", razao: "par da nota de desenho do mockup, que partilha o parágrafo" },
  destaques: { tipo: "dados", razao: "os destaques vêm do cadastro (destaquesDoImovel), não da ilustração do mockup" },
  local: { tipo: "dados", razao: "o lugar vem do cadastro (bairro e cidade), sem a UF do mockup" },
  caminho: { tipo: "regra", razao: "os passos vêm de PASSOS_MORADOR, a mesma fonte do Como funciona, com o link do passo a passo (E530)" },
  incluso: { tipo: "dados", razao: "o que tem e o que não tem vêm do cadastro (comodidades), não da ilustração do mockup" },
  trabalho: { tipo: "dados", razao: "a internet, os itens de trabalho e os espaços na região vêm do cadastro; os do mockup são exemplo" },
  regras: { tipo: "dados", razao: "as regras vêm do cadastro (regrasDaEstadia), uma vez só" },
  bomSaber: { tipo: "regra", razao: "os resumos da caução e da manutenção seguem as regras da casa: a Viva não toca no dinheiro do aluguel, e a manutenção tem as três etapas (4 h, 24 h e 72 h)" },
  privacidade: { tipo: "dados", razao: "as linhas vêm do que o anunciante declarou (linhasPrivacidadePublica), não do exemplo do mockup" },
  avaliacoes: { tipo: "dados", razao: "as avaliações e a média vêm das avaliações do exemplo (exemplo-proprietarios), não da ilustração do mockup" },
  avaliacoesExemplo: { tipo: "regra", razao: "o anúncio de exemplo leva sempre o selo e o aviso (prompt 9), o «Como funcionam as avaliações» (61-A) e o «Escrever avaliação» desativado até uma estadia verificada" },
  proprietario: { tipo: "dados", razao: "o perfil (nome, cidade, nota, selos, tempo na Viva, números e quem opera) vem de proprietarioDoExemplo ou do perfil, não da ilustração do mockup" },
  proprietarioExemplo: { tipo: "regra", razao: "o exemplo leva o selo e o aviso e não tem botão de mensagem: nos reais a conversa é pelo chat da Viva; telefone, e-mail e redes sociais nunca são trocados" },
  outros: { tipo: "dados", razao: "os imóveis parecidos vêm da busca (dados.similar), no mesmo cartão da busca" },
  barra: { tipo: "dados", razao: "o preço do mês, o total da estadia mínima e o link da caução vêm do cadastro (barraFixaImovel)" },
  barraExemplo: { tipo: "regra", razao: "no anúncio de exemplo não se pede: a barra leva a faixa do exemplo e a saída para os imóveis reais (E694, E1294)" },
} as const satisfies Record<string, { tipo: TipoDeZona; razao: string }>;

/**
 * A cor do fundo de cada largura (o do ecrã do mockup a 390, o branco da página a 1280). Fora dos blocos, o fundo só
 * conta para a cobertura onde tem esta cor (coberturaComFundo): conteúdo sem bloco não passa por fundo.
 */
export const FUNDO: Record<Largura, readonly [number, number, number]> = { 390: [244, 247, 248], 1280: [255, 255, 255] };

/** Cerca 5: os blocos aprovados (≤ 0,5% por píxeis, ou pela estrutura acima de 25% tapado), presos pela t9612. */
export const BLOCOS_APROVADOS: Record<Largura, readonly string[]> = {
  // Grupo 1 (topo da 390): a faixa por píxeis; a galeria e a cabeça pela estrutura (lab 50279295807).
  // Grupo 2: Sobre, Destaques e Localização. Grupo 3 (início): o caminho. Grupo 4: incluso, trabalho e regras.
  // Grupo 5: Bom saber e Privacidade (o Nível espera a decisão do coordenador). Grupo 6: Avaliações, Proprietário,
  // Outros imóveis e a barra de baixo.
  390: ["faixa", "galeria", "cabeca", "sobre", "destaques", "localizacao", "caminho", "incluso", "trabalho", "regras", "bom-saber", "privacidade", "avaliacoes", "proprietario", "outros", "barra"],
  1280: [],
};
