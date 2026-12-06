# ESPEC-E1289 — o contrato não assinado é cancelado, nunca encerrado (para construir)

Base: a cabeça do PR 4310 (cd3a60874), que é o que fica na main depois do merge. Fontes: o levantamento aceite (ORDEM-DUET-1645/1646) e os textos à letra da ORDEM-DUET-1646. **v3:** o D-A, o D-B e o L1 estão decididos (ORDEM-DUET-1668; secção 7). A errata à secção 6 é a ORDEM-DUET-1669. Não há pontos abertos. **v4:** entra a secção 8, o acréscimo T (ORDEM-DUET-1674): a decisão do Daniel sobre a taxa e a consequência registada pelo coordenador (mensagem 91). A secção 8 substitui o X3 da secção 4 e o ponto "cobrança da taxa" da secção 5.

## 1. As frases literais (do coordenador, sem tocar numa letra)
- **R-DINHEIRO** (a recusa na Central): "Este contrato ainda não foi assinado e tem dinheiro registrado: não pode ser cancelado aqui. Ele aparece na Central para a equipe tratar."
- **AVISO-EQUIPE** (às duas partes, uma vez, só no contrato real): "O contrato de {imóvel} foi cancelado pela equipe da Viva antes de ser assinado pelas duas partes." `{imóvel}` = `properties.title`, ou "o imóvel" quando está vazio (a mesma regra de `lerContratosPorAssinar`).
- **MOTIVO** do evento: "cancelado pela equipe antes das assinaturas", com `cancelado_por = 'admin'`.
- **QA**: a frase de sempre, `MSG_QA_SEM_ENCERRAR`, sem texto novo.
- **Assunto do e-mail**: reusa `ASSUNTO_CONTRATO_CANCELADO` ("Contrato cancelado").

## 2. A migração 0381 (`0381_cancelar_pela_equipe_e1289.sql`)
Ficheiros: a migração, `supabase/producao/aplicar-0381.sql` (idempotente, entre begin/commit, regista `'20261203000381','0381_cancelar_pela_equipe_e1289'`), `supabase/producao/rollback/0381_rollback.sql`, e o contador em `docs/e867-documentacao-tecnica.md`. **Aviso ao Gerente com o número antes do push.**

### 2.1 `encerrar_contrato(p_contrato, p_pedido)`, refeita a partir da 0380
Cabeçalho da guarda E1270, recalculado hoje:
```
-- base: public.encerrar_contrato(uuid, uuid) ← 0380 sha256:a30fb2e8074d
-- chamadores: public.encerrar_contrato(uuid, uuid) ← rpc:src/lib/estadia/encerramento-servidor.ts
```
O desenho do A3 é o decidido pelo coordenador em 01/12 (ORDEM-DUET-1658). Sem as duas assinaturas, a função de encerrar devolve o resultado sem efeito, `'nao_assinado'`, e não cancela nada. O cancelamento vive nos chamadores: a conclusão na Central e a jornada. A única mudança no corpo: o `select` do contrato passa a ler também `assinado_proprietario_em` e `assinado_inquilino_em`. Depois do teste `<> 'ativo'`, e antes de qualquer escrita, entra isto:
```
if v_ass_dono is null or v_ass_morador is null then
  return 'nao_assinado';   -- nada muda: nem o contrato, nem o pedido, nem evento
end if;
```
Nenhuma linha do corpo da 0380 sai, por isso não há `-- remove:`. O gatilho `trg_pedido_encerramento_sem_efeito` não se toca. O rollback repõe o corpo da 0380 à letra.

