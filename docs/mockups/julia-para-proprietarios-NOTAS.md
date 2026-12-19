# Mockup da Júlia na página de proprietários (§77)

- **Ficheiro:** `julia-para-proprietarios.html`, guardado tal como chegou, sem edição (sha256 `b740f21574c8930bd0bb06e80e1da83f9ce374b16ebbede6b3c8b80adda0ac5a`).
- **Origem:** mockup da Júlia. Aprovado pelo Daniel, que mandou produzir. O Gerente entregou-o à Code 1 na ordem de 19/12/2026, com o conteúdo integral colado na ordem.
- **Data:** 19/12/2026.
- **Decisão que o rege:** o §77 do coordenador. A Júlia entra numa só superfície: a página /para-proprietarios, na seção de contato «Fale com a Viva». Fica atrás da sinalização JULIA_ATIVA, desligada em produção e ligada na prévia e para as contas de teste. O componente da ElevenLabs só carrega quando a pessoa toca no botão. A folha de consentimento vem antes da primeira conversa, e só depois o microfone.

## Os seis estados do mockup

1. O botão na seção «Fale com a Viva», com a frase «A Júlia é uma assistente virtual, não uma pessoa.».
2. A folha de consentimento: «Começar a conversa» e «Prefiro escrever».
3. A conversa, com «Encerrar a conversa» sempre à vista.
4. Microfone negado, com a saída por escrito à vista.
5. Falha de ligação: «Verifique sua conexão e tente de novo».
6. O fecho: a equipe entra em contato para confirmar. Nunca «está marcada».

Os textos de produção vivem em `src/lib/julia/textos.ts`. As diferenças de grafia em relação ao mockup estão no PR, na seção «Dúvidas».
