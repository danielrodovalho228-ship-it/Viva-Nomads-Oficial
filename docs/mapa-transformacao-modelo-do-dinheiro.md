# Mapa da transformação do modelo do dinheiro

Esta é só a especificação: nada daqui entra em código antes do CNPJ e dos pareceres. É o plano que destrava a construção no dia em que essas condições chegarem.

- **Base lida:** a `main` em `d7fc48f46`.
- **Documentos irmãos:**
  - [`especificacao-divisao-na-origem-e-caucao.md`](especificacao-divisao-na-origem-e-caucao.md);
  - [`pauta-item-77-custodia-da-caucao.md`](pauta-item-77-custodia-da-caucao.md);
  - [`pauta-receita-divisao-na-origem.md`](pauta-receita-divisao-na-origem.md).

## Legenda das dependências

| Marca | Depende de | O que trava |
|---|---|---|
| **[J]** | Parecer jurídico (item 77) | A forma de custódia da caução, a regra de retenção e o texto das cláusulas. |
| **[C]** | CNPJ | A conta Asaas da Viva em produção, as subcontas dos proprietários e a divisão na origem. |
| **[R]** | Parecer contábil | Receita = só a percentagem, a nota fiscal, a tarifa e o estorno. |
| **—** | Nada de fora | Pode ser preparado atrás de uma chave desligada, sem mudar o que o público vê. |

## O modelo, numa linha

| | Hoje | Modelo decidido |
|---|---|---|
| **Valor mensal** | O morador paga direto ao proprietário. A Viva só regista o que as partes declaram. | O morador paga numa cobrança Asaas. Na origem, a percentagem da faixa vai para a Viva e o resto para a subconta do proprietário. **[C][R]** |
| **Taxa da Viva** | Uma cobrança à parte, ao proprietário: uma por contrato e uma por renovação ou aditivo. | Deixa de existir como cobrança. Passa a ser a parte da Viva em cada pagamento. **[C][R]** |
| **Caução** | Paga direto ao proprietário. Ele devolve-a e regista a devolução na plataforma. | Fica guardada, na forma que o parecer escolher, e volta no check-out pelo termo do acerto. **[J]** (a Forma 3 também **[C]**) |

## 1. A cobrança da taxa ao proprietário

