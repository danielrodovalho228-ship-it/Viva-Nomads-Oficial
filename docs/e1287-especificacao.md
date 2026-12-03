# ESPEC-E1287 — o alerta em tempo real quando o código de acesso sai com o comprimento errado

**Base:** main `327bd4d7a` (03/12/2026). **Ordem:** ORDEM-DUET-1683.
**Decisão do coordenador (02/12):** forma **(a)**, um evento de alerta à equipe. O **N1** entra no mesmo item.
**Emenda (ORDEM-DUET-1686, 03/12):**
- D1 decidido: a linha crítica escreve-se mesmo quando a gravação da chave falha por outra razão (secção 2.3, T3).
- D3 decidido: o N1 alarga-se às frases que o morador vê na recuperação de senha e no código do aditivo (secção 2.5).
- D2 aprovado: os textos ficam como estão.
- A chave: "a mesma chave por hora" é o mesmo **mecanismo**, não o mesmo valor. A chave própria `alerta_codigo:…` fica, e assim um alerta não esconde o outro na mesma hora.
**Emenda final (ORDEM-DUET-1688, 03/12):** D4 aprovada. O validador do código e o tamanho máximo do campo da recuperação de senha entram no N1 (secção 2.6), com as duas condições do coordenador: o 7 explica-se antes de se mexer, e a trava tem uma parte estática e uma de comportamento. **Com esta emenda, a especificação fica fechada.**
**Estado:** só o documento. Sem código, sem ramo de construção, sem PR. Fica à espera da reconciliação da Pista 3 e entra na fila depois do E1288.

## 0. Do que se trata
O E1280 mostrou o sintoma: quando o Auth gera um código com outro comprimento (8 dígitos, com a tela e as templates a usar 6), o envio pelo atendimento da Viva falha. Hoje essa falha só deixa uma linha de diagnóstico no registo do servidor, que ninguém está a ler.

O E1287 faz dessa falha **um alerta à equipe no momento em que acontece**. Usa o mesmo padrão e o mesmo teto do alerta de e-mail falhado (`alerta_email_falhou`). Aproveita também para tirar o "6 dígitos" escrito à mão da frase da Viva (N1).

## 1. A fronteira (nomeada na decisão)
| Caminho | Quem gera e manda o código | Coberto pelo E1287? |
|---|---|---|
| **A. A entrada normal** (`/api/auth/codigo`, `signInWithOtp`) | O Supabase gera o código e manda o e-mail. A app **não vê o código**. | **Não.** Continua coberta pela **leitura diária da deriva (E1281)**: `scripts/teste/deriva-codigo.mjs` e `deriva-teste.yml`, que corre às 09:41 UTC e escreve uma linha CRÍTICA por hora, no máximo. |
| **B. O atendimento da Viva** (`enviar_codigo_acesso`, `src/lib/atendimento/viva-servidor.ts`) **e o laboratório** (`codigoSimulado`) | `enviarCodigoPorEmail` (`src/lib/auth/codigo-por-email.ts`): `generateLink`, depois `email_otp`, depois o nosso e-mail. A app **vê o código**. | **Sim.** É aqui que nasce o alerta. |

A cobertura em tempo real é a do **apoio e do laboratório**. Nada neste item promete aviso imediato para a entrada normal. Correr a deriva mais vezes (a nota N2 do levantamento) fica fora do E1287 e é uma decisão à parte.

## 2. O que muda

### 2.1 O ponto único: o ramo `!codigoCompleto(codigo)` de `enviarCodigoPorEmail`
- **Mantém-se tudo o que já existe:**
  - o `console.error("[enviarCodigoPorEmail] o código do Auth não tem o comprimento esperado:", codigo.length)`, que é diagnóstico e corre a cada falha;
  - a resposta `false`;
  - o 503 da rota;
  - a frase da Viva, "Não consegui enviar o código agora.".
- **Acrescenta-se, antes do `return false`:** a chamada best-effort `alertarCodigoComComprimentoErrado(codigo.length)`. Chama-se **sem** o código, o e-mail ou o `usuarioId`: só o comprimento entra.
- O caminho de sucesso (o comprimento certo e o envio do e-mail) não é tocado.

