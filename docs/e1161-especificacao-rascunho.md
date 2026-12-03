# E1161: a regra única do interruptor do e-mail dentro do `notify()` (rascunho da especificação)

Code 2, 03/12/2026. Só leitura até ao julgamento do coordenador: sem código, sem PR, sem push.

- **Base:** main `de06c78ba` (o merge do PR 4322).
- **Lê-se com:** `RECONTAGEM-E1161.md`, que tem as 86 chamadas numeradas; os `#` desta especificação referem-se a essa tabela.
- **Decisões que aplica:** as do coordenador de 03/12, ficheiro `resposta-coordenador-03-12-e1161-decisoes.md`.

## 0. A especificação, em sete frases

1. **A regra escreve-se uma vez:** decisões, estado do contrato e dinheiro chegam sempre; o primeiro contacto é o que o interruptor desliga. Na matriz, isto quer dizer:
   - decisão e segurança chegam sempre;
   - mensagens, lembretes, outros e sugestões obedecem ao interruptor;
   - os avisos à equipe obedecem ao interruptor do próprio admin.
2. **Quem decide é o `notify()`,** pela categoria do evento na matriz e pelo `notif_email` do perfil de quem recebe. Os chamadores deixam de ler o interruptor: saem as leituras à mão em 46 sítios, contadas na recontagem.
3. **O interruptor do e-mail só corta o e-mail.** O sino aparece sempre que a matriz der central ao evento, como o ecrã de definições já promete ("Os avisos no app sempre aparecem"). O push segue a matriz e as regras de hoje (silêncio, conversa aberta, interruptor do push).
4. **A matriz muda em cinco eventos, pelas decisões D2, D3 e D5:**
   - `new_lead`: de decisão para outros;
   - `estadia_remarcada` e `estadia_encerramento_pedido`: de outros para decisão;
   - `proposta_respondida` e `proposta_aceita`: de outros para decisão.

   E muda num sexto evento se a dúvida E1 for aceite: `candidatura_aceita`, de outros para decisão.

   A D1 não muda nada: os lembretes da parcela e do pré-aceite já são decisão. Saem os cinco comentários "decide-se no E1161".
5. **O texto do ecrã de definições muda para dizer o mesmo que a matriz** (PROPOSTA DE TEXTO, secção 4). Hoje promete desligar a "Manutenção", que é decisão.
6. **O sino entra com as três condições do coordenador:**
   - sai um só sino por evento;
   - os destinatários novos são conferidos um a um;
   - as contas de teste não fazem sair nada que hoje não sai.
7. **Fica de fora:**
   - a pausa da conta (`pausada_em`), que é outra regra e fica nos chamadores;
   - o interruptor das categorias (`notif_categorias_desligadas`), que já vive no `notify()` e não muda;
   - o `notif_whatsapp`;
   - os e-mails que não passam pelo `notify()` (recibo, comprovante, termo, códigos).

## 1. A regra no `notify()`

Hoje o `notify()` não lê o `notif_email`. Passa a ler, num ponto só, antes de montar o e-mail.

