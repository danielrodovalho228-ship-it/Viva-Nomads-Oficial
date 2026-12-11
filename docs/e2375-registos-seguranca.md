# ORDEM-DUET-2375 — registos da linha da Segurança e dos e-mails (11/12/2026)

Decisões do coordenador, registadas sem construção. A construção de cada item volta ao Gerente.

## D3 — regra de senha de produção (leitura + registo)

- **Decidido:** mínimo de 8 caracteres e proteção contra senhas vazadas ligada.
- **Registo:** no runbook, `docs/RUNBOOK-GO-LIVE.md`, secção "Regra de senha (D3)".
- **Em vigor: por confirmar.** As definições públicas do Auth de produção (`/auth/v1/settings`) não trazem a regra de
  senha (trazem só `disable_signup`, `external`, `mailer_autoconfirm`, `passkeys_enabled`, `phone_autoconfirm`,
  `saml_enabled`, `sms_provider`). A regra só se lê no painel do Supabase ou pela API de gestão.
- **Nada foi mudado.** Mudar é escrita de configuração em produção e volta ao Gerente registada.

## Condição do E1398 — "tentou enviar e falhou" (leitura) → limite conhecido + item C

O que existe (`src/lib/notifications/email.ts`, `sendEmail`):

- **Registo no log: sim.** Recusa do Resend, resposta sem id ou sem resposta → `console.error("[email] …")` com o
  motivo, sem dados pessoais (`semDadosPessoais`), e o envio devolve `{ error }`.
- **Envio não tentado** (serviço não configurado, como no site de testes) não é falha: vai para a caixa de teste da
  conta de teste.

O que a pessoa vê quando o envio falha, por fluxo:

| Fluxo | Mensagem hoje | Cumpre "não conseguimos enviar, tente de novo"? |
|---|---|---|
| Código da assinatura do contrato (`contrato-assinar-actions.ts`) | "Não foi possível enviar o e-mail agora. Tente de novo." | **sim** |
| Código para apagar a conta (`apagar-conta-actions.ts`, `enviarCodigoParaApagar`) | "Não foi possível enviar o código agora." | **não** — falta o "tente de novo"; no ramo de produção (`signInWithOtp` do Supabase Auth) a falha também não vai ao log do site (o ramo simulado regista, em `enviarCodigoPorEmail`) |
| Pedido antigo de exclusão por link (`account-delete.ts`) | resposta neutra (de propósito, contra enumeração) | **não, por desenho** (a pessoa não sabe se a conta existe); a recusa do Resend vai ao log pelo `sendEmail` |

**Limite conhecido:** nem todo envio falhado chega à pessoa com "tente de novo" nem fica no log.

**Item C (aberto):** *E-mail falhado: mensagem e log iguais em todos os fluxos de código.*
- Mensagem: "Não foi possível enviar o código agora. Tente de novo." no apagar a conta.
- Log: `console.error` com o motivo sem dados pessoais no ramo `signInWithOtp` do apagar a conta.
- O pedido de exclusão por link mantém a resposta neutra à pessoa (já regista no log).
- Trava: um caso por fluxo com o envio a falhar, a exigir a frase e a linha de log.

## Guia da entrada com Google (Classe C, só documentação)

`docs/auth/LOGIN-GOOGLE.md` passa a dizer **ligado em produção**: a chave existe no alvo de produção da Vercel e o
fornecedor Google está ligado no Supabase de produção (`external.google = true` nas definições públicas, relido a
11/12/2026). No site de testes o botão continua desligado pela guarda E1271.

## D2 — item B (registado; não construir já)

**Verificação extra nas ações de dinheiro do proprietário:**
- ao mudar a conta bancária de recebimento;
- antes do primeiro pagamento.

O 2FA completo continua opcional e a entrada não muda. Entra na fila da linha da Segurança; o Daniel já foi
informado pelo Gerente.

## D5 — registado

**Registo das ações do admin:** item próprio da linha da Segurança. Tem de existir antes de o piloto tocar em
dinheiro. Sem construção nesta ordem.
