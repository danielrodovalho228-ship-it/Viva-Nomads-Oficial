# Pauta L2, peça 3: pedidos de moradia (2 ativos, 30 dias)

O «pedido» é o pedido de moradia que o morador publica para os proprietários verem (`pedidos_moradia`). Não é a visita nem a proposta.

## O que o código faz hoje
- **Limite de 2 ativos:** `MAX_PEDIDOS_ATIVOS = 2`, «anti-abuso» (`src/lib/pedidos/pedidos.ts:86-87`).
  - É verificado só ao publicar (`criarPedido`, `src/lib/data/pedidos-actions.ts:251-263`).
  - Mensagem: «Você já tem 2 pedidos ativos. Pause ou marque um como atendido para publicar outro.»
  - Se a contagem não puder ser lida, a publicação é recusada.
- **Segundo limite:** `PEDIDOS_POR_DIA = 3` (`src/lib/data/pedidos-actions.ts:226,245-249`). É constante local, não exportada; há outra com o mesmo nome e valor 5 em `src/lib/data/ajuda-publicacao-actions.ts:35`, que é de outra coisa. Para o texto público ler esta, ela tem de ser exportada com nome próprio, num PR de código.
- **O que é «ativo»:** só o estado `ativo`. Pausado, atendido e expirado não contam (`supabase/migrations/0184_pedido_moradia_completo.sql:59-60`).
- **Furo no limite:** reativar um pedido pausado (`pausarPedido`, `pedidos-actions.ts:625-638`) e renovar um pausado ou expirado (`renovarPedido`, `:430-437`) põem o estado em `ativo` sem contar os outros. O banco não tem regra que segure o limite. Por isso um morador pode ficar com mais de 2 ativos.
- **Validade de 30 dias:** o pedido vale até ao mais tarde de dois prazos, publicação ou renovação + 30 dias, e o fim do dia de entrada, no horário de Brasília.
  - A regra está na `0184_…sql:87-113`, com `DIAS_VALIDADE = 30` em `src/lib/pedidos/campos.ts:168`.
  - Passado o prazo, o estado passa a `expirado`. Isso acontece na rotina diária e quando o morador abre «Meus pedidos».
  - Os proprietários só veem pedidos ativos e dentro do prazo.
- **Aviso de renovação:** chega `DIAS_AVISO_RENOVAR = 5` dias antes de expirar (`campos.ts:169,193`).
- **Comentário velho:** `calcExpiraEm` (`pedidos.ts:153-165`) ainda descreve uma regra antiga, «data_inicio + 15 dias / criado_em + 60 dias». Só os testes a usam.

## O que dizem os textos
- **Na publicação:** «Seu pedido fica no ar até [data] (30 dias depois de publicar e nunca antes da data de entrada). Você renova com um clique.» (`src/app/(public)/pedidos/novo/page.tsx:607-608`).
- **O limite de 2 ativos** não está em nenhum texto público, só na mensagem de erro. Os Termos não falam de pedidos.

## PROPOSTA DE TEXTO (Termos, seção nova «Pedidos de moradia»)
> O morador pode ter até {MAX_PEDIDOS_ATIVOS} pedidos de moradia ativos ao mesmo tempo e publicar até {PEDIDOS_POR_DIA} por dia. Cada pedido fica no ar por {DIAS_VALIDADE} dias depois de publicado ou renovado, e nunca sai antes da data de entrada. Depois, expira e deixa de aparecer para os proprietários; o morador pode renovar com um clique. Pedidos pausados, atendidos ou expirados não contam no limite.

**Nota técnica (não é texto):** se o texto disser «até 2 ao mesmo tempo», o furo da reativação e da renovação tem de fechar antes, num PR de código. Sem isso, o texto promete um limite que o produto não cumpre.

## O que se pede ao parecer
- O limite de pedidos ativos e a validade precisam de estar nos Termos, ou basta a mensagem na tela?
- Um limite anti-abuso pode ser aplicado sem aviso prévio nos Termos?
- O pedido expirado continua guardado. Quanto tempo pode ficar guardado depois de expirar, e com que base da LGPD?
