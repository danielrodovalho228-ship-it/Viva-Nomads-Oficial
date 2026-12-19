# Mensagens: a especificação contra os mockups aprovados de 17/12

## As referências

- `mensagens-sequencia-completa-celular.html`: as 15 telas no celular.
- `mensagens-sequencia-completa-desktop.html`: a lista e a conversa lado a lado.

São os mockups aprovados de 17/12, entregues pelo Gerente em 19/12. Estão aqui sem alterações, para se poder conferir.

## As 8 respostas do coordenador (§82, 19/12)

A regra que está por baixo de todas é a do §27: **o mockup é lei no desenho, mas as regras já decididas ganham-lhe, e o mockup é corrigido.**

1. **O contato.** Vale a regra de sempre e o §66. Telefone, e-mail e redes nunca são trocados no chat, em fase nenhuma, nem depois do aceite. O servidor aplica a máscara. A frase do mockup é a redação antiga e sai.
2. **A língua.** PT-BR, como todo o site: «contatos», «compartilhar», «Aguardando…». O verificador de português passa nos textos novos.
3. **«Identidade confirmada».** Sai. Não há linha de identidade enquanto não houver fornecedor contratado pela LTDA.
4. **«Checagens regulares em dia».** Sai. Não há nenhum facto que o prove, e uma frase de confiança sem fonte não aparece.
5. **Os filtros.** São por papel, como a própria tela 8 diz: «Todas» · «Como morador» · «Como proprietário». «Como avaliador» aparece só para quem tiver esse papel. Por origem, não.
6. **O nome antes do aceite.** Segue a E427: o dono vê «Candidato(a)». O nome só aparece depois do aceite.
7. **O que existe e o mockup não mostra fica tudo.** A faixa do PIX, o «Denunciar» e o «Não envie documentos» são de segurança e são obrigatórios. O «Adiar» e as «Respostas rápidas» também ficam. Entram junto das peças que já existem. A sessão de mockups junta-os na revisão seguinte, e só depois entram na medida de 0,5%.
8. **A ordem.** Primeiro as diferenças das telas que já existem, depois as telas novas, em fatias.

## O levantamento (main `18c8f404a`, laboratório, 390 e 1280 px), já com as respostas

| Tela do mockup | Hoje | O que muda (pelas respostas) | Fatia |
|---|---|---|---|
| 1. Lista (moradora) | Chips por papel com contagem: Todas, Como proprietário, Como morador, Parceiros, Falar com a Viva. Itens com a etiqueta do papel, sem hora, contador junto ao nome. Sem foto aparece a imagem partida. Faixa do PIX por cima. | Chips por papel, na ordem da tela 8, com «Como avaliador» só para o avaliador (5). «Falar com a Viva» sai e a conversa da equipe fica em Todas, com a etiqueta «Suporte» (tela 8). A hora fica à direita, com o contador ao lado, na mesma linha, como no mockup (cura MS-3 da Pista 4). Sem foto, um bloco de cor com a casa, e a foto que falha cai no mesmo bloco. A nota de rodapé do mockup entra. A faixa do PIX fica (7). | 1 |
| 2. Sem conversas | «Nenhuma conversa ainda», o corpo por modo com a regra do contato, «Buscar imóveis» com contorno, «Como funciona a conversa». | Título «Você ainda não tem conversas» (2). Botão do morador «Buscar um imóvel», cheio. A nota da equipe da Viva entra. O corpo por modo fica, com a regra do contato (1, §64 e §66). «Como funciona a conversa» fica (7). | 1 |
| 8. Lista (proprietário) | Igual à 1. | Igual à 1. Os itens do dono seguem com «Candidato(a)» antes do aceite (6). | 1 |
| Desktop | Os chips ocupam a largura toda, por cima das duas colunas. | Os chips ficam dentro da coluna da lista, que tem 360 px. | 1 |
| 3. A pergunta chega ao dono | Não capturada. | O cartão «Quem pergunta» fica sem «Identidade confirmada» (3) e sem «Checagens regulares em dia» (4). O aviso diz a regra do §66, não a do mockup (1). O nome segue a E427 (6). | 2 |
| 4. Envio travado | O aviso existe no código (`aviso-envio`). | O texto segue o §66, sem «antes do aceite» (1). | 2 |
| 5. A conversa do pedido | «O SEU PEDIDO», «2 pessoas», cabeçalho com mais peças. | «Seu pedido». O orçamento e a composição entram na linha. O campo diz «Escrever para …». O «Adiar» e o «Sobre esta conversa» ficam (7). | 2 |
| 6 e 12. Proposta e contraproposta | Os cartões existem. | Comparar os textos, já em PT-BR (2). | 2 |
| 13. Sobre esta conversa | Existe, mas sem o passo «Pergunta». | O passo «Pergunta» entra. A linha da proposta fica. | 2 |
| 10. Fazer a pergunta | Existe no anúncio (`abrirPergunta`). | Comparar. Sem a linha da identidade (3). | 2 |
| 7, 9, 11, 14 e 15 | Não existem. | São telas novas, em fatias, depois das anteriores (8). | 3 e seguintes |

## As fatias

1. **A lista e o vazio** (telas 1, 2 e 8 e o desktop).
2. **A conversa** (telas 3, 4, 5, 6, 10, 12 e 13): o cabeçalho, o pedido fixo, o campo e a ficha.
3. **As telas novas**, uma de cada vez: 7 (estadia em curso), 9 (encerrada), 11 (recusado), 14 (sem resposta) e 15 (anúncio pausado).

## Como se confere

Cada fatia tem as travas unitárias dela (`src/lib/mensagens/f2-*.test.ts`) e varre as specs que leem o que mudou. A comparação com o mockup é feita com capturas a 390 e a 1280 px.