| Superfície | Hoje (arquivo:linha) | Passa a ser | Depende |
|---|---|---|---|
| A regra da taxa | `src/lib/cobranca/regra.ts:5-6`, `:109`, `:156`: comissão = valor mensal × meses × taxa da faixa, congelada na assinatura; uma cobrança por contrato (`TipoCobranca "novo"`) e uma por renovação (`"renovacao"`, `:28`). | As faixas e o congelamento ficam (12/10/8/6%, `FAIXAS_COMISSAO_PADRAO`). A base deixa de ser "valor total do contrato" e passa a ser **cada pagamento**: a fração da Viva no split. A renovação deixa de ter cobrança própria, porque cada parcela do período renovado já leva a fração. | [C][R] |
| A rota da cobrança | `src/app/api/comissao/route.ts:7-12`: cobrança "À PARTE, do PROPRIETÁRIO"; reserva por proposta (E1086, `cobrancas_fechamento`, chave 0353). | Sai do fecho. É substituída pela criação da **cobrança ao morador** de cada parcela, com `split` para a subconta do dono. A rota antiga fica só para os contratos já fechados no modelo antigo, até se esgotarem. | [C] |
| O cliente Asaas | `src/lib/payments/asaas.ts:53-58`: diz que antes havia split ao dono e que isso saiu ("a plataforma nunca movimenta o aluguel"). `:106`: "Cobrança ÚNICA da comissão… Sem split, sem aluguel". | Uma função nova para a cobrança da parcela com `split` (walletId do dono). A cobrança da comissão fica congelada para o legado. As subcontas exigem a conta-mãe da Viva. | [C] |
| O aditivo | `src/lib/estadia/aditivo.ts:8-9`, `:223-263`: taxa só sobre a parte alterada, cobrada à parte; o abatimento entra pela taxa congelada. | O aditivo muda o **cronograma das parcelas**. A fração da Viva segue cada parcela nova, sem cobrança extra nem abatimento. | [C] |
| A cobrança mensal (E641) | `src/lib/cobranca-mensal/regras.ts:1-12`, atrás de `COBRANCA_MENSAL_ATIVA`: o morador paga o dono direto; há um livro de 3 estados declarado pelas partes. | O cronograma (vencimento no aniversário, pró-rata /30, teto de 180 dias) é reaproveitado como **gerador das cobranças Asaas**. O livro passa a ser confirmado pelo webhook, não declarado. | [C][J] |
| O webhook | `src/lib/payments/asaas-webhook.ts:5-22`: trata a assinatura e a comissão avulsa (`cobrancas_fechamento.externo_id`) e grava o livro de recebimentos (0071). | Trata também o pagamento da parcela: marca a parcela paga e grava no livro **só a parte da Viva** como receita (a do dono é repasse, não receita). | [C][R] |
| O fecho e o aviso de fecho incompleto | `dashboard/fechamento/closing-flow.tsx:375` (a cobrança lê o contrato); `src/lib/fechamento/contratos-sem-taxa.ts:1-12` (E1205: contrato sem taxa há 30 min → aviso e Central). | O fecho termina na assinatura e na **ligação da subconta do dono**. A varredura "sem taxa" passa a ser **"dono sem subconta ativa"**. | [C] |
| O painel financeiro | `admin/financeiro/financeiro-client.tsx` (receita = comissões pagas). | Receita = soma das frações da Viva. O repasse fica à parte, só para conferência. | [R] |
| Os recibos fiscais (E1460) | `src/lib/fiscal/documento.ts:216`: "A Viva Nomads não recebe aluguel nem caução: os valores são pagos diretamente entre as partes." | A nota fiscal da Viva sai sobre a fração dela. O recibo do aluguel continua a ser do dono. A frase muda: o valor passa pela cobrança, mas só a percentagem é da Viva. | [R] |

## 2. A caução

| Superfície | Hoje (arquivo:linha) | Passa a ser | Depende |
|---|---|---|---|
| A regra do valor | `src/lib/contrato-blocos.ts:14`, `:25-41`: 50% do bloco, teto de 3 aluguéis (`REGRAS_CONTRATO`). `:17`: o dinheiro vai "para o proprietário / poupança da caução". | O valor e o teto **não mudam**. Muda o destino: o pagamento vai para a custódia escolhida, nunca para o dono. | [J] |
| A entrada depois das assinaturas (tela 7) | `src/lib/contrato/telas-contrato.ts:7`, `:103`; `components/contrato/telas-do-contrato.tsx:92`, `:112`: "o 1.º pagamento e a caução, direto ao proprietário". | O 1.º pagamento é uma cobrança Asaas com split. A caução é paga pela forma escolhida: Forma 1, um título de capitalização junto da emissora; Forma 2, um depósito em conta vinculada; Forma 3, a conta de custódia da Viva. | [J] + [C] (1.º pagamento; Forma 3) |
| O fecho: forma de pagar a caução | `closing-flow.tsx:837-841`: "À vista (Pix/boleto)". | O botão leva à forma escolhida e regista o **comprovante da constituição** (título, depósito ou cobrança). | [J] |
| O registo de pagamento | `src/lib/contrato-provas.ts:20`, `:203-230`: a caução marcada como paga pelo dono e confirmada pelo morador. | É confirmada pela fonte (a emissora, o banco ou o webhook). A marcação manual do dono deixa de valer para a caução. | [J][C] |
| O cálculo da devolução | `src/lib/caucao.ts:83`: o que o LOCADOR devolve "da poupança da caução direto ao" morador. | O que **a custódia liberta**: ao morador, o integral menos os descontos confirmados; ao dono, os descontos confirmados. | [J] |

## 3. Os textos públicos

**Hoje:** 49 arquivos (fora dos testes) dizem "direto ao proprietário", "diretamente entre as partes", "não recebe nem segura" ou "nunca fica com a plataforma". As fontes únicas a mudar primeiro são estas:

