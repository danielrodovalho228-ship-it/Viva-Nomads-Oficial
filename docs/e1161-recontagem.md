# E1161: recontagem dos chamadores do `notify()` sobre a main `de06c78ba` (Code 2, 03/12/2026)

Só leitura. Sem código, sem PR, sem push, sem produção.

**Base:** main `de06c78ba48c4b844ee72d7d96592e234a73e9a6` (o merge do PR 4322).

**Método:**
- Extração mecânica de todas as chamadas `notify(` nos ficheiros de produto (`src/`, sem testes nem carregadores de teste).
- Classificação feita à mão, chamada a chamada, contra a matriz (`src/config/matriz-notificacoes.ts`) e contra a regra do coordenador de 03/12.

> **A regra:** decisões, estado do contrato e dinheiro chegam sempre; o primeiro contacto é o que o interruptor desliga.

## 0. Veredito

1. **86 chamadas de produto em 58 ficheiros.** Os mapas da Fable (27/11, main `2cded1f17`) tinham 81.
   - Entram 5 chamadas: `caucao/devolucao-servidor.ts:306` (E1248), `contrato/contrato-morto-servidor.ts:103` e `:143` (E1283), `estadia/encerramento-servidor.ts:110` (E1289) e `caucao/prazos-servidor.ts:98` (E1261).
   - Os outros 4 ficheiros "novos" da contagem bruta só citam o `notify()` em comentário ou em tipo: `email-proativo`, `email-resumo-semanal`, `push-servidor` e `regra-push`. Não contam.
2. **Os três chamadores novos confirmam a leitura do coordenador:**

   | Chamador | Evento | Classificação | Hoje |
   |---|---|---|---|
   | Devolução da caução | `caucao_*` | decisão (dinheiro) | sem interruptor, chega sempre |
   | Contrato morto (E1283) | `contrato_assinar_antes_entrada` / `contrato_cancelado` | decisão (estado do contrato) | sem interruptor, chega sempre |
   | Cancelamento pela equipe (E1289) | `contrato_cancelado` | decisão (estado do contrato) | sem interruptor, chega sempre |

   - **O pedido sem efeito ou arquivado (E1260) não chama o `notify()`.** `encerramento-servidor.ts` só avisa no cancelamento do contrato (`:110`). Nenhuma chamada existe para a regra nova fazer nascer um aviso.
3. **As 86 por como leem o interruptor hoje:**

   | Como leem hoje | Chamadas |
   |---|---|
   | **C** — cortam só o e-mail (o sino e o push continuam) | 19 |
   | **S** — saltam a notificação inteira (sem e-mail, sem sino, sem push) | 27 |
   | **N** — não leem o interruptor | 40 |

4. **Pela regra, mudam 42 das 86 linhas da tabela; 44 ficam iguais.** A chamada #43 depende da dúvida E1. Duas chamadas estão em (a) e em (c), porque transportam eventos de duas classes.
   - **(a) 17 chamadas de decisão, segurança ou estado do contrato que hoje são cortadas** (pelo C ou pelo S) passam a chegar sempre.
   - **(b) 12 chamadas que hoje ignoram o interruptor** passam a obedecer-lhe. São primeiro contacto ou "outros": mensagem nova, contacto novo, confirmações a quem agiu, respostas a parceria, `pedido_aceito`/`pedido_resposta`, `anuncio_compartilhar` e os avisos à equipe que ainda não liam o interruptor.
   - **(c) 15 chamadas S de evento com interruptor e sino na matriz** deixam de saltar tudo. Passam a cortar só o e-mail, e o sino aparece.
5. **Sino à parte (condição 1): um só caso em toda a base.**
   - É `contratos-sem-taxa-servidor.ts:58`, que grava o sino (`gravarAviso`) antes do `notify()` do mesmo evento e da mesma `refId`.
   - O `gravarAviso` dentro do `notify()` renova o pendente da mesma chave (E550/E1251) em vez de criar outro. É um sino só hoje e continua a ser.
   - Nenhum dos 27 S grava sino por outro caminho: o `gravarAviso` só é chamado fora do `notify()` neste sítio.
   - **A trava prova "um sino por evento" nas 15 da linha (c) e neste.**