1. **Quem é o perfil:**
   - É o do `userId`.
   - Sem `userId`, é o perfil com o mesmo e-mail. Isto serve só os três avisos à equipe que hoje vão sem `userId` (#5, #6, #59). **Não liga sino nem push** a quem não os tinha.
   - Sem perfil, não há interruptor e o e-mail segue (#41 convite do ocupante, #75 convite de parceria).
2. **O que se corta:** só o envio do e-mail (`params.email`). O sino e o push não se cortam pelo `notif_email`.
3. **Quando se corta:** o `notif_email` é `false` **e** o evento tem interruptor, pela função nova `emailTemInterruptor(evento)`, pura, na matriz. A função é `true` quando a categoria tem interruptor (`categoriaTemInterruptor`) e também nos eventos de equipe (`papeis` só `admin`).
4. **Conta sem preferência gravada** (`null`): o e-mail fica ligado, como hoje (`notificacaoLigada`).
5. **Falha da leitura do perfil:** o e-mail segue. É o mesmo critério de `desligadoPelaPessoa`, porque um aviso a mais é melhor que uma decisão perdida.
6. **Uma leitura só do perfil por chamada.** O `notify()` já lê o perfil para o nome (`nomeDoDestinatario`) e para as categorias (`desligadoPelaPessoa`). As três leituras passam a uma, com `notif_email, notif_categorias_desligadas, full_name, is_teste`.
7. **Contas de teste (condição 3):** se o perfil é `is_teste` e o `notif_email` é `false`, o `notify()` corta o e-mail de todos os eventos, também de decisão, e não manda push. Só grava o sino. Assim nada sai para fora por causa do E1161 que hoje não saia.
   - Isto é uma **leitura minha**: dúvida E3.

O resultado (`NotifyResult`) ganha `emailCortado: true` quando o interruptor cortou. As travas e o diagnóstico leem-no; nenhum chamador depende dele.

## 2. Os chamadores

### 2.1 Saem as leituras do interruptor

Nos 19 C e nos 27 S da recontagem, sai a leitura do `notif_email` (e das formas `notificacaoLigada`/`recebeAvisoComum`/`podeReceber` na parte do e-mail). O chamador chama sempre o `notify()` com o e-mail de quem recebe.

- **O que fica no chamador:**
  - a pausa da conta (`pausada_em`), em #3, #50, #58, #71 e #72, pela função nova `contaPausada(p)`, pura, em `preferencias.ts`;
  - a regra própria dos proativos (`CATEGORIA_PROATIVOS`), em #71.
- **"Sem e-mail no perfil" deixa de saltar tudo.** Hoje vários S fazem `if (!perfil?.email) return`. O sino passa a sair mesmo sem e-mail. Não há perfil real sem e-mail, mas a trava cobre o caso.
- **`recebeAvisoComum` e `podeReceber` ficam só com a pausa.** O nome muda para dizer isso (`recebeAvisoComum` → `contaPausada`, invertida), e os testes que as usam mudam com ele (asserções alteradas, declaradas no PR).

### 2.2 Os avisos à equipe

Os avisos à equipe (#1, #5, #6, #9, #33, #40, #59, #60, #63, #67, #69, #77, #86) seguem a regra dos admins: o interruptor do próprio admin.

Os que hoje vão com `userId` continuam com ele. Os que vão sem `userId` continuam sem ele, para não nascer sino nem push que hoje não há, e o `notify()` lê o interruptor pelo e-mail (secção 1.1).

### 2.3 Os ficheiros do servidor da vistoria (para o E959)

- `src/lib/vistoria/servidor.ts:186–193`: a leitura do `notif_email` sai.
- `src/lib/vistoria/servidor.ts:253`: sem mudança de assinatura.
- `src/lib/vistoria/laudo-servidor.ts`: não muda.

O corpo do PR declara estas linhas.

## 3. As três condições do sino

### 3.1 Um sino por evento

- A recontagem achou **um** sino à parte: `contratos-sem-taxa-servidor.ts:58`. Grava o sino antes do e-mail, de propósito (ORDEM-1017 §3), e o `gravarAviso` dentro do `notify()` renova o mesmo pendente (mesma `refId`).
- A trava prova, para este sítio e para os 15 da linha (c), que **sai exactamente um sino por evento e por destinatário**: com o interruptor ligado, com ele desligado, e com a mesma chamada repetida.

### 3.2 Os destinatários novos, um a um

São quem passa a ter sino por causa do E1161: só quem desligou o e-mail, nos eventos da linha (c).

| Aviso | Quem o recebe | Quem nunca o recebe (a trava prova) |
|---|---|---|
| Manutenção nova, atrasada, prazo (#2, #10, #65, #66) | o dono da ordem; no prazo, também o morador do contrato | o morador de outro contrato do mesmo dono; o parceiro |
| Visita cancelada (#81, #82) | a outra parte da visita e o autor do cancelamento | um terceiro com visita ao mesmo imóvel |
| Visita expirada, véspera (#83, #84) | as duas partes da visita | idem |
| Pedido encerrado (#47) | os donos que responderam ao pedido | um dono que não respondeu |
| Pedido confirmado, moderado (#46, #48) | o morador dono do pedido | qualquer outro |
| Lembrete do bloco (#58) | o morador do contrato | o dono; o morador de outro contrato |
| Proposta recusada, cópia (#51) | quem recusou | a outra parte, que já tem o seu aviso pela chamada #52 |
| Contacto novo pela Viva (#11) | o dono do anúncio | outro dono |
| Rotinas do funil, conforto, níveis, vídeo, proativos, resumo (#3, #23, #50, #56, #68, #71, #72) | a pessoa que a rotina já escolhe hoje (o `userId` não muda) | prova por amostra: um caso por ficheiro |

O E1161 **não muda o `userId` de nenhuma chamada**; só tira a guarda. A trava prova isto também estaticamente: o `userId` de cada chamada da linha (c) é o mesmo antes e depois, por comparação com a main.

### 3.3 As contas de teste

Pela regra da secção 1.7, uma conta `is_teste` com o e-mail desligado não recebe nenhum e-mail nem nenhum push que hoje não recebesse. O sino, que fica dentro da app, sai.

A trava prova os dois lados para uma decisão (`contrato_cancelado`) e para um aviso da linha (c) (`visita_cancelada`).

## 4. O ecrã de definições (PROPOSTA DE TEXTO)

`src/components/account/conta-secoes.tsx:713`, a dica do interruptor "E-mail".

- **Hoje:** "Manutenção, novos interessados, mensagens e respostas aos seus pedidos. Ligado por padrão. Os avisos no app sempre aparecem."
- **PROPOSTA DE TEXTO:** "Novos interessados, mensagens, lembretes e atualizações dos seus pedidos. Decisões, contrato e pagamentos chegam sempre por e-mail. Ligado por padrão. Os avisos no app sempre aparecem."

A trava "o ecrã e a matriz dizem o mesmo" (exigida na D2) lê duas listas e prova que batem:
- os nomes citados na dica, numa lista exportada ao lado do texto;
- as categorias da matriz, pela `emailTemInterruptor`.

Cada nome citado como desligável tem de ter pelo menos um evento com interruptor e nenhum evento de decisão.

## 5. As travas (vermelhas primeiro)

Unidades, `node --test`, sem carregador onde a peça for pura. O carregador de teste segue o molde do `e722-harness` para o `notify()` e os chamadores.

| Trava | O que prova |
|---|---|
| **R1** | `emailTemInterruptor` por categoria: decisão e segurança `false`; mensagens, lembretes, outros e sugestões `true`; equipe `true` |
| **R2** | As 5 (ou 6) mudanças da matriz (D2, D3, D5, e E1 se aceite), evento a evento |
| **R3** | `notify()` com o interruptor desligado: o e-mail sai nos eventos sem interruptor (um por categoria) e não sai nos com interruptor; o sino sai nos dois |
| **R4** | `notify()` com o interruptor ligado ou `null`: nada muda em relação a hoje (e-mail, sino e push) |
| **R5** | Falha da leitura do perfil: o e-mail sai |
| **R6** | Sem `userId`: o interruptor lê-se pelo e-mail, e nenhum sino nem push nasce |
| **R7 (D2)** | Interruptor desligado: a candidatura (`candidatura_nova`) chega ao dono por e-mail, e a pergunta (`new_lead`) não. Mais o caso do ecrã (secção 4) |
| **R8 (D1, D3, D5)** | Interruptor desligado: a parcela, o pré-aceite, a remarcação, o pedido de terminar a estadia, a resposta e o aceite da proposta chegam por e-mail |
| **R9 (condição 1)** | Um sino por evento: o caso do contrato sem taxa e uma amostra da linha (c) |
| **R10 (condição 2)** | Os destinatários da tabela 3.2, um caso por linha, com um não-parte que nunca recebe |
| **R11 (condição 3)** | Conta de teste com o e-mail desligado: nem e-mail nem push novos; o sino sai |
| **R12 (E1260)** | O pedido sem efeito e o arquivado não chamam o `notify()`. Estática sobre `encerramento-servidor.ts` e a ação da Central |
| **R13** | Estática de varredura: nenhum ficheiro de produto fora de `notifications/` e de `preferencias.ts` lê `notif_email` para decidir o e-mail. A lista de excepções fica nomeada: a tela, a gravação da preferência e a leitura do diagnóstico |
| **R14 (rotina)** | Pelo menos um caso de rotina (a cobrança mensal, `parcela_lembrete`) com o interruptor desligado chega por e-mail (nota da Fable, secção 6.3 do mapa) |

**Spec de laboratório:** proponho **t2235** (anuncio o número aqui, antes de a enviar). Interruptor do e-mail desligado numa conta do laboratório:
- uma decisão (contrato) chega à caixa de e-mails de teste;
- uma mensagem nova não chega;
- o sino da visita cancelada aparece uma vez.

**Mutantes:** um por linha de regra (R1–R14), corridos um a um sobre a cabeça commitada.

## 6. Comportamentos que mudam (vão para o corpo do PR)

Só para quem desligou o e-mail. Para quem o tem ligado, nada muda, a não ser pela matriz nos cinco eventos.

1. **Passam a chegar por e-mail as decisões que hoje são cortadas** (17 chamadas, linha (a)):
   - manutenção nova, atrasada e prazo;
   - conforto;
   - calendário em conflito;
   - documento recusado;
   - foto de perfil removida;
   - selo removido;
   - decisões da vistoria e do pedido ao parceiro;
   - **a emergência na chegada (segurança)**.
2. **Deixam de chegar por e-mail** a mensagem nova, o contacto novo (`new_lead`), as confirmações a quem agiu e as respostas a parceria (12 chamadas, linha (b)).
3. **Passam a aparecer no sino** os avisos com interruptor que hoje somem por inteiro (15 chamadas, linha (c)).
4. **Pela matriz, também para quem tem o e-mail ligado:**
   - o `new_lead` passa a ser desligável pelo interruptor da categoria "Outros avisos", e aí some do sino;
   - a remarcação, o pedido de terminar a estadia, a resposta e o aceite da proposta deixam de ser desligáveis pelas categorias.

## 7. Dúvidas para o coordenador

**E1. `candidatura_aceita`** (#43)
- Não está nas D1–D5.
- É resposta a uma candidatura, irmã da D5. Hoje é "outros", sem interruptor, e chega sempre.
- **Recomendo:** chega sempre, e a matriz passa-a a decisão. Pela regra, não é primeiro contacto.
- Se ficar "outros", passa a obedecer ao interruptor (linha (b)).

**E2. As cópias a quem agiu** (`application_received` #29, `proposta_recusada` #51, `pedido_confirmado` #46, `parceria_recebida` #78)
- Pela regra obedecem ao interruptor: não são decisão de ninguém.
- **Recomendo:** obedecem, como a Fable já propôs (precedente: a cópia da recusa).

**E3. Contas de teste** (secção 1.7)
- A minha leitura da condição 3: conta `is_teste` com o e-mail desligado não recebe e-mail nem push que hoje não recebia; o sino sai.
- **Recomendo** esta leitura. A alternativa, "contas de teste ficam de fora da regra nova", deixava o laboratório sem provar a regra.

**E4. Leitura de produção, para o Gerente correr** (não a corro)
- Quantas contas têm `notif_email = false`, separadas por `is_teste`.
- Dá o tamanho real das mudanças da secção 6.