### 2.2 A função nova `cancelar_contrato_pela_equipe(p_contrato uuid, p_pedido uuid, p_autor uuid) returns text`
- **Forma:** `security definer`, `search_path = public`. Leva `revoke all … from public, anon, authenticated` e `grant execute … to service_role`, na migração e no aplicar (R9). Não declara base, porque é nova. O nome não tem sobrecarga.
- **Ordem das trancas:** primeiro o contrato (`select … for update`), depois o pedido (`for update`). É a ordem da 0380 e do gatilho, a lição do 4310.
- **Passos:**
  1. Bloqueia o contrato. Se não existe, devolve `'nao_encontrado'`.
  2. Com `p_pedido`: bloqueia o pedido. Se não é deste contrato, devolve `'nao_encontrado'`. Se não está aberto nem em condução, devolve `'ja_resolvido'`.
  3. Se o status do contrato não é `'ativo'`, devolve `'nao_ativo'`. Não escreve nada: a Central chegou aqui depois do `encerrar_contrato`, que já tratou o "não ativo".
  4. Com as duas assinaturas, devolve `'assinado'`. Não escreve nada.
  5. O dinheiro, com a mesma regra da 0377 (um pagamento não anulado, um acerto, ou a taxa `comissao` paga da mesma proposta), devolve `'com_dinheiro'`. Não escreve nada.
  6. Com `p_pedido`, aplica **D-A** (secção 7). Se for "concluído", o pedido passa a `concluido` com `resolvido_motivo` = MOTIVO, `resolvido_em` e `atualizado_em` = now(), ANTES da mudança do contrato, como o D1 da 0380.
  7. `update contratos set status = 'cancelado', cancelado_por = 'admin'`.
  8. Grava o evento `contrato_cancelado` com `autor_id = p_autor` e `dados = {motivo: MOTIVO, pedido: p_pedido}`.
  9. Devolve `'cancelado'`.
- **O que não precisa de corrida própria:** a política da 0379 recusa a inserção de um pagamento pelo dono num contrato não assinado. O `service_role` passa por cima dessa política, mas só o usam as sementes e as provas. A taxa paga depois do cancelamento cai na linha 3c que já existe (`lerCanceladosComTaxaPaga`). Uma assinatura que chega ao mesmo tempo espera pela tranca do contrato e, depois disso, ou o cancelamento já correu ou a função devolve `'assinado'`.

## 3. A aplicação
- **`src/lib/estadia/encerramento-servidor.ts`:**
  - `ResultadoEncerramento` ganha `"nao_assinado"`, sem consequências.
  - Nasce `cancelarContratoPelaEquipe(admin, { contratoId, adminId, pedido?, avisar })`. Chama a rpc e devolve `"cancelado" | "com_dinheiro" | "assinado" | "nao_ativo" | "ja_resolvido" | "nao_encontrado" | "erro"`.
  - Só com `"cancelado"` corre `cancelarProgramadas(admin, id, "contrato_cancelado")`. A seguir, só se `avisar`, envia AVISO-EQUIPE uma vez a cada parte, pelo `notify` com `event: "contrato_cancelado"`, como `cancelarContratosMortos`.
  - Não há ENC nem evento `contrato_encerrado`.
- **Central** (`atualizarPedidoEncerramento`, em `src/lib/data/estadia-actions.ts`), só no ramo `concluido`:
  - O `encerrarContrato` devolve `"nao_assinado"`. Então chama `cancelarContratoPelaEquipe(…, { pedido, avisar: !contratoDeTeste })`.
    - `"cancelado"` devolve ok;
    - `"com_dinheiro"` devolve `{ ok: false, erro: R-DINHEIRO }` e nada muda;
    - `"assinado"` (alguém assinou entre as duas chamadas) chama `encerrarContrato` **uma vez mais** e segue o resultado dele;
    - os outros resultados seguem os mapas que já existem (`MSG_PEDIDO_RESOLVIDO`, `MSG_ENCERRAMENTO_SEM_LEITURA`).
  - O `logModeracao` passa a gravar `cancelar_contrato_nao_assinado` quando cancela.