6. **Três achados que a especificação tem de tratar:**
   - **Texto do ecrã contra a matriz.** O texto de `conta-secoes.tsx:713` promete desligar a "Manutenção". A `manutencao_nova`, a `manutencao_atrasada` e a `manutencao_prazo` são decisão. Depois da D2, o ecrã e a matriz só dizem o mesmo se o texto mudar (PROPOSTA DE TEXTO na especificação).
   - **`candidatura_aceita` não está nas decisões D1–D5.** É resposta a uma candidatura, irmã da D5 ("aceitar uma proposta chega sempre"). Hoje está em "outros" e sem interruptor. Pela regra não é primeiro contacto, logo chega sempre. Recomendo passá-la a decisão (dúvida E1 da especificação).
   - **A pausa da conta (`pausada_em`) anda junto do interruptor** em 4 chamadores, pelo `recebeAvisoComum`/`podeReceber`. É outra regra (Prompt 51 F1) e fica nos chamadores. A especificação separa as duas.

## 1. As 86 chamadas

Legenda:
- **Hoje:** C, S ou N, como na secção 0.
- **Regra:** **sempre** = decisão, segurança, estado do contrato ou dinheiro; **interr.** = obedece ao interruptor; **equipe** = interruptor do próprio admin (RELATORIO-764); **sem conta** = não há perfil para ler.
- **Muda:**
  - a = passa a chegar sempre;
  - b = passa a obedecer ao interruptor;
  - c = o sino passa a aparecer a quem desligou o e-mail;
  - — = fica igual.