| Fonte única | Hoje | Passa a ser | Depende |
|---|---|---|---|
| `src/config/dinheiro.ts:5-6` | `FRASE_NAO_SEGURA_DINHEIRO = "A Viva não segura dinheiro"`; `FRASE_PAGO_DIRETO` ("pago direto ao proprietário"). | O valor mensal passa pela cobrança e chega dividido. "Não segura" **só se mantém** se a caução for da Forma 1 ou 2 e o split for automático. Com a Forma 3, a frase cai. | [J][C] |
| `src/lib/faixas.ts:71-80` | `CAUCAO_FRASE` ("paga direto ao proprietário — a Viva não recebe nem segura") e `CAUCAO_REGRA_PUBLICA` ("devolução… no fim, depois da conferência de saída"; sem prazos em dias). | Diz onde a caução fica guardada (pela forma escolhida) e a regra da devolução 7/5/30 (`src/lib/caucao/prazos.ts`, hoje atrás de `CAUCAO_PRAZOS_ATIVA`). | [J] |
| `src/lib/cobranca/regra.ts:311`, `:338` | `TEXTO_REGRA_UNICA`; `TEXTO_RENOVACAO_COMISSAO` ("cobrada uma vez em cada contrato e em cada renovação"). | "A taxa sai de cada pagamento, na origem." | [C][R] |
| `src/config/textos-regulados.ts:1-10` | O cabeçalho regista o "desenho aprovado" da caução direto ao dono. | Regista o desenho novo. | [J] |
| `src/lib/frases-proibidas.ts:53` (barreira do CI) | Proíbe prometer "em poupança" e exige a frase do direto ao dono. | **Muda no mesmo PR que as frases.** Sem isso, o CI barra o texto novo. A regra nova proíbe "direto ao proprietário" para a caução. | [J] |

**As páginas e os pontos de consumo** são estes. A maior parte importa as fontes acima; as linhas digitadas à mão estão marcadas *(à mão)*.
- **Home:** `(public)/page.tsx:259`.
- **Empresas:** `(public)/empresas/page.tsx:44`.
- **Para proprietários:** `(public)/para-proprietarios/page.tsx:81`, `:93`, `:99` e `:175` *(à mão: "o valor mensal direto na sua conta")*.
- **Como funciona:** `(public)/como-funciona/page.tsx:104` e `:143-146` ("nada fica com a plataforma").
- **Termos:** `(public)/termos/page.tsx:37` e `:63-64` (a secção 8, "Comissão e indicações": a comissão única por contrato e por renovação).
- **Modelo de negócio:** `components/modelo-negocio/modelo-negocio.tsx:13-14` e `:108`.
- **Guias:** `src/lib/guias/guias.ts:72`.
- **SEO:** `src/lib/seo/anuncio-cidade.ts:38`.
- **Atendimento:** `src/lib/atendimento/faq.ts:58`, `:170`; `viva-chat.ts:66`; `viva-cenarios.ts:58`, `:92`; `resumo.ts:66`, `:84`.
- **Painel:** `dashboard/garantias/garantias-client.tsx:120`; `dashboard/ferramentas/page.tsx:305`; `dashboard/reembolsos/page.tsx:277`; `dashboard/visao-geral-client.tsx:567`; `src/lib/estadia/estadia.ts:257` (`ROTULO_PAGO_DIRETO`); `src/lib/painel/estadia-a-chegar.ts:5`.

**Dependências deste bloco:**
- A frase da caução é **[J]**.
- A frase da taxa é **[C][R]**.
- O antigolpe é o caso sensível. Hoje diz ao morador que pagar direto ao dono "é o normal" (`faq.ts:170`, `viva-chat.ts:66`). No modelo novo, **pedir Pix direto passa a ser o sinal de golpe**, e o cenário de `viva-cenarios.ts:92` inverte-se.

## 4. Os e-mails que falam de dinheiro