- **O "contrato de teste"** é o mesmo critério da jornada: o inquilino `is_teste` e o anúncio de teste. O contrato de teste nunca leva aviso.
- **Jornada** (`encerrarJornadasAnteriores`, em `src/lib/data/jornada-teste-actions.ts`):
  - Para cada contrato ativo de teste, chama `encerrarContrato`. Com `"nao_assinado"`, chama `cancelarContratoPelaEquipe(…, { avisar: false })`, sem pedido.
  - A contagem separa `encerrados` e `cancelados`. As duas portas devolvem os dois números, e a linha do `logModeracao` também.
  - O contrato de teste com dinheiro fica ativo e é contado como `retidos`. A frase da tela para os `retidos` é **PROPOSTA DE TEXTO**: "{n} contrato(s) de teste ficaram ativos: têm dinheiro registrado." Vai ao coordenador no PR.
- **Guarda de QA:** não muda. As três portas já chamam `recusaQaNoEncerramento` antes de qualquer escrita. A trava prova que recusa também quando o resultado seria cancelar.
- **Ranking:** nada a mudar. A 0196 só penaliza `'proprietario'`.
- **Linha 2 da Central** (`lerTaxasEmAbertoDeCancelados`): depende de **D-B**. Se aparecem, nada muda no código (a leitura já apanha todo o `contrato_cancelado`) e só o comentário "pela rotina" passa a "pela rotina ou pela equipe". Se não aparecem, a leitura filtra `dados->>motivo` diferente de MOTIVO.

## 4. As travas, vermelhas primeiro (commit da trava antes do produto)
**Prova executada** (`tests/e2e/fixtures/prova-0381.ts` e o spec `t18xx-0381-cancelar-pela-equipe-executada`), num banco descartável: aplicar, reaplicar sem efeito, rollback.
- **P1** `encerrar_contrato` com as duas assinaturas vazias, só com a do dono, ou só com a do morador: devolve `nao_assinado` e o contrato, o pedido e os eventos ficam iguais. Com as duas assinaturas, encerra como na 0380 (os 49 casos da prova da 0380 continuam verdes).
- **P2** `cancelar_contrato_pela_equipe` no não assinado e sem dinheiro: devolve `cancelado`, com `cancelado_por = 'admin'`, um evento, MOTIVO e o autor. Repetir devolve `nao_ativo` e não grava um segundo evento.
- **P3** Com dinheiro: um pagamento não anulado, um acerto, ou uma taxa paga devolvem `com_dinheiro` e nada muda. Com um pagamento anulado ou uma taxa pendente ou vencida, cancela.
- **P4** Com as duas assinaturas devolve `assinado`; o contrato não ativo devolve `nao_ativo`; nada muda em nenhum dos casos.
- **P5** Com o pedido, segue D-A: "concluído" com MOTIVO, ou "sem efeito" pelo gatilho. Com o pedido de outro contrato, devolve `nao_encontrado`. Com o pedido já resolvido, devolve `ja_resolvido`.
- **P6** `authenticated` e `anon` não executam a função. `service_role` executa.
- **P7a** Corrida em duas sessões reais: cancelar ao mesmo tempo que assinar dá um só desfecho e nenhum deadlock.
- **P7b** O K2 do cancelamento, em duas sessões reais: o cancelamento pela Central (com pedido) e um update do contrato ao mesmo tempo, pelo caminho do gatilho. Não pode haver deadlock. Desfecho: o contrato cancelado e o pedido concluído (com D-A), ou a outra sessão ganha e a função devolve `nao_ativo`.
- **P10** (reforço 1 da Pista 3) A 0381 re-prova a 0380. Sobre o banco com a 0381 aplicada correm outra vez:
  - a t1834 inteira (os 49 casos);
  - o fecho das corridas K1 e K2 da Pista 3 (fixture e spec do fecho-4310);
  - o F-D4 (`fecho-4310.test.ts`).
  A reconstrução mantém, provados e não presumidos: o "sem efeito", o "já resolvido", o gatilho e a ordem contrato antes do pedido.
