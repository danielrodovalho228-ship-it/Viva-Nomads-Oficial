# Pauta L2, peça 5: avaliadores credenciados

**Chave:** tudo o que o dono e o morador veem está atrás de `VISTORIA_ATIVA`, que está **desligada** (`src/lib/flags.ts:88-94`). As exceções são a lista piloto e o cookie do laboratório (`src/lib/vistoria/chave.ts:10-47`).
- O credenciamento e o admin funcionam com a chave desligada.
- A chave só liga com três condições: tabela de preço na cidade, pelo menos `MIN_AVALIADORES_ATIVOS = 2` avaliadores ativos e o **parecer do item 14 (Dra. Beatriz)** (`src/lib/vistoria/regras.ts:149-169`).
- Esta peça é a pauta desse item 14.

## O que o código faz hoje
- **Quem pode ser avaliador:** precisa de CNPJ («CPF não é aceito»), identidade verificada, comprovação de experiência, aceite do código de conduta e cidade (`regras.ts:250-259`).
  - Estados: solicitado, em teste, ativo, suspenso e descredenciado. Passar de «em teste» a «ativo» pede um admin com login em dois passos (`regras.ts:180,262-272`).
- **Código de conduta, versão 2026-10-23:** independência, declarar vínculos com o dono, sigilo e o mínimo de fotos (`regras.ts:184-193`).
- **Escolha:** pela decisão E682 do Daniel, o sistema sugere, o dono escolhe, e valor e prazo vêm na proposta do avaliador (`src/lib/vistoria/escolha.ts:13,174`).
  - Ficam de fora os impedidos: quem prestou serviço ao dono nos últimos 12 meses ou tem relação com ele (`escolha.ts:24`).
- **Dados que o avaliador vê:** bairro e cidade antes do aceite da proposta; o endereço completo depois (`src/lib/vistoria/pedido-avaliador.ts:10,166-174`).
- **Pagamento:** o dono paga. `FRASE_PAGA_AVALIACAO` = «Você paga a avaliação, não o resultado.» (`regras.ts:24-26`).
  - Com `PAGAMENTO_PARCEIROS_ATIVO` desligada, o dono paga direto ao avaliador e a plataforma só registra.
  - A taxa de serviço do parceiro, `TAXA_SERVICO_PARCEIRO` (`src/lib/parceiros/regras.ts:78`), fica registrada e não é cobrada.
- **Laudo:**
  - Validade de `VALIDADE_LAUDO_MESES` meses (`src/lib/vistoria/laudo.ts:24`).
  - Resultado: aprovado, com ressalvas (até 3, com 15 dias para corrigir) ou reprovado.
  - O selo «· vistoriado» só aparece com laudo aprovado, dentro do prazo e sem strike (`src/lib/vistoria/laudo.ts:20-25,163-168`).
- **Contestação:** o dono contesta uma vez, em `DIAS_CONTESTACAO` dias (`src/lib/vistoria/laudo.ts:22`), e um segundo avaliador faz nova avaliação (`laudo.ts:170-174`).
  - «Quem perde paga»: o dono paga o segundo avaliador. Se o segundo laudo lhe der razão, o primeiro avaliador devolve esse valor (`laudo.ts:179-188`).
  - O comentário marca isto como proposta: «o Daniel confirma».
- **Strikes do dono, não do avaliador** (`src/lib/vistoria/strikes.ts:6-8,104-125`):
  - 1.º strike: o anúncio perde «vistoriado».
  - 2.º: último aviso.
  - 3.º: todos os anúncios do dono saem da busca.
  - Expiram em 12 meses; o strike contestado fica suspenso.
- **Auditoria dos avaliadores:** 10% dos laudos são sorteados. Dois «não confere» em 12 meses geram uma proposta de descredenciamento ao admin (`regras.ts:589-606`).

## O que dizem os textos
- **/parceiros/avaliadores** (`src/app/(public)/parceiros/avaliadores/page.tsx:53-56`):
  - «Escolhido pelo proprietário… Você define o seu próprio valor e prazo.»
  - «Laudo assinado por você… pelo modelo da Viva, que guarda o registro (número e hash).»
  - «Sem suspensão automática e sem descredenciamento por decisão da Viva».
- **Enquanto a chave está desligada:** «Os pedidos reais de avaliação ainda não estão abertos…» (`src/config/taxa-servico-parceiros.ts:59`).
- **Termos:** não falam de avaliadores, do laudo nem dos strikes.

## Contradições
1. **Quem escolhe:** o cabeçalho de `src/lib/vistoria/regras.ts:6` ainda diz «A Viva designa… o dono NUNCA escolhe». A decisão E682 e a página pública dizem que o dono escolhe. O cabeçalho é anterior.
2. **Quem define o preço:**
   - O cabeçalho de `regras.ts:7` e o código de conduta (`:187`, «sem aceitar nada além do valor da tabela») falam de tabela do admin. O código de conduta ainda é mostrado ao avaliador.
   - A página pública diz «Você define o seu valor».
3. **Quem emite o laudo:** `src/lib/vistoria/laudo-actions.ts:28` diz que o laudo é «emitido pela PLATAFORMA»; a página pública diz que é emitido e assinado pelo avaliador.
4. **Suspensão:** a página pública diz «Sem suspensão automática». O código tem `suspendePorAusencias`, que suspende com 2 faltas em 90 dias (`regras.ts:499-531`), mas hoje ninguém chama a função fora dos testes.

## PROPOSTA DE TEXTO (Termos, seção nova «Avaliação do imóvel», só quando `VISTORIA_ATIVA` ligar)
> A avaliação do imóvel é feita por um avaliador credenciado, independente do proprietário e do morador. A Viva sugere os avaliadores da cidade e o proprietário escolhe; quem tem relação com o proprietário ou com o imóvel fica de fora. O avaliador propõe o valor e o prazo, faz a visita e emite o laudo pelo modelo da Viva, que guarda o registro. O proprietário paga a avaliação, não o resultado. O laudo vale por {VALIDADE_LAUDO_MESES} meses. O proprietário pode contestar o laudo uma vez, em até {DIAS_CONTESTACAO} dias; um segundo avaliador credenciado faz nova avaliação, [regra de quem paga, conforme o parecer]. [Strikes, conforme o parecer.]

## O que se pede ao parecer (item 14)
- **Vínculo:** com CNPJ, escolha pelo dono e preço próprio, o avaliador fica fora de qualquer relação de emprego ou de intermediação com a Viva? A Viva responde pelo laudo que guarda?
- **Quem emite o laudo:** o avaliador, como diz a página pública, ou a plataforma, como diz o comentário do código? Isso muda a responsabilidade.
- **«Quem perde paga»:** a devolução pelo primeiro avaliador pode ser regra dos Termos e do contrato de credenciamento?
- **Strikes do dono:** tirar todos os anúncios da busca ao 3.º strike é uma sanção que os Termos podem prever? Com que direito de resposta?
- **Suspensão por faltas:** a página pública promete «sem suspensão automática». A regra das 2 faltas pode existir com revisão humana, ou sai?
