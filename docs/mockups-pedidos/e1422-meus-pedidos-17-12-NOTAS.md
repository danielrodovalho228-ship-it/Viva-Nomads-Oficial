# Notas do §30 sobre o mockup `e1422-meus-pedidos-17-12.html`

O mockup é a versão refeita a 17/12/2026, copiada do Drive tal como está (Gerente, 18/12). Só a primeira tela, a lista
dos Pedidos do morador, entra em produção, atrás da flag `NEXT_PUBLIC_PEDIDOS_LISTA_NOVA` (desligada por omissão).

As regras decididas vencem o mockup. Os choques estão anotados aqui, um por linha:

1. **Prazo em meses.** O mockup diz "por 60 dias"; o pedido guarda o prazo em meses (o formulário pergunta meses).
   O cartão diz "por 2 meses".
2. **Encerrar.** No mockup, encerrar deixa um cartão "Fechado" com "Encerrado por você em 12 de dez.". Na casa,
   Encerrar é o da tela "O meu pedido" (E1418 F2): tira o pedido do mural e da lista, com confirmação na página. O cartão
   "Fechado" é, por isso, o pedido atendido; o expirado tem a pílula "Expirado". O banco não guarda a data do
   atendimento, por isso o resumo do atendido não tem data (pedido de dado à Code 2 continuação, se a quiserem).
3. **Reativar o fechado.** Só o expirado reabre (renovarPedido); o atendido não reabre (o banco não deixa), e o seu
   cartão não tem o botão "Reativar pedido".
4. **Pausado.** O mockup não desenha o pedido pausado (0410). Ele tem a pílula "Pausado", o resumo próprio e o botão
   "Reativar pedido" (pausarPedido(id, false)).
5. **Foto.** O pedido não tem foto. O cartão usa uma das fotos de exemplo da casa (`public/images/imoveis/placeholder-*`),
   sempre a mesma para o mesmo pedido; o fechado fica esbatido, como no mockup.
6. **Imóveis compatíveis "agora".** O número vem de `compativeis_ao_publicar` (contado ao publicar e recontado ao
   editar), não de uma contagem ao vivo. Uma contagem ao vivo é dado novo: fica pedida à Code 2 continuação.
7. **Regras que o mockup não mostra e que ficam:** o aviso de renovar perto do fim (Prompt 30), a porta do pedido novo
   fechada com o porquê quando o limite está cheio (E1418 F2), as respostas com Aceitar e Recusar (abertas no próprio
   cartão por "Ver respostas"), o "Problema com isto" de cada pedido e a preferência de e-mail (Achado 54).
8. **Textos novos** (estados sem desenho no mockup) são PROPOSTA DE TEXTO para o Daniel: estão em
   `src/lib/pedidos/lista-nova.ts`, marcados.
9. **1280.** O mockup só desenha 390 px. No computador, a lista fica numa coluna com a largura do cartão do mockup
   (390 px), centrada, até o Daniel decidir outra coisa.
10. **Limite cheio.** O mockup mostra 2 pedidos abertos e o botão "+ Novo pedido de moradia". Com 2 ativos o limite
    (`MAX_PEDIDOS_ATIVOS = 2`) está cheio: a regra vence e, no lugar do botão, fica o porquê (`TEXTO_LIMITE_CHEIO`).
    Com um só ativo, o botão aparece como no mockup.
11. **Quartos.** O mockup diz "3 quartos" para quem pediu 3; a opção da casa é "3 ou mais" (`QUARTOS_OPCOES`), e é
    esse o texto que aparece.
12. **Título do terceiro cartão.** "Temporada de trabalho" não é um motivo da casa (`MOTIVOS`). O título do cartão é o
    primeiro motivo do pedido, pelo rótulo da casa; sem motivo, "Pedido de moradia". Nas capturas o terceiro pedido
    usa "Trabalho remoto".
13. **Fonte.** O mockup pede a fonte do sistema; o site tem tipografia única, Inter (Atualização 18), com os mesmos
    tamanhos, pesos e cores do mockup (`src/lib/pedidos/lista-nova-estilo.ts`). A regra vence: a comparação a 0,5% vale
    para medidas, cores e ordem, não para o desenho das letras.
14. **Moldura.** O cabeçalho do telefone, o sino, o avatar e a barra de abas de baixo são a moldura do painel, que é a
    mesma em todas as telas e fica fora desta tela (§30: só a tela da lista). As abas "Pedidos de moradia ·
    Candidaturas · Propostas · Visitas" também são da moldura dos Pedidos e ficam como estão.
