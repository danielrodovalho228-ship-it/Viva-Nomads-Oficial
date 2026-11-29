/*
  E1261 PR 4 — os textos do simulador de reembolso com a chave dos prazos ligada (lote 34: a saída 2 aprovada, "fica só como
  simulação, com uma frase que o diga"; PRONTIDAO-E1261-PR4-v4, secção 6). São do coordenador, letra a letra; a trava é
  src/lib/caucao/e1261-simulador-textos.test.ts. Quando aparece cada um (lote 37): o subtítulo e a faixa, sempre; o corpo, só
  com a chave ligada.
*/

/** A faixa do fluxo de exemplo (modo demonstração). */
export const FAIXA_DO_EXEMPLO = "Exemplo com valores inventados. A conta de verdade é feita no contrato, item a item, e depende da resposta do morador a cada desconto.";

/** O subtítulo da tela real. */
export const SUBTITULO_DA_TELA_REAL = "Como a devolução da caução é calculada.";

/** O corpo da tela real (lote 40: a frase do pagamento, que o corpo de hoje tem, volta ao fim). */
export const CORPO_DA_TELA_REAL =
  "Ao fim da locação, o proprietário compara o imóvel com as fotos da conferência de entrada e dá o parecer: sem desconto, ou com cada desconto e a sua prova. Desgaste natural nunca desconta. O morador aceita ou contesta cada desconto. Sem parecer no prazo, a caução fica liberada por inteiro. A devolução pode sair em partes: cada parte confirmada gera um termo, e o último encerra a caução. O pagamento é feito pelo locador; a plataforma nunca movimenta o valor.";
