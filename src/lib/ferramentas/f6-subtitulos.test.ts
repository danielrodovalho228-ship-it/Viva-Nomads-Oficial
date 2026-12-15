/*
  Decisão do Gerente (14/12): nas páginas das ferramentas, o subtítulo é o do mockup de cada tela, e a descrição do
  cartão alinha-se por ele. Uma fonte: a `descricao` de cada ferramenta é a frase da tela (na forma sem números da
  conta). As telas cuja frase leva dados da conta (12 carteira, 5 ganhos, 4 impostos) passam a versão com os dados em
  `subtituloDaTela`; sem ela, vale a descrição. Fora das ferramentas, a frase de sempre.
  O que o texto regulado ou a verdade não deixam dizer fica de fora, como já estava nas telas (recibos: sem "na hora" e
  "enviado aos dois lados"; ganhos: o valor vai direto do morador, nunca "entra na Viva").
  Roda: node --test src/lib/ferramentas/f6-subtitulos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FERRAMENTAS_DONO, subtituloNaPagina, cabecalhoDaFerramenta } from "../../config/ferramentas-dono.ts";
import { CTX_ORCAMENTOS } from "./orcamentos-tela.ts";
import { CTX_DESEMPENHO } from "./desempenho-tela.ts";
import { CTX_MANUTENCAO } from "./manutencao-tela.ts";
import { CTX_PROGRAMADAS } from "./programadas-tela.ts";
import { CTX_RESPOSTAS } from "./respostas-tela.ts";
import { CTX_CONTRATOS } from "./contratos-tela.ts";
import { CTX_SEGURO } from "./paginas.ts";
import { SUBTITULO_FECHOS } from "../fechamento/verificacoes-do-fecho.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const desc = (id: string) => FERRAMENTAS_DONO.find((f) => f.id === id)!.descricao;

const DA_TELA: Record<string, string> = {
  simulador: "Os números da sua casa, com a taxa da Viva separada. Mexa nos valores e veja na hora.",
  mobilia: "A mesma conta que aparece no cadastro do imóvel, no passo da mobília. Aqui pode refazê-la quando quiser.",
  impostos: "A sua renda de aluguel, por mês, nos dois caminhos. Em estimativa.",
  ganhos: "O mês nas suas casas. O valor vai direto do morador para você; a Viva não recebe o aluguel.",
  agenda: "Verde: visitas e vistorias. Azul: dias ocupados. Ponto vermelho: precisa da sua decisão.",
  recibos: "Cada pagamento confirmado gera o recibo de aluguel, com os dados fiscais da sua conta. Um por pagamento, guardado aqui.",
  resumo: "O mês fechado nas suas casas. É daqui que sai o relatório do ano para o seu contador.",
  comparar: "A sua parte por mês em cada casa, nos últimos 6 meses.",
  "preco-justo": "O selo de cada casa, com a validade. O selo só existe enquanto a Viva for a mais barata para a mesma casa e o mesmo período.",
  carteira: "As suas casas juntas: ocupação, receita e vencimentos, num sítio só.",
  desempenho: CTX_DESEMPENHO,
  orcamentos: CTX_ORCAMENTOS,
  fechamento: SUBTITULO_FECHOS,
  contratos: CTX_CONTRATOS,
  garantias: "O que guarda cada contrato: a caução ou o seguro-fiança, sem surpresas.",
  verificacao: "Documento e prova de vida, para fechar com quem é quem diz ser.",
  solicitacoes: CTX_MANUTENCAO,
  "seguro-incendio": CTX_SEGURO,
  respostas: CTX_RESPOSTAS,
  "mensagens-programadas": CTX_PROGRAMADAS,
};

test("S1: a descrição de cada cartão é a frase da tela do mockup (as constantes das telas são as mesmas)", () => {
  for (const [id, frase] of Object.entries(DA_TELA)) assert.equal(desc(id), frase, id);
  assert.equal(CTX_ORCAMENTOS, "As propostas numeradas que você montou e enviou, com o estado de cada uma.");
  for (const f of FERRAMENTAS_DONO) assert.doesNotMatch(f.descricao, /entra na Viva|guardad[ao] na Viva/i, f.id);
});

test("S2: na página da ferramenta, a frase da tela (com os dados, se a página os tem); fora, a de sempre", () => {
  const carteira = "/dashboard/carteira";
  assert.equal(subtituloNaPagina(carteira, { padrao: "antiga" }), DA_TELA.carteira);
  assert.equal(subtituloNaPagina(carteira, { padrao: "antiga", daTela: "As suas 3 casas juntas: x" }), "As suas 3 casas juntas: x");
  assert.equal(subtituloNaPagina("/dashboard/garantias", { padrao: "a da Caução", daTela: "ignorada" }), "a da Caução");
  assert.equal(subtituloNaPagina("/dashboard/garantias", {}), undefined);
  assert.equal(cabecalhoDaFerramenta("/dashboard/ferramentas/orcamentos")?.finalidade, CTX_ORCAMENTOS);
});

test("S3: o PageTitle passa as duas frases; carteira, ganhos e impostos passam a versão com os dados", () => {
  const n = ler("src/components/dashboard/nome-da-pagina.tsx");
  assert.match(n, /subtituloNaPagina\(pathname \?\? "", \{ padrao, daTela \}\)/);
  const p = ler("src/components/dashboard/primitives.tsx");
  assert.match(p, /<FinalidadeDaPagina padrao=\{subtitle\} daTela=\{subtituloDaTela\} \/>/);
  assert.match(ler("src/app/(dashboard)/dashboard/carteira/carteira-client.tsx"), /subtituloDaTela=\{subtituloDaCarteira\(m\.ativos\)\}/);
  assert.match(ler("src/app/(dashboard)/dashboard/ganhos/page.tsx"), /subtituloDaTela=\{doMes \? subtituloDoMes\(doMes\.mes, doMes\.casas\.length\) : undefined\}/);
  assert.match(ler("src/app/(dashboard)/dashboard/tributacao/impostos-client.tsx"), /subtituloDaTela=\{pronto && doAnuncio \? /);
});
