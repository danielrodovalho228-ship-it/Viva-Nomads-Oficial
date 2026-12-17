# Pauta L2, peça 4: regra contra golpes

## O que o código faz hoje (tudo ativo, sem chave)
- **Regra fechada:** `CONTATO_NUNCA_TROCADO` = «telefone, e-mail e redes sociais nunca são trocados» (`src/config/textos-regulados.ts:25`).
  - Também é usada em `FRASE_CONVERSA_CHAT` e `NOTA_CONTATO_MENSAGENS`.
- **Máscara no chat:** antes de gravar a mensagem, o filtro troca telefones (10 a 13 dígitos), e-mails, links de WhatsApp e Telegram, redes sociais e @ por «[contato protegido]» (`src/lib/messages/contact-guard.ts:124-205`; `src/lib/data/actions.ts:2157`).
  - Qualquer link de fora do site vira «[link protegido]».
  - A mensagem segue, com o aviso `GUARD_NOTICE`.
- **CPF ou RG na mensagem:** o envio é bloqueado (`actions.ts:2159`).
- **Respostas rápidas** com contato são recusadas (`src/lib/respostas/regras.ts:22-30`).
- **Texto do pedido de moradia:** contato bloqueia a publicação, com `CONTATO_AVISO` (`src/lib/pedidos/pedidos.ts:115-151`).
- **Alerta de PIX:** quem recebe uma mensagem que fala de PIX ou dados bancários vê o alerta «Antes do contrato assinado, não pague nem transfira nada…» (`src/lib/seguranca/antigolpe.ts:19-40`).
  - O alerta só avisa: não bloqueia nem guarda o texto (`:4`).
  - Sai quando há contrato assinado pelas duas partes (`:54-66`).
- **Regras escritas:**
  - `REGRA_ANTIGOLPE`: «A Viva nunca pede para instalar programas, … nunca pede senhas ou códigos…».
  - «A Viva nunca pede PIX ou pagamento fora do contrato».
  - «Desconfie de quem pedir sinal antes de assinar.» (`antigolpe.ts:10-17`).
- **Denúncia:**
  - De anúncio: uma por conta e por anúncio. O motivo «Pediu pagamento ou contato fora da Viva» tem prioridade máxima (`src/lib/saida/regras.ts:198,210-213`), e o anúncio não sai da busca (`src/lib/saida/acoes.ts:149`).
  - De conversa: abre um chamado de segurança com prioridade máxima (`src/lib/data/denuncia-conversa-actions.ts:7-41`).
- **Sanção:** não há sanção automática por tentativa de trocar contato ou de golpe.
  - Termos ofensivos só geram aviso. No 3.º «enviar mesmo assim» em 30 dias, os admins são avisados (`src/lib/messages/ofensas.ts`, `LIMITE_AVISO_ADMIN`).

## O que dizem os textos
- **/seguranca:** a lista de golpes comuns e «Desconfie de quem pede pagamento fora do contrato ou fora da conversa da Viva» (`src/app/(public)/seguranca/page.tsx:20-46,102`).
- **Privacidade §4** (L1, 17/12): «… ${CONTATO_NUNCA_TROCADO}, e a conversa segue toda pela plataforma.»
- **Termos:** dizem que o aluguel é pago direto ao proprietário (`src/app/(public)/termos/page.tsx:50-53`), mas não têm regra de contato, de chat nem de denúncia.

## Contradições
1. **/seguranca** (`page.tsx:130-133`) diz «proteger telefone e e-mail **até o momento certo**». Isso sugere que o contato aparece mais tarde, contra `CONTATO_NUNCA_TROCADO`.
2. **Comentário em `src/lib/data/actions.ts:2154-2156`** diz que «o contato direto só é liberado no fluxo oficial (após o aceite do proprietário)». O próprio filtro diz que nunca se troca, nem depois do aceite (`contact-guard.ts:6-8`).

Os dois são texto e comentário. O comportamento do código é um só: nunca se troca contato.

## PROPOSTA DE TEXTO
**Termos, secção nova «Conversa e segurança»:**
> A conversa entre proprietário e morador acontece toda na plataforma; {CONTATO_NUNCA_TROCADO}. Telefones, e-mails, redes sociais e links externos escritos na conversa aparecem como «contato protegido». CPF e RG não podem ser enviados na conversa. A Viva nunca pede PIX ou pagamento fora do contrato, nem senhas ou códigos. Quando uma mensagem fala de PIX ou de dados bancários antes do contrato assinado, a plataforma mostra um alerta. Qualquer pessoa pode denunciar um anúncio ou uma conversa; a denúncia de pedido de pagamento ou de contato fora da Viva é tratada com prioridade.

**/seguranca, FAQ «Por que a conversa fica na plataforma?»:**
> Para haver registro em caso de disputa e para proteger telefone e e-mail: {CONTATO_NUNCA_TROCADO}, e a negociação segue toda por aqui.

A segunda é correção de texto, sem promessa nova. Pode sair num PR curto antes do parecer, se o coordenador quiser.

## O que se pede ao parecer
- Mascarar o contato na mensagem, sem bloquear o envio, é tratamento de dados que precisa de aviso nos Termos e na Privacidade?
- O alerta de PIX lê o conteúdo da mensagem sem o guardar. Precisa de base legal própria na Privacidade?
- A Viva pode prever nos Termos uma sanção para quem insiste em trocar contato (hoje não existe nenhuma)? Se sim, quais e com que direito de resposta?
- Os Termos devem dizer que a denúncia não tira o anúncio da busca até à análise?