### 2.2 O evento novo: `alerta_codigo_comprimento` (o irmão do `alerta_email_falhou`)
- **`src/config/matriz-notificacoes.ts`:** fica `alerta_codigo_comprimento: { categoria: "outros", papeis: ["admin"], canais: ["push", "central"] }`, sem e-mail nem WhatsApp. O evento entra também em `ALERTAS_OPERACIONAIS_COM_PUSH`.
- **`src/lib/notifications/eventos-email.ts`:** o evento entra no tipo e no catálogo de textos, que é de onde o push e a Central leem o título e o corpo. Os textos são PROPOSTA DE TEXTO:
  - título: "O envio do código de acesso falhou";
  - corpo: "O código de acesso saiu com um tamanho diferente do da tela. O envio do código pelo atendimento está parado. Confira o tamanho do código no Auth.";
  - cta: "Abrir o admin";
  - path: `/admin`.
- **`src/lib/notifications/catalogo-emails.ts`:** o evento entra em `EVENTOS_SO_EQUIPE`.
- **`src/lib/notifications/imagens-email.ts`:** a mesma entrada do `alerta_email_falhou` (`"atendimento"`), se as travas do catálogo exigirem que todos os eventos lá estejam. A construção confere que travas do catálogo há e declara as que tocar.
- **`src/lib/notifications/alertas-operacionais.ts`:**
  - `EventoAlerta` ganha `"alerta_codigo_comprimento"`;
  - em `alertarEquipe`, o e-mail fica desligado para este evento, como para o `alerta_email_falhou`. A condição `evento !== "alerta_email_falhou"` passa a cobrir os dois eventos;
  - a função nova `alertarCodigoComComprimentoErrado(n: number, agora = new Date())`:
    - chama `alertarEquipe("alerta_codigo_comprimento", "alerta_codigo:" + agora.toISOString().slice(0, 13))`;
    - corre dentro de `try/catch`, porque o alerta é best-effort e **nunca lança**;
    - escreve uma linha de registo com a marca procurável `[ALERTA CRÍTICO E1287] o código de acesso saiu com {n} dígitos; a casa usa {TAMANHO_CODIGO}.` (texto aprovado). Escreve-a quando o alerta sai e também quando a gravação da chave falha por outra razão (secção 2.3). A linha não leva o código, o e-mail, nenhum id nem o IP.
- **O destino:** os admins com "receber alertas operacionais", por `adminsPorAviso("operacional", …)`. O alerta fura o silêncio das 22h às 7h (`prazoHoje: true`), como os outros alertas de infraestrutura.

### 2.3 O teto: um alerta por hora
- A chave é `alerta_codigo:AAAA-MM-DDTHH` (hora UTC), gravada em `automacoes_envios` (0140: `chave` é a chave primária e `tipo` é livre). **Sem migração.**
- **A chave é própria do E1287.** É o mesmo mecanismo do `alerta_email_falhou` (a mesma tabela, uma chave por hora UTC, a repetição cala o alerta), mas com outro valor: com chaves diferentes, um alerta não esconde o outro na mesma hora.
- **Três desfechos da gravação (D1, decidido):**
  - **a gravação passa:** o alerta sai (push e Central) e a linha crítica escreve-se;
  - **a gravação falha por chave repetida (23505):** já houve alerta nesta hora. Não sai nada: nem push, nem Central, nem linha;
  - **a gravação falha por outra razão** (o banco em baixo, por exemplo): **a linha crítica escreve-se na mesma**, sem push nem Central, porque sem banco não há destinatários. A linha procurável é o mínimo que fica.
- **Como se constrói:** `primeiraVez` passa a distinguir os três desfechos (`"nova" | "repetida" | "falhou"`, pelo `error.code === "23505"`). O `alertarEquipe` mantém o comportamento atual para os outros eventos: só `"nova"` envia. Assim o `alerta_backup_falhou` e o `alerta_email_falhou` não mudam. A função do E1287 lê o desfecho para decidir a linha.
- O `console.error` de diagnóstico de `enviarCodigoPorEmail` continua a sair a cada falha, como hoje.

