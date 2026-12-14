# Especificação: divisão na origem no Asaas e as três formas da caução

**Estado:** proposta para a pauta (13/12/2026). **Sem código.** Nada disto entra no produto antes do CNPJ e dos pareceres jurídico e contábil. O modelo atual não muda: o aluguel vai direto ao proprietário, a taxa é cobrada por contrato fechado (faixas 12/10/8/6 de `src/lib/cobranca/regra.ts`) e "A Viva não segura dinheiro" (`src/config/dinheiro.ts`).

## 1. A divisão na origem (Asaas)

- **O pagamento.** O morador paga **uma vez** por cobrança, numa conta Asaas única. No momento da liquidação, o Asaas divide o valor:
  - a **percentagem da Viva** (a da faixa da carteira do proprietário) vai para a conta da Viva;
  - o **restante** vai para a **subconta do proprietário**, aberta em nome dele (CPF ou CNPJ) e ligada à conta da Viva.
- **A taxa passa a ser cobrada em cada pagamento,** e não uma vez por contrato fechado. Isto muda o momento e a base de cálculo da receita.
- **Pré-requisitos (fora do código):** o CNPJ da Viva; uma subconta por proprietário, com a verificação do Asaas; e o parecer sobre se a Viva passa a "segurar dinheiro", porque deixa de valer a frase `FRASE_NAO_SEGURA_DINHEIRO`.
- **Pontos a decidir:**
  - quem paga a tarifa do Asaas (sai da parte da Viva ou do total?);
  - o que acontece no estorno ou no chargeback: a divisão é desfeita na mesma proporção?;
  - se a nota fiscal de serviço da Viva sai sobre a percentagem de cada pagamento.

## 2. As três formas da caução e o acerto que já existe

O acerto atual não muda, só a origem do valor. Ele vive em `caucao_acertos` e `caucao_descontos` (migração 0036), com a máquina do E1248 e o parecer, a resposta e a disputa do E1261 (migrações 0371 a 0375):
- **estados:** `aguardando_confirmacao`, `devolvida_integral`, `desconto_confirmado`, `desconto_contestado`;
- **prazo de resposta do morador:** 5×24 h a contar do aviso;
- **contestação:** com motivo; a máquina regista a decisão da Central (`central_decisao`), mas o produto diz ao morador que "A Viva não decide a disputa" (`TEXTO_VIVA_NAO_DECIDE`). O parecer jurídico decide qual das duas vale (pauta, item 77);
- **desconto:** só com o item de dano provado (vistoria de entrada contra a de saída, com fotos no dossiê).

Para cada forma: **quem detém o valor durante a estadia, o que dispara a libertação, e como entra o desconto do dano provado.**

| | Forma 1: título de capitalização | Forma 2: poupança vinculada | Forma 3: saldo retido no Asaas |
|---|---|---|---|
| **Quem detém o valor** | A sociedade de capitalização. O título está **em nome do morador**, com o **proprietário como beneficiário** da caução. | O banco. A conta de poupança está **em nome do morador**, vinculada ao contrato (o levantamento depende do acerto). | O Asaas. O valor fica **retido** na conta Asaas (da Viva ou da subconta, a decidir pelo parecer) até a saída se resolver. |
| **O que dispara a libertação** | O acerto chega a um estado final: `devolvida_integral`, ou `desconto_confirmado` (pelo morador, por falta de resposta no prazo, ou pela Central). A Viva emite o termo do acerto; o resgate ou a cessão do título segue esse termo. | O mesmo estado final do acerto. O termo do acerto é a instrução de levantamento: o saldo vai para o morador, menos o desconto, que vai para o proprietário. | O mesmo estado final. O Asaas transfere a devolução para o morador e o desconto para a subconta do proprietário. É a única forma em que a libertação pode ser automática pela API. |
| **Como entra o desconto do dano provado** | O valor de `caucao_descontos` confirmado vai para o proprietário por resgate parcial ou indemnização do título. O restante volta ao morador no resgate. | O valor confirmado sai da poupança para o proprietário; o restante e o rendimento ficam com o morador. | O valor confirmado é transferido para a subconta do proprietário; o restante é estornado ou transferido para o morador. |
| **Se houver contestação** | O título fica parado até a decisão da Central (`central_decisao`). | O levantamento fica bloqueado até a decisão. | O valor continua retido até a decisão. |

**Regra comum às três formas:** só se desconta o dano **provado** (o item da vistoria de saída que não estava na de entrada, com prova). Nunca se desconta a taxa da Viva nem aluguel em atraso sem acerto próprio.

## 3. Perguntas para os pareceres

1. **Caução (jurídico):**
   - as três formas são garantias válidas da locação para estadias de 30 a 180 dias?;
   - na Forma 3, a retenção do saldo no Asaas faz a Viva depositária do valor do morador? Com que obrigações?
   - a Central pode decidir a contestação (`central_decisao`), ou a Viva só entrega o dossiê e oferece as saídas, como diz hoje `TEXTO_VIVA_NAO_DECIDE`?
2. **Receita (contábil):** com a divisão na origem, a receita da Viva é **só a percentagem**, ou o pagamento inteiro conta como receita com repasse ao proprietário? O mesmo vale para o saldo retido na Forma 3: é receita, passivo ou valor de terceiros?