- **P8** Guarda E1270: `tests/migracoes` verde, e a base, os chamadores e o revoke conferidos.
- **P9** O rollback repõe a 0380 (o `nao_assinado` deixa de existir) e apaga a função nova. Os dados ficam válidos.

**Ações reais sobre o banco falso** (harness `e1275-harness`, com os gémeos da 0381 em `src/lib/testes/banco-falso.ts`). O teste novo é `src/lib/estadia/e1289-cancelar-pela-equipe.test.ts`.
- **A1** Central, contrato real não assinado: o pedido segue D-A, o contrato fica `cancelado` e `'admin'`, e há exatamente um aviso a cada parte com AVISO-EQUIPE. Não há ENC nem `contrato_encerrado`. As programadas são canceladas.
- **A2** Central, não assinado com dinheiro (os três tipos): devolve R-DINHEIRO à letra; o contrato, o pedido, os eventos e os avisos ficam iguais.
- **A3** Central, alguém assina entre as duas chamadas: o contrato encerra (o `assinado` leva a uma nova tentativa de encerrar, uma só).
- **A4** Jornada: os contratos assinados encerram, os não assinados são cancelados sem aviso nenhum e os que têm dinheiro ficam retidos. As contagens batem nas duas portas.
- **A5** QA, pelas três marcas e nas três portas, com um contrato não assinado: recusa com a frase e nada muda.
- **A6** Contrato de teste cancelado pela Central: sem aviso.
- **S1** Fonte estática: ninguém escreve `status: 'cancelado'` à mão em `src/`; o cancelamento só passa pela rpc.

**Emenda da ORDEM-DUET-1665** (as reconciliações da Pista 3, aceites pelo Gerente):
- **X1** A regra da 0176: o contrato cancelado pela equipe solta o imóvel. A trava tem uma parte na prova da 0381 e outra na ação:
  - **na prova da 0381**, depois de `cancelar_contrato_pela_equipe` devolver `cancelado`, uma jornada nova no mesmo anúncio nasce logo a seguir. O índice e a regra da 0176 não a recusam;
  - **na ação**, a mesma sequência corre sobre o banco falso: a Central cancela, e uma jornada nova no mesmo anúncio cria-se sem erro.
- **X2** O gémeo falso é igual ao SQL. A mesma tabela de casos corre na prova executada da 0381 e nas cópias JS dos gémeos (`src/lib/testes/banco-falso.ts`), com o mesmo resultado nas duas.
  - A tabela é uma só lista de casos, partilhada pelos dois lados. Cobre as duas assinaturas, só uma e nenhuma; com dinheiro (os três tipos) e sem dinheiro; o pagamento anulado; a taxa pendente ou vencida; o contrato não ativo; o pedido de outro contrato; o pedido já resolvido; e o pedido com D-A.
  - A saída esperada de cada caso fica escrita uma vez. Um caso que dê um resultado no SQL e outro no JS deixa a trava vermelha.
- **X3** (ATIVO: o D-B saiu "aparecem", na ORDEM-DUET-1668) Um caso executado prova duas coisas:
  - o contrato cancelado pela equipe, com uma taxa pendente, aparece na linha calculada "taxa em aberto de contrato cancelado" (`lerTaxasEmAbertoDeCancelados`);
  - a leitura da linha não escreve nada na cobrança: as taxas, os pagamentos e os eventos ficam iguais antes e depois.

  (A forma inversa, para "não aparecem", sai: o D-B está decidido.)