### 2.4 O conteúdo nunca tem dados de pessoa
O push, a Central e a linha de registo levam **só** o comprimento visto e o tamanho da casa. Nunca levam o código, o e-mail, o `usuarioId`, nenhum outro id nem o IP. O título e o corpo do evento são fixos e não interpolam nada.

### 2.5 N1: as frases que o morador vê leem a constante do seu código
O texto que o morador lê fica igual, letra a letra, enquanto o tamanho for 6. Cada frase passa a ler a constante **do código de que fala**:

| Frase | Ficheiro | Código de que fala | Constante |
|---|---|---|---|
| "É só digitar os 6 dígitos na tela Entrar; …" (apoio da Viva) | `src/lib/atendimento/viva-servidor.ts`, `enviar_codigo_acesso` | OTP do Auth (código de acesso) | `TAMANHO_CODIGO` (`@/lib/seguranca/codigo-acesso`) |
| "Digite o código de 6 dígitos que chegou no seu e-mail." (erro), "Digite o e-mail da conta e o código de 6 dígitos que enviamos. …" (parágrafo), e o `aria-label` e o `placeholder` "Código de 6 dígitos" | `src/app/auth/reset/codigo/page.tsx` | OTP de recuperação do Auth: o mesmo `mailer_otp_length` do código de acesso (E917, `recuperar-codigo.ts`) | `TAMANHO_CODIGO` |
| "Assine o aditivo com o código de 6 dígitos enviado ao seu e-mail (…)" | `src/app/(dashboard)/dashboard/estadia/[contratoId]/estadia-tela.tsx` | O código de assinatura **gerado pela app** (`gerarCodigoAssinatura`, `src/lib/contrato-codigo.ts`), **não** o OTP do Auth | uma constante nova `TAMANHO_CODIGO_ASSINATURA = 6` em `contrato-codigo.ts`, usada pelo próprio `gerarCodigoAssinatura` (o `padStart` e o `1_000_000` passam a derivar dela) **e** pela frase |

- **Porquê a constante própria do aditivo:** ligar a frase do aditivo ao `TAMANHO_CODIGO` do Auth amarrava-a ao tamanho de outro código. Se o Auth mudar, a frase do aditivo ficaria errada; se o código do aditivo mudar, também. Com a constante do próprio gerador, a frase e o código mudam juntos. O resultado do `gerarCodigoAssinatura` fica igual (6 dígitos, com zeros à esquerda). As travas do código de assinatura que já existem não mudam.
- **Fora do N1, como o coordenador decidiu:**
  - o comentário de `src/app/api/auth/codigo/route.ts`;
  - os textos do autenticador do admin (TOTP, outro código);
  - o validador e o tamanho máximo do campo da recuperação **já não ficam fora**: entraram pela D4 (secção 2.6).

### 2.6 N1 no formulário da recuperação (D4, ORDEM-1688)
É o mesmo defeito, agora no formulário em vez de na frase. Se o tamanho do código mudar, a frase passa a dizer o número novo, mas hoje o campo e o validador continuariam a aceitar só 6.

**O validador.** `codigoRecuperacaoValido` (`src/lib/auth/recuperar-codigo.ts`) deixa o `/^\d{6}$/` e passa a montar o padrão a partir de `TAMANHO_CODIGO`, com `` new RegExp(`^\\d{${TAMANHO_CODIGO}}$`) ``. Com o 6 de hoje, aceita e recusa exatamente o que aceitava. O `codigoParaTela` usa o mesmo validador e acompanha sem mudança própria.

