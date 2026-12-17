# Pauta L2, peça 7: contato do encarregado de dados

## O que o código tem hoje
- **Encarregado:** nenhuma página o nomeia nem dá contato.
  - A única menção é o item pendente do bloco de revisão: «Encarregado (DPO): incluir contato e como exercer os direitos do titular» (`src/app/(public)/privacidade/page.tsx:26`).
- **Privacidade §8, «Seus direitos (LGPD)»:** «Você pode solicitar acesso, correção, portabilidade, anonimização ou exclusão dos seus dados, além de revogar consentimentos. Para exercer, fale conosco pelos canais oficiais da plataforma.» (`:136-141`).
  - Não dá endereço nem prazo.
  - Segue-se `TEXTO_EXCLUSAO_CONTA` e o link para /excluir-conta.
- **E-mails que existem:**
  - `CONTATO_EMAIL = "contato@vivanomads.com.br"`, «o ÚNICO e-mail que o site mostra ao público» (ordem do Daniel, 12/12; `src/lib/site.ts:14-19`).
  - `SUPORTE_EMAIL`, que já não aparece no site.
  - A entrada `ajuda@`, que depende de chave.
- **O que a pessoa já faz sozinha:**
  - Excluir a conta: digita «APAGAR» e confirma com código por e-mail (`src/lib/conta/apagar-conta.ts:6-10,20`).
  - Baixar os dados em JSON pelo botão «Baixar meus dados» (`src/components/account/tela-privacidade.tsx:71`; `src/app/api/conta/meus-dados/route.ts:14`).
- **Prazos de guarda:** `PRAZOS = { anosDepoisDoContrato: 5, mesesDosAcessos: 6 }`, com a nota «a confirmar pela Dra. Beatriz» (`apagar-conta.ts:22-23`). `DIAS_DOS_BACKUPS = 90` (`:26`).
- **Prazo de resposta ao titular:** nenhum no código.

## Falta uma constante
Não há constante para o encarregado nem para o canal da LGPD. Esta peça não inventa nenhuma. Quando o parecer e o Daniel decidirem, nasce `ENCARREGADO_DADOS` (nome e canal) em `src/config/textos-regulados.ts`, com teste de guarda.

## PROPOSTA DE TEXTO (Privacidade, §8)
> Você pode solicitar acesso, correção, portabilidade, anonimização ou exclusão dos seus dados, além de revogar consentimentos. Algumas coisas você faz sozinho: baixar os seus dados na página Privacidade da sua conta e excluir a conta na página Excluir conta. Para o resto, fale com o encarregado de dados, {ENCARREGADO_DADOS.nome}, pelo e-mail {ENCARREGADO_DADOS.email}. Respondemos em até {prazo do parecer}.

**Duas opções de canal, para a decisão do Daniel:**
- **(i)** `contato@vivanomads.com.br`, o único e-mail público de hoje.
- **(ii)** um endereço próprio, por exemplo `privacidade@vivanomads.com.br`. Este pediria nova ordem, porque a de 12/12 diz que o site mostra um só e-mail.

## O que se pede ao parecer
- Quem pode ser o encarregado antes do CNPJ: o Daniel, um sócio ou um serviço contratado? A Viva pode usar a dispensa da Resolução CD/ANPD 2/2022 para agentes de pequeno porte, mantendo um canal de comunicação?
- Qual o prazo de resposta a dizer na §8? O art. 19 da LGPD dá 15 dias para a declaração completa de confirmação e acesso.
- O e-mail geral (`contato@`) serve como canal do titular, ou precisa de endereço próprio?
- Os prazos de guarda de `apagar-conta.ts` (5 anos depois do contrato, 6 meses dos acessos, 90 dias dos backups) estão certos? A nota no código diz «a confirmar pela Dra. Beatriz».
