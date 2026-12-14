# Pauta, item 77: custódia da caução. Anexo para o parecer jurídico

**Peça de pauta, sem código** (13/12/2026). Base técnica: `docs/especificacao-divisao-na-origem-e-caucao.md`. Nada entra no produto antes do CNPJ e deste parecer.

## A pergunta
Para estadias de 30 a 180 dias, qual destas três formas de guardar a caução do morador a Viva pode oferecer? A caução é de 50% do aluguel da estadia, no máximo três vezes o valor mensal (`REGRAS_CONTRATO` em `src/config/planos.ts`: 50% por bloco, teto de 3). Em cada forma, quem fica com o valor e com que obrigações?

## As três formas

| | Forma 1: título de capitalização ★ **recomendada** | Forma 2: poupança vinculada | Forma 3: saldo retido no Asaas |
|---|---|---|---|
| **Em nome de quem** | Do morador; o proprietário é o beneficiário. | Do morador, vinculada ao contrato. | Fica numa conta Asaas, da Viva ou da subconta do proprietário. |
| **Quem detém o valor na estadia** | A sociedade de capitalização. | O banco. | O Asaas, por ordem da Viva. |
| **A Viva toca no dinheiro?** | Não. | Não. | **Sim**: a Viva dá a ordem de retenção e de libertação. |
| **Libertação** | Resgate ou cessão, conforme o termo do acerto. | Levantamento, conforme o termo do acerto. | Transferência pela API, conforme o termo do acerto. |
| **Ponto a confirmar** | Se o título é garantia admitida para esta locação. | Se a vinculação é aceite pelo banco. | Se a Viva passa a ser depositária, e com que obrigações. |

**Porque a Forma 1 é a recomendada:** o valor nunca passa pela Viva nem por uma conta que a Viva controle, por isso a regra da casa, "A Viva não segura dinheiro", continua verdadeira. A recomendação é técnica e depende deste parecer. Se o título não for garantia admitida, a alternativa é a Forma 2, pela mesma razão. A Forma 3 só entra se o parecer aceitar a Viva como depositária.

## A regra da devolução (a mesma nas três formas)
1. **Parecer do proprietário:** até **7 dias corridos** depois do check-out. Se o proprietário ficar em silêncio, a devolução é **integral**.
2. **Desconto só do dano provado:** o item da vistoria de saída que não estava na vistoria de entrada, com prova (fotos e laudo). Nunca se desconta a taxa da Viva nem aluguel sem acerto próprio.
3. **Resposta do morador:** **5 dias** para aceitar ou contestar, item a item. Se não responder, o desconto fica confirmado.
4. **Contestação:** a máquina da caução regista uma decisão da Central, com motivo escrito (`central_decisao`). Enquanto a disputa dura, o valor fica parado e a contagem suspende. **Atenção:** a tela da disputa e o dossiê dizem hoje ao morador que "A Viva não decide a disputa" (`TEXTO_VIVA_NAO_DECIDE`). O parecer diz qual das duas vale.
5. **Teto:** a devolução sai até **30 dias** depois do check-out confirmado, somando os dias suspensos pelas disputas. Do dia 31 em diante nasce uma pendência.
6. **Libertação:** o termo do acerto separa a devolução para o morador do desconto para o proprietário. É esse termo que se apresenta à sociedade de capitalização, ao banco ou ao Asaas.

## O que se pede ao parecer
- As três formas são garantias válidas da locação nestes prazos? Precisam de um formato de contrato próprio?
- Se a resposta for a Forma 3: a Viva fica depositária do valor do morador? Que obrigações isso traz?
- A regra da devolução acima respeita a lei da locação e o Código de Defesa do Consumidor?
- A Central pode decidir a contestação (como regista a máquina da caução, `central_decisao`), ou a Viva só entrega o dossiê e oferece as saídas (acordo, vistoriador parceiro, Juizado Especial), como diz hoje o texto do produto (`TEXTO_VIVA_NAO_DECIDE`)? A resposta muda o que a Viva promete ao morador e ao proprietário.