| E-mail | Hoje (arquivo:linha) | Passa a ser | Depende |
|---|---|---|---|
| Próximo passo depois das assinaturas | `src/lib/notifications/dados-negociacao.ts:228-233`. Ao morador: "pague a Caução e o 1º pagamento direto ao proprietário… confirme". Ao dono: "registre o recebimento". | Ao morador: o link da cobrança do 1.º pagamento e o passo da caução na forma escolhida. Ao dono: "o valor chega à sua subconta; não há recebimento a registar". | [J][C] |
| A linha do tempo do morador | `src/lib/notifications/emails-e205b.ts:124-136`: "Primeiro pagamento, direto ao proprietário"; "Caução… até a entrada". | O 1.º pagamento é a cobrança da Viva. A caução diz a forma de custódia. | [J][C] |
| A parcela | `src/lib/notifications/eventos-email.ts:315` (`parcela_lembrete`: "o pagamento é…" direto). | O lembrete com o link da cobrança Asaas. "Vencida" só com o parecer (E641). | [C][J] |
| Fecho sem taxa | `eventos-email.ts:27`, `:221` + `contratos-sem-taxa.ts:18-19`: "falta a etapa da taxa de serviço". | Sai. Entra no lugar "ative a sua subconta para receber" ao dono. | [C] |
| A devolução da caução (E1248/E1261) | `eventos-email.ts:139-160`, `:325-355`: "o proprietário registrou a devolução", "deve ser devolvida", "devolução atrasada → dono (crítico)", "anexe o comprovante da devolução". | O sujeito deixa de ser o dono que devolve e passa a ser a **custódia que liberta** pelo termo do acerto. "Atrasada" passa a ser um alerta à Central, não ao dono. "Anexe o comprovante" cai nas Formas 1 e 3, onde a prova vem da fonte. | [J] |
| Os documentos fiscais | `src/lib/notifications/catalogo-emails.ts:240-241`: o comprovante da caução (CAU) e o termo de devolução (TD). | O CAU passa a ser o comprovante da **constituição** na custódia. O TD passa a ser o termo da **libertação**. | [J][R] |
| Os avisos do painel | `src/lib/notifications/avisos-rotinas-contrato.ts:32-49`: o botão "Registrar a devolução" ao dono, crítico. | O botão passa a ser "Ver o acerto". O crítico passa para a Central. | [J] |

## 5. As cláusulas do contrato

| Superfície | Hoje | Passa a ser | Depende |
|---|---|---|---|
| O modelo de contrato | `src/lib/modelos-contrato.ts:1-10`, `:54-60`. O texto jurídico está **vazio** (`modelos_contrato.conteudo`, migração 0022). `CLAUSULAS_PLACEHOLDER` tem só ocupação, posse, mobília, sublocação e LGPD: **não tem caução nem taxa**. | Entram dois pontos novos no `CLAUSULAS_PLACEHOLDER`, só o lugar e sem texto: **"Caução: custódia e devolução"** e **"Pagamento pela plataforma e divisão na origem"**. O texto é da advogada. | [J] |
| O dossiê do contrato | `src/lib/contrato-provas.ts:6`, `:350`: "A Viva Nomads não recebe aluguel nem caução: os valores são pagos diretamente entre as partes." | Passa a dizer o percurso real: a cobrança, a divisão, a custódia e as provas do Asaas e da custódia. | [J][C] |
| Os termos de uso | `(public)/termos/page.tsx:37`, `:47`, `:63-64`. | A secção 8 é reescrita (a taxa por pagamento). Entra uma secção nova da caução sob custódia. | [J][R] |
| O aditivo | `src/lib/estadia/aditivo.ts:8-9`: a cobrança extra da taxa. | O aditivo só refaz o cronograma (ver a secção 1). | [C] |

## 6. A tela do acerto e da devolução (sequência de check-out)

A **máquina fica**. O que muda é **quem move o dinheiro** no fim. A máquina inclui:
- `caucao_acertos` (0036) e `caucao_descontos`;
- o parecer, a resposta e a disputa da E1261 (0371–0375);
- `devolucao-maquina.ts` (5×24 h, motivo com 5 a 500 caracteres);
- `prazos.ts`: 7 dias para o parecer, 5 para a contestação, teto de 30 dias somando os dias suspensos.