**Mutantes, um a um, sobre a cabeça commitada:**
- cancela com dinheiro (um mutante por cada tipo de dinheiro);
- `encerrar_contrato` sem a guarda das assinaturas;
- `cancelado_por` vazio;
- o aviso sai duas vezes, sai na jornada ou sai no contrato de teste;
- a QA passa no cancelamento;
- a ordem das trancas invertida;
- o `assinado` sem a nova tentativa;
- D-A trocado;
- (X1) o cancelamento pela equipe deixa o imóvel preso, por exemplo com um estado que a regra da 0176 conta como ativo;
- (X2) o gémeo JS diverge do SQL num caso da tabela, por exemplo ao contar o pagamento anulado como dinheiro;
- (X3) a leitura da linha filtra o motivo da equipe, ou escreve na cobrança;
- (reforço 3 da Pista 3) a ordem interna da função nova: o pedido conclui DEPOIS de o contrato mudar. O gatilho da 0380 apanharia o pedido ainda aberto e deixá-lo-ia em `sem_efeito`. A trava P5/A1 tem de matar este mutante: exige o pedido `concluido` com MOTIVO e nunca `sem_efeito`, e exige que não haja evento `encerramento_sem_efeito`.

**Asserções a declarar no PR** (lidas, não presumidas):
- t1834 da 0380: o `encerrar_contrato` com uma assinatura vazia passa de `encerrado` a `nao_assinado`, se a prova o usar;
- `e1275-encerramento-unico`, `e1275-qa-tres-marcas`, `e1260-pedido-encerramento` e `fecho-4310`: as massas sem assinaturas ganham as duas assinaturas, ou passam a esperar o cancelamento;
- a t210.

## 5. O que fica fora
- O E1288 (o ENC em falta).
- ~~A cobrança da taxa dos cancelados, que é a decisão pendente do Daniel.~~ (v4: decidida; entra pela secção 8.)
- Os textos novos além de R-DINHEIRO, AVISO-EQUIPE e da PROPOSTA dos `retidos`.

## 6. Ordem de construção
O merge do 4310 e as decisões D-A e D-B, depois, por esta ordem:
1. Ramo a partir da main.
2. O commit vermelho: P1–P9, A1–A6, S1, **X1, X2 e X3**. Os três falham sem o produto:
   - o X1 porque a função nova não existe;
   - o X2 porque os gémeos da 0381 não existem;
   - o X3 porque não há cancelado pela equipe para a linha mostrar.

   O **P10** é regressão, porque re-prova a 0380. Pode nascer verde e não conta como trava vermelha. (Errata v3: é a nota da Pista 3 à secção 6, na ORDEM-DUET-1669.)
3. A 0381, com o aplicar, o rollback, a guarda e o contador.
4. O aviso ao Gerente com o número.
5. A aplicação.
6. Os mutantes.
7. O PR em draft.
8. Os três portões.
9. A mordida da Pista 3.
10. PRONTO, com a saída colada.

## 7. Pontos abertos — DECIDIDOS (ORDEM-DUET-1668, coordenador)
- **D-A: concluído.** O pedido passa a `concluido` com MOTIVO, gravado pela função antes de o contrato mudar, dentro da tranca contrato → pedido da 0381. A alternativa `sem_efeito` não entra.
- **D-B: aparecem.** Os cancelados pela equipe aparecem na linha "taxa em aberto de contrato cancelado". Só muda o comentário da leitura, e o X3 fica ativo. O que se faz com a taxa continua a ser decisão do Daniel, fora do E1289.
- **L1: a leitura conservadora está aprovada.** O pedido aberto na fila de encerramentos é a presença do contrato na Central antes da âncora. Não há mudança de código.

O registo original das propostas segue abaixo, só para histórico.
- **D-A** (coordenador), o estado do pedido quando a Central cancela. Proposta: `concluido`, com MOTIVO, gravado pela função antes do contrato mudar. A alternativa é `sem_efeito` pelo gatilho da 0380.
- **D-B** (coordenador), se os cancelamentos pela equipe aparecem na linha "taxa em aberto de contrato cancelado". Proposta: aparecem.
- **L1** (lacuna nova, achada ao escrever esta especificação, e por isso tenho de a levar antes de construir): R-DINHEIRO diz "Ele aparece na Central para a equipe tratar". Mas a linha 1 da Central (`lerNaoAssinadosComDinheiro`, em `contrato-morto-servidor.ts:160`) só mostra o não assinado com dinheiro **depois da âncora da entrada**. Quando a Central recusa antes da entrada, o contrato não aparece em lado nenhum até à âncora. Nesse intervalo, a frase não é verdade.
  - Leitura conservadora, que proponho: o contrato recusado continua a aparecer na fila de encerramentos, porque o pedido fica aberto, e esse é o "aparece na Central". Nada muda no código.
  - Alternativa: alargar a linha 1 aos não assinados com dinheiro e pedido de encerramento aberto, antes da âncora.
  - A decisão é de quem é dono da frase.