**O 7, explicado antes de se mexer (condição 1).** Ninguém escreveu a razão: o commit `fed15587d` do E917, que pôs o `maxLength={7}`, não a menciona. O código, porém, mostra-a:
- **O campo deixa entrar um espaço.** O `onChange` tira tudo o que não é dígito **nem espaço** (`replace(/[^\d\s]/g, "")`). Um traço, por exemplo, é apagado ao ser escrito e não ocupa lugar.
- **O envio tira o espaço.** O `enviar` faz `codigo.replace(/\s/g, "")` antes de validar e antes do `verifyOtp`.
- **O 7 é o 6 com um espaço no meio.** É o desenho "123 456", copiado do idioma dos campos do autenticador da casa (`duas-etapas.tsx`, `refazer-2fa.tsx`, `auth/reset/page.tsx`, `conta-secoes.tsx`). Todos têm o mesmo par: `maxLength={7}` e o filtro que deixa passar o espaço.
- **Leitura da especificação:** a razão é o **separador (um espaço)**, não um engano. Sem o +1, quem cola ou escreve "123 456" perde o último dígito e o código falha sem razão visível.
- **A decisão:** o campo passa a `maxLength={TAMANHO_CODIGO + 1}`, com um comentário ao lado a dizer porquê, por exemplo `{/* + 1: um espaço separador ("123 456"), que o envio tira antes de validar */}`. O 7 que o morador encontra hoje fica igual.
- **No PR da construção:** a construção confirma esta razão no código da cabeça em que construir e escreve-a no PR. Se encontrar outra razão, ou nenhuma, para e pergunta. A regra do coordenador é que, sem razão, o máximo passa a ser igual à constante.
- **Fora disto:** os campos do autenticador ficam como estão. Têm o mesmo 7, mas são outro código (TOTP) e ficaram fora do N1 por decisão.

## 3. Travas (o commit vermelho primeiro)
Um teste unitário novo, `src/lib/auth/e1287-alerta-comprimento.test.ts`, com o cliente admin falso, o `notify` e o `adminsPorAviso` em dublê e o `console` capturado:

- **T1** Um código de 8 dígitos dá exatamente um alerta `alerta_codigo_comprimento` a cada admin operacional, com os canais push e central e sem e-mail. Sai uma linha `[ALERTA CRÍTICO E1287]` com "8 dígitos" e "6". O envio devolve `false` e nenhum e-mail sai para a pessoa.
- **T2** Uma segunda falha na mesma hora UTC não dá um segundo alerta nem uma segunda linha. Na hora UTC seguinte, dá. As horas são fixadas com `agora`, nunca com o relógio real.
- **T3** A gravação da chave falha por outra razão que não a repetição (um erro com `code` diferente de 23505): **a linha `[ALERTA CRÍTICO E1287]` escreve-se na mesma**, uma vez, sem push nem Central. O envio continua a devolver `false` e o `console.error` de diagnóstico sai como hoje. Com a falha por 23505, não sai nada (é a T2).
- **T4** Nem o push, nem a Central, nem a linha de registo contêm o código, o e-mail, o `usuarioId` ou um IP. O teste usa valores marcados e procura-os em tudo o que saiu.
- **T5** Com o comprimento certo, não há alerta nem chave gravada, e o e-mail sai como hoje.
- **T6** A rota e a Viva respondem como hoje: 503 e "Não consegui enviar o código agora.".
- **T7** Um alerta que rebenta (`notify` ou `adminsPorAviso` a lançar) não muda o resultado: o envio continua a devolver `false`, sem exceção.
- **T(a)**
  - **Estático:** a matriz tem `alerta_codigo_comprimento` só com `["push", "central"]` e só com o papel admin, e o evento está em `ALERTAS_OPERACIONAIS_COM_PUSH` e em `EVENTOS_SO_EQUIPE`.
  - **Execução:** um admin sem "alertas operacionais" não recebe nada.
- **N1**, a mesma trava estática para as três superfícies:
  - `viva-servidor.ts` (`enviar_codigo_acesso`) e `auth/reset/codigo/page.tsx` não têm "6 dígitos" escrito à mão e interpolam `TAMANHO_CODIGO`;
  - `estadia-tela.tsx` não tem "6 dígitos" escrito à mão e interpola `TAMANHO_CODIGO_ASSINATURA`;
  - `gerarCodigoAssinatura` deriva o tamanho de `TAMANHO_CODIGO_ASSINATURA`, sem o 6 nem o `1_000_000` escritos à mão.