| # | Sítio | Evento(s) (categoria na matriz) | Destinatário | Hoje | Regra | Muda |
|---|---|---|---|---|---|---|
| 1 | `app/api/conta/linkedin/retorno/route.ts:93` | `linkedin_ja_conectado` (outros, admin) | cada admin | N | equipe | b |
| 2 | `app/api/cron/atendimento/route.ts:116` | `manutencao_atrasada` (decisão) | dono | S | sempre | a |
| 3 | `app/api/cron/automacoes/route.ts:400` | rotinas do funil: `proposta_vencendo`, `estadia_instrucoes_pendentes` (decisão); `jornada_*`, `renovacao_aviso`, `saida_lembrete`, `avaliacao_pedido`, `anuncio_incompleto`, `parceiro_lembrete`, `parceiro_conclusao_pendente` (lembretes); `estadia_instrucoes_liberadas` (outros) | a pessoa da automação | S (+pausa) | por evento | a nos dois de decisão; c nos outros |
| 4 | `app/api/cron/checkin-lembretes/route.ts:77` | `checkin_lembrete` (lembretes) | as partes | C | interr. | — |
| 5 | `app/api/documentos/conferir/route.ts:301` | `documento_recebido` (outros, admin) | cada admin (sem `userId`) | S | equipe | — (lê pelo e-mail, sec. 3 da espec.) |
| 6 | `app/api/documentos/matricula/caso/route.ts:60` | `documento_recebido` (admin) | cada admin (sem `userId`) | S | equipe | — (idem) |
| 7 | `app/api/test-lead/route.ts:54` | `new_lead` → `?to=` | rota de diagnóstico fechada | N | fora | — |
| 8 | `lib/atendimento/servidor.ts:124` | `chamado_aberto`/`_resolvido` (outros), `chamado_respondido` (mensagens) | quem abriu ou a outra parte | C | interr. | — |
| 9 | `lib/atendimento/servidor.ts:149` | `chamado_equipe` (admin) | cada admin | C | equipe | — |
| 10 | `lib/atendimento/servidor.ts:268` | `manutencao_nova` (decisão) | dono | S | sempre | a |
| 11 | `lib/atendimento/viva-servidor.ts:305` | `new_lead` (decisão hoje → outros, D2) | dono | S | interr. | c |
| 12 | `lib/automacao/acoes.ts:46` | `vinculo_parceiro_convite` (decisão), `vinculo_parceiro_resposta` (outros) | parceiro / dono | C | por evento | a no convite |
| 13 | `lib/automacao/servidor.ts:129` | `parceiro_pedido_novo`, `pedido_auto_confirmar`, `pedido_auto_sem_resposta` (decisão); `pedido_auto_atualizado`, `pedido_auto_cancelado`, `sugestao_parceiros_morador` (outros); `saida_sem_parceiro` (lembretes) | parceiro / dono / morador | C | por evento | a nos três de decisão |
| 14 | `lib/calendario/importar-servidor.ts:143` | `calendario_conflito`, `calendario_falha` (decisão) | dono | C | sempre | a |
| 15 | `lib/caucao/devolucao-servidor.ts:306` | `caucao_devolucao_*`, `caucao_comprovante_*` (decisão) | as partes | N | sempre | — (novo) |
| 16–17 | `lib/caucao/prazos-servidor.ts:72, 73` | `caucao_devolucao_devida` (decisão) | dono, morador | N | sempre | — |
| 18 | `lib/caucao/prazos-servidor.ts:98` | `caucao_parecer_pedido` (decisão) | dono | N | sempre | — (novo) |
| 19 | `lib/caucao/prazos-servidor.ts:143` | `caucao_devolucao_atrasada` (decisão) | dono | N | sempre | — |
| 20 | `lib/cobranca-mensal/acoes.ts:62` | `parcela_registrada` (decisão) | dono | N | sempre | — |
| 21 | `lib/cobranca-mensal/servidor.ts:91` | `parcela_lembrete` (decisão, D1) | morador | N | sempre | — |
| 22 | `lib/comparador-airbnb/comparacao-servidor.ts:85` | `preco_justo_acima` (lembretes) | dono | C | interr. | — |
| 23 | `lib/conforto/avisos.ts:20` | `conforto_prazo`, `conforto_pendencia` (decisão) | dono / partes | S | sempre | a |
| 24 | `lib/contrato/contrato-morto-servidor.ts:103` | `contrato_assinar_antes_entrada` (decisão) | as partes | N | sempre | — (novo) |
| 25 | `lib/contrato/contrato-morto-servidor.ts:143` | `contrato_cancelado` (decisão) | as partes | N | sempre | — (novo) |
| 26–27 | `lib/data/actions.ts:1645, 1660` | `contract_status`, contrato pronto (decisão) | morador, dono | N | sempre | — |
| 28 | `lib/data/actions.ts:1931` | `candidatura_nova` (decisão) **ou** `new_lead` (→ outros, D2) | dono | N | candidatura sempre; contacto interr. | b só no `new_lead` |
| 29 | `lib/data/actions.ts:1955` | `application_received` (outros) | morador, cópia do que enviou | N | interr. | b |
| 30 | `lib/data/actions.ts:2074` | `new_message` (mensagens) | quem recebe | N | interr. | b |
| 31 | `lib/data/anulacao-actions.ts:114` | `contract_status`, registo anulado (dinheiro) | morador | N | sempre | — |
| 32 | `lib/data/aviso-decisao-documento.ts:41` | `documento_recusado`, `checklist_recusado` (decisão); `documento_aprovado`, `checklist_aprovado` (outros) | dono | C | por evento | a nos recusados |
| 33 | `lib/data/aviso-documento-recebido.ts:21` | `documento_recebido` (admin) | cada admin | S | equipe | — |
| 34–35 | `lib/data/contrato-assinar-actions.ts:698, 714` | `contract_status`, assinaturas (decisão) | a outra parte / quem assinou | N | sempre | — |
| 36 | `lib/data/contrato-assinar-actions.ts:736` | `anuncio_compartilhar` (outros) | dono | N | interr. | b |
| 37 | `lib/data/contratos-sem-taxa-servidor.ts:60` | `contrato_sem_taxa` (decisão) | dono | N | sempre | — (**sino à parte**, renova) |
| 38 | `lib/data/emergencia-chegada-actions.ts:77` | `emergencia_chegada` (**segurança**) | dono | C | sempre | a |
| 39 | `lib/data/estadia-actions.ts:105` | `estadia_aditivo_proposto`/`_respondido` (decisão); `estadia_remarcada`, `estadia_encerramento_pedido` (outros → decisão, D3) | a outra parte | N | sempre | — (matriz muda) |
| 40 | `lib/data/estadia-actions.ts:647` | `estadia_encerramento_equipe` (admin) | cada admin | N | equipe | b |
| 41 | `lib/data/estadia-convidados-actions.ts:51` | `estadia_convite_ocupante` (só e-mail) | e-mail sem conta | N | sem conta | — |
| 42 | `lib/data/fotos-perfil-actions.ts:110` | `foto_perfil_removida` (decisão) | a pessoa | C | sempre | a |
| 43 | `lib/data/leads-actions.ts:133` | `candidatura_aceita` (outros) | morador | N | **dúvida E1** (recomendo sempre) | — se sempre; b se interr. |
| 44 | `lib/data/manutencao-actions.ts:141` | `manutencao_atualizada` (outros), `manutencao_mensagem` (mensagens) | a outra parte | C | interr. | — |
| 45 | `lib/data/pedidos-actions.ts:70` | `pedido_aceito` → dono, `pedido_resposta` → morador (mensagens) | dono / morador | N (o contacto do dono vem de `0023_owner_notify_contact`) | interr. | b |
| 46 | `lib/data/pedidos-actions.ts:106` | `pedido_confirmado` (outros) | morador, a si mesmo | S | interr. | c |
| 47 | `lib/data/pedidos-actions.ts:398` | `pedido_encerrado` (outros) | os donos que responderam | S | interr. | c |
| 48 | `lib/data/pedidos-admin.ts:67` | `pedido_moderado` (outros) | morador | S | interr. | c |
| 49 | `lib/data/pedidos-admin.ts:156` | `pedido_confirmar_telefone` (decisão) | morador | N | sempre | — |
| 50 | `lib/data/pedidos-compat.ts:150` | `pedido_compativel` (sugestões), sem e-mail | dono | S (+pausa) | interr. | c |
| 51 | `lib/data/propostas-actions.ts:291` | `proposta_recusada` (outros), cópia a quem recusou | quem recusou | S | interr. | c |
| 52 | `lib/data/propostas-actions.ts:352` | `proposta_recebida` (decisão), `proposta_respondida` (outros → decisão, D5) | a outra parte | N | sempre | — (matriz muda) |
| 53–54 | `lib/data/propostas-actions.ts:407, 423` | `proposta_aceita` (outros → decisão, D5) | dono, morador | N | sempre | — (matriz muda) |
| 55 | `lib/data/prova-actions.ts:95` | `nivel_prova_celular` (decisão, só e-mail) | a própria pessoa | N | sempre | — |
| 56 | `lib/data/visitas-video-actions.ts:59` | `visita_pedida`, `visita_remarcada` (decisão); `visita_confirmada`, `visita_pedida_morador` (outros) | a outra parte / o morador | S | por evento | a nas de decisão; c nas outras |
| 57 | `lib/estadia/encerramento-servidor.ts:110` | `contrato_cancelado` (decisão), cancelamento pela equipe | as partes | N | sempre | — (novo) |
| 58 | `lib/estadia/lembrete-bloco-servidor.ts:63` | `bloco_inicio_lembrete` (lembretes) | morador | S (+pausa) | interr. | c |
| 59 | `lib/fotos/foto-repetida-servidor.ts:39` | `documento_recebido` (admin, sem `userId`) | cada admin | S | equipe | — |
| 60 | `lib/identidade/reprovacao-servidor.ts:58` | `verificacao_analise_humana` (admin) | cada admin | N | equipe | b |
| 61 | `lib/identidade/revisao-actions.ts:56` | `verificacao_parada` (lembretes) | a pessoa | C | interr. | — |
| 62 | `lib/internet-medida-servidor.ts:121` | `internet_remedir` (lembretes), `internet_abaixo_medida` (outros) | dono | C | interr. | — |
| 63 | `lib/lembretes/servidor.ts:42` | `parceiro_sem_resposta`, `chamado_fora_promessa` (admin) | cada admin | N | equipe | b |
| 64 | `lib/lembretes/servidor.ts:82` | `verificacao_parada` (lembretes) | a pessoa | C | interr. | — |
| 65–66 | `lib/manutencao-avisos.ts:53, 68` | `manutencao_prazo` (decisão) | dono, morador | S | sempre | a |
| 67 | `lib/messages/ofensas-servidor.ts:36` | `chamado_equipe` (admin) | cada admin | C | equipe | — |
| 68 | `lib/niveis/avisos.ts:20` | `nivel_prova_vencida`, `conforto_pendencia` (decisão) | dono | S | sempre | a |
| 69 | `lib/notifications/alertas-operacionais.ts:56` | alertas (admin) | cada admin | C | equipe | — |
| 70 | `lib/notifications/boas-vindas-servidor.ts:23` | `boas_vindas` (outros, só e-mail) | a pessoa | S | interr. | — (sem sino na matriz) |
| 71 | `lib/notifications/proativos-servidor.ts:244` | os 4 proativos (sugestões) | a pessoa | S (+pausa, +categoria) | interr. | c |
| 72 | `lib/notifications/resumo-semanal-servidor.ts:271` | `saved_search_match`, `pedido_imovel_novo` (sugestões) | morador | S (+pausa) | interr. | c |
| 73 | `lib/parceiros/admin-actions.ts:132` | `parceria_recusada` (outros) | quem pediu | N | interr. | b |
| 74 | `lib/parceiros/admin-actions.ts:223` | `parceiro_selo_nota_removido` (decisão) | parceiro | C | sempre | a |
| 75 | `lib/parceiros/admin-actions.ts:244` | `parceria_convite` | e-mail escrito pelo admin | N | sem conta | — |
| 76 | `lib/parceiros/pedido-servidor.ts:117` | `parceiro_orcamento_recebido`, `parceiro_entrega_feita`, `parceiro_pedido_recusado` (decisão); `parceiro_orcamento_aceito`, `parceiro_horario_confirmado` (outros) | cliente / parceiro | C | por evento | a nas de decisão |
| 77 | `lib/parceiros/solicitacao-actions.ts:102` | `parceria_equipe` (admin) | cada admin | S | equipe | — |
| 78 | `lib/parceiros/solicitacao-actions.ts:166` | `parceria_recebida` (outros) | quem pediu | N | interr. | b |
| 79 | `lib/propostas/pre-aceitacao-servidor.ts:63` | `pre_aceite_*` (decisão, D1) | as partes | N | sempre | — |
| 80 | `lib/respostas/servidor.ts:146` | `new_message` programada, sem e-mail | morador | N | interr. | — (não há e-mail a cortar) |
| 81–82 | `lib/visitas/avisos-servidor.ts:88, 103` | `visita_cancelada` (outros) | a outra parte, o autor | S | interr. | c |
| 83 | `lib/visitas/avisos-servidor.ts:147` | `visita_expirada` (outros) | as partes | S | interr. | c |
| 84 | `lib/visitas/avisos-servidor.ts:193` | `visita_vespera` (lembretes) | as partes | S | interr. | c |
| 85 | `lib/vistoria/servidor.ts:190` | `vistoria_*` de decisão (designada, laudo, sem resposta, avaliador disponível, proposta expirada do dono, concordância recusada) e `vistoria_lembrete`, `vistoria_proposta_expirada` | dono / parceiro / morador | C | por evento | a nas de decisão |
| 86 | `lib/vistoria/servidor.ts:253` | `vistoria_fila_admin`, `vistoria_sem_avaliador` (admin) | cada admin | N | equipe | b |