## 8. Acréscimo T — a taxa do contrato cancelado sem as duas assinaturas (v4, ORDEM-DUET-1674)

**A decisão (Daniel), à letra da ordem:** não se cobra a taxa quando o contrato é cancelado sem as duas assinaturas, e as cobranças em aberto cancelam-se. **A consequência (coordenador, mensagem 91):** a linha do D-B passa a ser "taxas a cancelar". O contrato aparece lá só até a cobrança ser cancelada, e depois sai.

Vale para os dois caminhos que cancelam o contrato sem as duas assinaturas:
- o cancelamento pela equipe (E1289, `cancelar_contrato_pela_equipe`, a Central e a jornada);
- o contrato que morre sem ninguém assinar (E1283, `cancelar_contrato_morto`, a rotina de hora a hora).

### 8.1 A migração 0382 (`0382_cancelar_taxa_de_cancelado_e1289.sql`)
Ficheiros: a migração, `supabase/producao/aplicar-0382.sql` (idempotente, entre begin/commit, regista `'20261203000382','0382_cancelar_taxa_de_cancelado_e1289'`), `supabase/producao/rollback/0382_rollback.sql`, e o contador em `docs/e867-documentacao-tecnica.md`. **Aviso ao Gerente com o número antes do push.** A 0381 não se toca: o diff do dinheiro fica separado para a leitura do coordenador.

- **`cobrancas_fechamento`:**
  - o check do status passa de `pendente | pago | vencido` (0058) para `pendente | pago | vencido | cancelado`;
  - duas colunas novas: `cancelada_em timestamptz` e `cancelada_de text` (o status de onde saiu: `pendente` ou `vencido`, com check). A segunda serve o rollback, que devolve cada linha ao status de onde saiu.
- **`contrato_eventos`:** o check dos tipos é refeito com os 17 tipos da 0380 e mais `taxa_cancelada`.
- **A função nova `cancelar_taxa_de_cancelado(p_contrato uuid, p_autor uuid, p_origem text) returns text`:**
  - `security definer`, `search_path = public`; `revoke all … from public, anon, authenticated`; `grant execute … to service_role`. Não declara base, porque é nova.
  - `p_origem` só aceita `equipe`, `rotina` ou `central`. Qualquer outra recusa com `22023`.
  - Passos:
    1. Bloqueia o contrato (`for update`). Se não existe, devolve `'nao_encontrado'`.
    2. Se o status não é `'cancelado'`, devolve `'nao_cancelado'`. Não escreve nada.
    3. Com as duas assinaturas, devolve `'assinado'` e não escreve nada. A decisão do Daniel é só para o contrato cancelado **sem** as duas assinaturas: o contrato assinado e depois cancelado por outro caminho não entra.
    4. **A escrita, uma só:** um único `update cobrancas_fechamento set status = 'cancelado', cancelada_em = now(), cancelada_de = status where tipo = 'comissao' and lead_id = <do contrato> and proposta_id is not distinct from <do contrato> and status in ('pendente', 'vencido') returning …`. O filtro do status está na própria escrita. Uma taxa `pago` nunca é tocada, nem numa corrida com o webhook: o `update` relê a linha depois da tranca.
    5. Se a escrita apanhou a linha, grava o evento `taxa_cancelada` no contrato, com `autor_id = p_autor` (vazio na rotina) e `dados = {cobranca, de, origem}`. Devolve `'cancelada'`.
    6. Se não apanhou nada, não escreve nada e devolve `'paga'` (há a taxa paga), `'ja_cancelada'` (já estava cancelada) ou `'sem_taxa'`.
  - **Não se repete:** a segunda corrida não encontra `pendente` nem `vencido`. Devolve `'ja_cancelada'`, não grava um segundo evento e não muda `cancelada_em`.