- **N1-F (D4), em duas partes (condição 2):**
  - **Estática:** `recuperar-codigo.ts` não tem `\d{6}` nem outro 6 escrito à mão no padrão e lê `TAMANHO_CODIGO`. O campo `reset-codigo-codigo` de `auth/reset/codigo/page.tsx` não tem `maxLength={7}` nem `maxLength={6}` escritos à mão: tem `TAMANHO_CODIGO + 1`, com o comentário do separador na mesma vizinhança. A fonte lê-se **sem comentários** (`fonteSemComentarios`, a lição do M3 do 4312), para que um 6 ou um 7 guardado num comentário não passe.
  - **Comportamento:** `codigoRecuperacaoValido` aceita um código com `TAMANHO_CODIGO` dígitos e recusa um com um dígito a menos e outro com um dígito a mais. Os três códigos montam-se a partir da constante, nunca com "123456" escrito à mão. Também recusa letras e o código com o espaço por tirar, como hoje. E o caminho do envio aceita "123 456": tirado o espaço, o código é válido.
- **N1 (execução):** a resposta da ferramenta da Viva com o envio bem-sucedido diz "os 6 dígitos", e `gerarCodigoAssinatura` continua a dar 6 dígitos com zeros à esquerda (o sorteio 0 dá "000000").
- **T(chave)** Uma chave `alerta_email:<hora>` já gravada não cala o alerta do E1287 na mesma hora, e vice-versa: as chaves são distintas.

**Mutantes, um de cada vez sobre a cabeça commitada:**
- sem o teto: a chave muda a cada chamada;
- o teto a contar por minuto (`slice(0, 16)`);
- o alerta corre também no caminho de sucesso;
- o código, ou o e-mail, entra no conteúdo do alerta ou na linha;
- o alerta com o canal de e-mail ligado;
- a exceção do alerta deixa de ser apanhada;
- a falha da chave que não é 23505 cala a linha (o comportamento antigo de `primeiraVez`);
- a falha por 23505 escreve a linha (uma linha por cada falha);
- uma das três superfícies do N1 volta ao "6" escrito à mão, uma de cada vez;
- a frase do aditivo lê o `TAMANHO_CODIGO` do Auth em vez da constante da assinatura;
- a chave do E1287 igual à do e-mail (`alerta_email:`);
- o validador volta ao `/^\d{6}$/` escrito à mão. **Tem de cair:** morre na parte estática da N1-F. Para matá-lo também pelo comportamento, a trava corre o validador com `TAMANHO_CODIGO` trocado no teste (por exemplo, um módulo dublê com 8): com o 6 à mão, o código de 8 dígitos é recusado e a trava fica vermelha;
- o `maxLength` volta ao 7 escrito à mão, ou passa a `TAMANHO_CODIGO` sem o +1 (este último corta o "123 456");
- o 6 ou o 7 guardado num comentário, com o valor do código trocado (o M3 do 4312).

## 4. O que não muda
- O caminho A, a entrada normal, e a deriva diária do E1281: o agendamento, o teto e o texto ficam iguais.
- Sem migração, sem e-mail e sem WhatsApp. Nada muda na tela "Digite o código" nem nas templates.
- O `console.error` de diagnóstico fica, a cada falha.

## 5. Dúvidas
- **D1 (decidida, 1686):** com a falha da chave que não é de repetição, a linha crítica escreve-se.
- **D2 (decidida, 1686):** os textos estão aprovados como estão.
- **D3 (decidida, 1686):** o N1 cobre a frase da Viva, a da recuperação de senha e a do aditivo. O comentário da rota e o autenticador ficam fora.
- **D4 (decidida, 1688):** o validador e o tamanho máximo do campo da recuperação entram no N1 (secção 2.6). O 7 é o separador (um espaço), e por isso o máximo passa a `TAMANHO_CODIGO + 1`, com um comentário. A trava tem uma parte estática e uma de comportamento (N1-F).

**Não há dúvidas abertas. A especificação está fechada.**