### Contas de 0.4

Os números são linhas da tabela (chamadas), não eventos. Uma chamada que transporta eventos de duas classes conta em cada classe onde muda.

- **(a) 17:** #2, #3, #10, #12, #13, #14, #23, #32, #38, #42, #56, #65, #66, #68, #74, #76, #85.
- **(b) 12:** #1, #28 (só o `new_lead`), #29, #30, #36, #40, #45, #60, #63, #73, #78, #86.
- **(c) 15:** #3, #11, #46, #47, #48, #50, #51, #56, #58, #71, #72, #81, #82, #83, #84.
- **Em (a) e em (c) ao mesmo tempo:** #3 e #56.
- **Mudam:** 17 + 12 + 15 − 2 = **42**. **Ficam iguais:** 44.

A trava fixa a regra **evento a evento**, não chamada a chamada.

## 2. Os ficheiros do servidor da vistoria (para a adaptação do E959)

O E1161 toca em `src/lib/vistoria/servidor.ts`:
- `:186–193`: o corte do e-mail na leitura do perfil sai, e o `notify()` decide;
- `:253`: o aviso aos admins passa a levar o `userId` do admin.

Toca também em `src/lib/vistoria/laudo-servidor.ts`, só pelos usos de `avisarAdmins` (`:523`, `:596`) se a assinatura mudar.

O PR 3851 (E959) mexe em `vistoria/servidor.ts` (+3/−2) e em `vistoria/regras.ts`. O PR do E1161 declara estas linhas no corpo.

## 3. O que não fiz

- Não li produção. Continua por pedir quantas contas têm `notif_email = false`, e quantas dessas são `is_teste`. É a leitura que dá o tamanho real das linhas (a) e (c): **pedido ao Gerente**.
- Não corri testes nem specs.
- Não reli os 19 C para confirmar que cada um corta o e-mail do destinatário certo. Lidas as linhas de guarda, todas leem o perfil de quem recebe.