### 8.2 O webhook do Asaas
Hoje o aviso `PAYMENT_OVERDUE` escreve `status = 'vencido'` pela `externo_id`, sem olhar ao status. Isso ressuscitaria uma taxa cancelada na linha. O `atualizarCobranca` da rota passa a escrever `vencido` só onde o status é `pendente` ou `vencido`. O `pago` continua a entrar sempre: dinheiro recebido num contrato que não seguiu cai na linha 3c que já existe (`lerCanceladosComTaxaPaga`, lote 62).

### 8.3 A aplicação
- **`cancelarTaxaDeCancelado(admin, { contratoId, autorId, origem })`**, em `src/lib/contrato/contrato-morto-servidor.ts`, chama a rpc e devolve o resultado dela, ou `"erro"`.
- **Cancelamento pela equipe** (`cancelarContratoPelaEquipe`): depois de `"cancelado"`, chama `cancelarTaxaDeCancelado` com `origem: "equipe"` e o autor do admin, antes das programadas e do aviso. Uma falha aqui não desfaz o cancelamento. Fica registada no log, e o contrato fica na linha "taxas a cancelar" até a equipe a cancelar.
- **Contrato morto** (`cancelarContratosMortos`): depois de `cancelar_contrato_morto` devolver true, chama com `origem: "rotina"` e o autor vazio. O comentário "A rotina nunca mexe na cobrança da taxa" sai.
- **A jornada de teste** passa pelo `cancelarContratoPelaEquipe`, por isso cancela a taxa de teste da mesma forma.
- **A linha da Central** (o D-B):
  - a leitura passa a `lerTaxasACancelar`: a taxa `pendente` ou `vencido` de um contrato cancelado (pelo evento `contrato_cancelado`) **sem as duas assinaturas**;
  - o título e o rótulo do filtro passam a "Taxa a cancelar de um contrato cancelado" (**PROPOSTA DE TEXTO**). A chave do filtro (`taxa_em_aberto_contrato_cancelado`) não muda, para não partir os links;
  - a acção continua a ser "Ver o contrato", que leva a `/admin/contratos/{id}`.
- **A acção da página do contrato (admin):** com o contrato cancelado e uma taxa a cancelar, aparece o botão "Cancelar a cobrança da taxa" (**PROPOSTA DE TEXTO**). Pede confirmação na página e chama a acção de servidor `cancelarTaxaPelaCentral(contratoId)`. A acção:
  - exige admin (`ehAdmin`);
  - chama a rpc com `origem: "central"`;
  - grava `logModeracao("cancelar_taxa_contrato_cancelado")` quando cancela;
  - escreve sempre o resultado na tela, com quatro frases (**PROPOSTA DE TEXTO**):
    - `cancelada`: "Cobrança da taxa cancelada.";
    - `ja_cancelada`: "A cobrança da taxa já estava cancelada.";
    - `paga`: "A taxa já foi paga: a cobrança não foi alterada. O caso aparece na Central.";
    - os outros resultados: "Não foi possível cancelar a cobrança da taxa. Tente de novo."

### 8.4 As travas (vermelhas primeiro)
**Prova executada** (`tests/e2e/fixtures/prova-0382.ts`, spec `t1836-0382-cancelar-taxa-executada`), num banco descartável: aplicar, reaplicar sem efeito e rollback. Os casos são uma tabela única, `src/lib/testes/casos-0382.ts`, que corre também sobre o gémeo JS do banco falso (a disciplina do X2).
- **T1 (ponto 1):** a taxa `pendente` ou `vencido` de um cancelado sem as duas assinaturas passa a `cancelado`, com `cancelada_em` e `cancelada_de`. Na segunda corrida:
  - devolve `ja_cancelada`;
  - não há segundo evento;
  - `cancelada_em` fica igual.
