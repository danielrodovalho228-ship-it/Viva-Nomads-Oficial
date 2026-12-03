# ESPEC-E1287 — o alerta em tempo real quando o código de acesso sai com o comprimento errado

**Base:** main `327bd4d7a` (03/12/2026). **Ordem:** ORDEM-DUET-1683.
**Decisão do coordenador (02/12):** forma **(a)**, um evento de alerta à equipe. O **N1** entra no mesmo item.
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
    - quando o alerta sai de facto, escreve uma linha de registo com a marca procurável `[ALERTA CRÍTICO E1287] o código de acesso saiu com {n} dígitos; a casa usa {TAMANHO_CODIGO}.` (PROPOSTA DE TEXTO). A linha não leva o código, o e-mail, nenhum id nem o IP.
- **O destino:** os admins com "receber alertas operacionais", por `adminsPorAviso("operacional", …)`. O alerta fura o silêncio das 22h às 7h (`prazoHoje: true`), como os outros alertas de infraestrutura.

### 2.3 O teto: um alerta por hora
- A chave é `alerta_codigo:AAAA-MM-DDTHH` (hora UTC), gravada em `automacoes_envios` (0140: `chave` é a chave primária e `tipo` é livre). **Sem migração.**
- **A gravação passa:** o alerta sai.
- **A gravação falha:** o alerta não sai. É o comportamento atual de `primeiraVez`, que trata qualquer erro como "já saiu". Ver a Dúvida D1 sobre a falha que não é de chave repetida.

### 2.4 O conteúdo nunca tem dados de pessoa
O push, a Central e a linha de registo levam **só** o comprimento visto e o tamanho da casa. Nunca levam o código, o e-mail, o `usuarioId`, nenhum outro id nem o IP. O título e o corpo do evento são fixos e não interpolam nada.

### 2.5 N1: a frase da Viva lê a constante
- Em `src/lib/atendimento/viva-servidor.ts`, `enviar_codigo_acesso`, a frase "É só digitar os 6 dígitos na tela Entrar; …" passa a usar `${TAMANHO_CODIGO}`, importado de `@/lib/seguranca/codigo-acesso`. O texto que o morador lê hoje fica igual, letra a letra, com `TAMANHO_CODIGO = 6`.
- **O alcance do N1 é só esta frase** (a decisão fala da "frase de apoio"). Há outros "6 dígitos" escritos à mão na `main`. Ficam fora deste item:
  - os do autenticador do admin, que são outro código (TOTP);
  - os da recuperação de senha, a tela do aditivo e o comentário da rota.
  Ficam listados na Dúvida D3 para o coordenador.

## 3. Travas (o commit vermelho primeiro)
Um teste unitário novo, `src/lib/auth/e1287-alerta-comprimento.test.ts`, com o cliente admin falso, o `notify` e o `adminsPorAviso` em dublê e o `console` capturado:

- **T1** Um código de 8 dígitos dá exatamente um alerta `alerta_codigo_comprimento` a cada admin operacional, com os canais push e central e sem e-mail. Sai uma linha `[ALERTA CRÍTICO E1287]` com "8 dígitos" e "6". O envio devolve `false` e nenhum e-mail sai para a pessoa.
- **T2** Uma segunda falha na mesma hora UTC não dá um segundo alerta nem uma segunda linha. Na hora UTC seguinte, dá. As horas são fixadas com `agora`, nunca com o relógio real.
- **T3** Quando a gravação da chave falha, o alerta não sai. A trava afirma o comportamento que a Dúvida D1 decidir; por omissão, o de hoje.
- **T4** Nem o push, nem a Central, nem a linha de registo contêm o código, o e-mail, o `usuarioId` ou um IP. O teste usa valores marcados e procura-os em tudo o que saiu.
- **T5** Com o comprimento certo, não há alerta nem chave gravada, e o e-mail sai como hoje.
- **T6** A rota e a Viva respondem como hoje: 503 e "Não consegui enviar o código agora.".
- **T7** Um alerta que rebenta (`notify` ou `adminsPorAviso` a lançar) não muda o resultado: o envio continua a devolver `false`, sem exceção.
- **T(a)**
  - **Estático:** a matriz tem `alerta_codigo_comprimento` só com `["push", "central"]` e só com o papel admin, e o evento está em `ALERTAS_OPERACIONAIS_COM_PUSH` e em `EVENTOS_SO_EQUIPE`.
  - **Execução:** um admin sem "alertas operacionais" não recebe nada.
- **N1**
  - **Estático:** `viva-servidor.ts` não tem "os 6 dígitos" escrito à mão no `enviar_codigo_acesso` e interpola `TAMANHO_CODIGO`.
  - **Execução:** a resposta da ferramenta com o envio bem-sucedido diz "os 6 dígitos" quando `TAMANHO_CODIGO` é 6.

**Mutantes, um de cada vez sobre a cabeça commitada:**
- sem o teto: a chave muda a cada chamada;
- o teto a contar por minuto (`slice(0, 16)`);
- o alerta corre também no caminho de sucesso;
- o código, ou o e-mail, entra no conteúdo do alerta ou na linha;
- o alerta com o canal de e-mail ligado;
- a exceção do alerta deixa de ser apanhada;
- o N1 volta ao "6" escrito à mão, o que exige que a trava N1 o veja estaticamente.

## 4. O que não muda
- O caminho A, a entrada normal, e a deriva diária do E1281: o agendamento, o teto e o texto ficam iguais.
- Sem migração, sem e-mail e sem WhatsApp. Nada muda na tela "Digite o código" nem nas templates.
- O `console.error` de diagnóstico fica, a cada falha.

## 5. Dúvidas (ao coordenador)
- **D1.** O que fazer quando a gravação da chave falha por uma razão que não é a chave repetida (o banco em baixo, por exemplo)? O levantamento propunha alertar na mesma, porque a falha seria para o lado de alertar, como na deriva. O `alertarEquipe` atual trata qualquer erro como "já saiu", e com o banco em baixo nem os admins se conseguem ler. A leitura conservadora desta espec é **manter o padrão atual**: não alertar e deixar só o `console.error`. Se o coordenador quiser o contrário, a construção distingue o 23505 e escreve só a linha CRÍTICA, porque sem banco não há push nem Central.
- **D2.** Os textos marcados PROPOSTA DE TEXTO na secção 2.2 (o título, o corpo e o cta do evento) e a linha de registo da secção 2.2.
- **D3.** Os outros "6 dígitos" escritos à mão, que ficam **fora** do N1:
  - `src/app/auth/reset/codigo/page.tsx` (a recuperação de senha);
  - `src/app/(dashboard)/dashboard/estadia/[contratoId]/estadia-tela.tsx` (o código do aditivo);
  - o comentário de `src/app/api/auth/codigo/route.ts`.

  Os do autenticador (TOTP) são outro código e não entram. Fica por decidir se algum destes vira item.