| Superfície | Hoje (arquivo:linha) | Passa a ser | Depende |
|---|---|---|---|
| O registo da devolução pelo dono | `src/lib/data/documentos-actions.ts:247`: `registrarDevolucaoCaucao({ valorDevolvido, dataDevolucao, meio })`. Em `components/documentos/documentos-contrato.tsx:377`: "você devolve direto ao morador; a plataforma só registra". | Sai do dono. O termo do acerto (confirmado, por silêncio ou pela decisão da Central) gera a **ordem de libertação** à custódia. A data e o meio vêm da fonte. | [J] |
| A resposta do morador | `documentos-actions.ts:331`: `responderDevolucaoCaucao` (confirmar ou contestar). | Fica igual. O morador passa a responder ao **parecer** antes da libertação, e não a uma devolução já feita. | — |
| O parecer e os descontos | `components/caucao/parecer-dono.tsx`, `descontos-dono.tsx`, `descontos-morador.tsx`. | Ficam iguais: só se desconta o dano provado, item a item, com foto e comprovante. O resultado alimenta a ordem de libertação. | — |
| A disputa | `components/caucao/disputa-caucao.tsx`. | Fica igual. O resultado registado vira a divisão da libertação. | — |
| O comprovante e a decisão da Central | `src/lib/data/devolucao-caucao-actions.ts:74`, `:145`; `admin/atendimento/[id]/decidir-devolucao-central.tsx`; `api/protegido/comprovante-devolucao`. | O anexo do dono deixa de ser a prova (a prova é a libertação). A decisão da Central passa a decidir a **divisão**, não "confirmada / não confirmada" de um pagamento feito por fora. | [J] |
| As rotinas | `api/cron/caucao-prazos`, `api/cron/devolucao-caucao`. | O silêncio do dono aos 7 dias leva à libertação integral automática. No dia 30, a **libertação forçada** pelo termo, em vez de uma pendência do dono. | [J] |
| A página de reembolsos | `dashboard/reembolsos/page.tsx:277`: "o locador, da poupança da caução direto ao…". | A simulação mostra o que a custódia liberta a cada parte. | [J] |

## Ordem de construção quando as condições chegarem

1. **Já pode ser preparado, atrás de chaves desligadas (—):** os dois pontos novos em `CLAUSULAS_PLACEHOLDER`; o tipo "ordem de libertação" no acerto, só como estado, sem mover dinheiro; e o reaproveitamento do cronograma da E641.
2. **Com o parecer jurídico [J]:**
   - a forma de custódia, a tela 7 e o fecho da caução;
   - a ordem de libertação no termo do acerto;
   - os e-mails da devolução;
   - a barreira `frases-proibidas` e as fontes `CAUCAO_FRASE` e `CAUCAO_REGRA_PUBLICA`;
   - ligar `CAUCAO_PRAZOS_ATIVA`;
   - o texto das cláusulas.
3. **Com o CNPJ [C]:** a conta Asaas da Viva em produção, as subcontas dos donos, a cobrança da parcela com split, o webhook das parcelas e a varredura "dono sem subconta".
4. **Com o parecer contábil [R]:** a receita = a fração, a nota fiscal sobre a fração, a tarifa, o estorno e o painel financeiro.
5. **No fim, numa só troca:** as frases públicas (secção 3), os termos e o antigolpe, no mesmo PR que a barreira do CI. O modelo antigo fica só para os contratos já fechados, até terminarem.

## O que fica de pé nas duas pontas

- **Contratos já assinados no modelo antigo:** a comissão à parte e a caução com o dono valem até ao fim. A transição é **por contrato novo**, nunca retroativa.
- **Sem dinheiro no código antes das condições:** nenhuma chamada nova ao Asaas sem a conta da Viva **[C]**, e nenhuma frase pública nova sem o parecer **[J]**.