- **T2 (ponto 2):** a taxa paga nunca é tocada.
  - Num cancelado, a linha `pago` fica igual campo a campo e a função devolve `paga`.
  - Numa corrida em duas sessões reais (o `pago` do webhook contra a função): o desfecho é `pago` ou a sequência `cancelado` → `pago`. Nunca `cancelado` por cima de `pago`, e nenhum deadlock.
- **T3 (ponto 3):** a escrita grava um só evento `taxa_cancelada`, com o autor, a cobrança, o status de origem e a origem. Os casos que não escrevem não gravam evento.
- **T4:** nada se escreve nos casos `assinado` (cancelado com as duas assinaturas), `nao_cancelado` (contrato ativo ou encerrado), taxa de outra proposta, ou `sem_taxa`.
- **T5:** `authenticated` e `anon` não executam a função; `service_role` executa. A origem inválida recusa com `22023`.
- **T6:** o rollback devolve cada taxa cancelada ao status de onde saiu, refaz os checks da 0058 e da 0380, e apaga as colunas, o evento do check e a função. Os dados ficam válidos.
- **T7:** o `cancelar_contrato_pela_equipe` (0381) e o `cancelar_contrato_morto` (0377) seguidos da função, no mesmo banco, sobre os dois caminhos.

**Ações reais sobre o banco falso:**
- **A7:** a Central cancela o contrato real não assinado com a taxa pendente. A taxa fica `cancelado`, com um evento `taxa_cancelada` de origem `equipe` e o autor do admin.
- **A8:** a rotina do contrato morto, com a taxa vencida, cancela a taxa, com origem `rotina` e o autor vazio.
- **A9:** a taxa paga continua `pago` nos dois caminhos, e o contrato com taxa paga nem é cancelado (a regra do dinheiro).
- **X3 (reescrito, ponto 4):**
  1. Um cancelado sem as duas assinaturas, cuja taxa falhou ao cancelar, aparece na linha "taxas a cancelar".
  2. A leitura da linha não escreve nada.
  3. A acção a partir da linha é a escrita deliberada do ponto 1: a acção da Central cancela a taxa.
  4. Depois disso a linha fica vazia.
  5. Uma segunda acção devolve `ja_cancelada` sem escrever.
- **W1:** o aviso `PAYMENT_OVERDUE` não muda uma taxa `cancelado`; o `PAYMENT_RECEIVED` muda-a para `pago`. É estático na rota e unitário no gémeo.
- **S2:** fonte estática. Ninguém em `src/` escreve `status: "cancelado"` numa cobrança à mão: só a rpc.

**Mutantes, um a um, sobre a cabeça commitada:**
- a escrita sem o filtro do status, que toca a `pago`;
- a escrita repetida grava um segundo evento;
- sem evento;
- o filtro da proposta tirado;
- a guarda das assinaturas tirada;
- a Central não chama a função;
- a rotina não chama a função;
- a linha continua a mostrar a taxa cancelada;
- o webhook `vencido` sem a guarda;
- o gémeo JS diverge do SQL num caso da tabela.

### 8.5 Dúvidas (para o coordenador, no PR)
- **Q1 — a cobrança no Asaas:** a função cancela a cobrança **no banco**. A cobrança do Asaas, com o link do PIX ao dono, continua viva lá, e se o dono pagar o dinheiro entra como `pago`, na linha 3c. Leitura conservadora: este PR não chama a API do Asaas, porque isso é uma escrita externa com a chave de produção. Cancelar também no Asaas (`DELETE /payments/{id}`) seria um item próprio, se o coordenador o quiser.
- **Q2 — o aviso ao dono:** não há aviso de "taxa cancelada" ao dono. O texto seria novo, e por isso fica fora sem palavra do coordenador.
