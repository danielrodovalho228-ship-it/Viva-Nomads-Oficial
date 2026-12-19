# Vistoria guiada (E1387), F2: contrato do servidor

**Versão `f2-servidor.7`, de 18/12/2026.** A `.7` acrescenta só o papel de cada parte, `pessoas.captura.papel` e `pessoas.conferencia.papel`, opcional (§14). O §13 (cura B, §68) não mudou a forma. A `.6` acrescenta a resposta da conferência por cômodo marcado: o campo opcional `conferenciaDosComodos`, uma célula da matriz, uma rota e a divergência do cômodo (§12). A `.5` acrescenta a marca do cômodo não vistoriado: o campo opcional `naoVistoriado`, uma célula da matriz e uma rota (§11). A `.4` acrescenta só os campos opcionais `pessoas` e `contestadoEm` (§10). A `.3` acrescenta o campo `midiaId` às sugestões (§9). A `.2` registou as cinco regras do coordenador às dúvidas da `.1` (§8), no commit `c915150a3`. A `.1` foi o commit `88d46b5a7`. Escrito pelo Code 2 por ordem do coordenador (§49, resposta à Q1 da
Code 5). A Code 5 constrói a F2.1 e a F2.2 do app contra este contrato, com um servidor falso nos testes. O PR da F2 do
servidor (migração, regras de acesso por fase e armazenamento privado) implementa exatamente isto.

**Mudanças:** depois de entregue, qualquer mudança passa pelo coordenador e sobe a versão (`f2-servidor.8`, …). As cinco regras da §8 são a referência do coordenador para ler o diff do PR do servidor real (21/12).

**Fonte em código:** `src/lib/vistoria-guiada/contrato-f2.ts`, puro, com os tipos, as rotas, os códigos de erro, a
matriz de permissões e uma resposta de exemplo. As travas estão em `contrato-f2.test.ts`. Se este texto e o ficheiro
discordarem, vale o ficheiro, e a discordância é um erro a corrigir pelo coordenador.

## 1. Autenticação e regras comuns

- **Sessão do site (Q2).** Cada pedido leva o cookie da sessão do site, como o resto do app (`fetch(..., { credentials: "include" })`, mesma origem do site).
  - Não há chave de serviço nem chave própria no app.
  - O servidor ignora o cabeçalho `Authorization` e qualquer `apikey`.
  - Se as chamadas nativas não levarem o cookie, a única saída é a mesma sessão do site, passada de dentro do app e conferida pelo servidor como qualquer sessão. Essa saída só se adota com o coordenador, e nunca há chave própria do app (§8, regra 4).
  - A integridade do aparelho fica fora da F2 (§8, regra 3).
- **Base:** `https://<site>/api/vistoria-guiada`. Pedidos e respostas em JSON UTF-8; os envios de arquivo não, ver §4.
- **Respostas** levam `Cache-Control: no-store`.
- **Horas:** em ISO-8601 UTC (`2026-12-10T11:12:00.000Z`).
  - A hora do servidor manda.
  - As horas do aparelho (`tiradaEm`, `tocadoEm`, `medidaEm`) guardam-se ao lado da hora do servidor e nunca a substituem.
- **Idempotência:** toda gravação (POST e PUT) leva o cabeçalho `Idempotency-Key` com um UUID v4 gerado no aparelho.
  - A mesma chave com o mesmo corpo devolve a mesma resposta sem gravar de novo.
  - A mesma chave com outro corpo dá `idempotencia_reutilizada`.
  - As chaves valem 24 h.
  - Sem a chave, a gravação dá `pedido_invalido`.
- **Ordem das verificações** em todas as rotas, e o primeiro passo que falha responde:
  1. sessão (`sem_sessao`);
  2. chave do piloto, `VISTORIA_CONTAS_PILOTO`, lida no servidor; sem a variável ou com a conta fora da lista, a porta fecha (`piloto_fechado`);
  3. a vistoria existe e a conta é parte do contrato (`nao_encontrada`). Quem não é parte recebe o mesmo 404 de uma vistoria inexistente;
  4. fase e papel pela matriz da §3 (`vistoria_fechada` se cancelada, senão `fase_nao_permite`);
  5. o corpo (`pedido_invalido`) e as cercas (`cerca`);
  6. a regra da própria ação (`incompleta`, `versao_superada`, …).

  Assim, quem não pode agir nunca descobre nada pelo formato do corpo.
- **Regras de acesso do banco por baixo.** As mesmas regras da matriz ficam nas regras de acesso das tabelas da vistoria, para que um erro numa rota não abra a porta.
  - Trava 9.1: uma conta que não é a da captura não escreve a captura, nem por fora da rota.
  - As rotas leem e gravam com a sessão da pessoa sempre que a regra do banco o permite. O cliente de serviço só emite links do armazenamento e só depois de a rota conferir tudo.

## 2. Erros

O corpo de todo erro é `{ "error": "<texto para a tela>", "codigo": "<código>" }`. O código `incompleta` acrescenta `faltam`.

| código | HTTP | quando |
|---|---|---|
| `sem_sessao` | 401 | sem sessão do site |
| `piloto_fechado` | 403 | chave do piloto desligada, ou a conta fora da lista |
| `nao_encontrada` | 404 | vistoria, item, sugestão ou mídia inexistente, ou de um contrato de que a conta não é parte |
| `pedido_invalido` | 400 | corpo mal formado, campo em falta, `Idempotency-Key` em falta, nota acima de 280 caracteres |
| `fase_nao_permite` | 409 | a fase ou o papel não deixam esta ação (§3) |
| `vistoria_fechada` | 409 | fase `cancelada` |
| `incompleta` | 409 | `enviar-captura` ou `enviar-conferencia` com coisas em falta; `faltam` lista-as |
| `versao_superada` | 409 | aceite de uma versão do registro que já não é a atual |
| `idempotencia_reutilizada` | 409 | a mesma `Idempotency-Key` com outro corpo |
| `envio_expirado` | 410 | confirmação de mídia depois de `confirmarAte`; o arquivo é apagado |
| `arquivo_grande` | 413 | acima dos limites da §4 |
| `arquivo_invalido` | 415 | tipo fora da lista, bytes que não são do tipo dito, sha-256 diferente, objeto em falta, vídeo com faixa de áudio ou acima de 60 s |
| `cerca` | 422 | coordenadas no corpo, `origem` que não é `camera-do-app`, vídeo sem `som: false` |
| `limite` | 429 | demasiadas gravações (600 por hora, por conta e por vistoria); traz `Retry-After` |
| `indisponivel` | 503 | sem banco, sem armazenamento ou falha de leitura; a tela mostra erro e nunca dados vazios |

O app trata qualquer resposta fora de 2xx, ou que não passe no validador, como porta fechada ou "não gravado". O
estado local não muda.

## 3. Fases e o que cada uma deixa ler e gravar (V2)

Papéis: **captura** é `conta_captura` (na entrada, a moradora; na saída, a parte que o contrato der); **conferência**
é `conta_conferencia`. A equipe da Viva não usa estas rotas: trabalha no painel interno do site.

| ação (rota) | captura | conferencia | divergencia | registro | cancelada |
|---|---|---|---|---|---|
| `acesso` | — | — | — | — | — |
| `lista` (ver a fase, sem ação) | as duas | as duas | as duas | as duas | as duas |
| `vistoria` (ler o detalhe) | captura | conferência | as duas | as duas | ninguém |
| `pontoDoImovel` | captura | conferência | as duas | ninguém | ninguém |
| `localizacao` | captura | conferência | as duas | ninguém | ninguém |
| `midias`, finalidade `captura` | captura | ninguém | ninguém | ninguém | ninguém |
| `midias`, finalidade `contestacao` | ninguém | conferência | ninguém | ninguém | ninguém |
| `midias`, finalidade `pedido-da-equipe` | ninguém | ninguém | a parte pedida | ninguém | ninguém |
| `confirmar` (mídia) | o autor, na fase da finalidade | idem | idem | ninguém | ninguém |
| `marca` | captura | ninguém | ninguém | ninguém | ninguém |
| `resposta` (sugestão) | captura | ninguém | ninguém | ninguém | ninguém |
| `enviar-captura` | captura | ninguém | ninguém | ninguém | ninguém |
| `nao-vistoriado` (cômodo, `.5`) | captura | ninguém | ninguém | ninguém | ninguém |
| `conferencia` (item) | ninguém | conferência | ninguém | ninguém | ninguém |
| `resposta` (cômodo marcado, `.6`) | ninguém | conferência | ninguém | ninguém | ninguém |
| `enviar-conferencia` | ninguém | conferência | ninguém | ninguém | ninguém |
| `aceite` (registro) | ninguém | ninguém | ninguém | as duas | ninguém |

- `acesso` não depende de vistoria (§5.1).
- A outra parte vê a fase e o selo pela lista. Se pede o detalhe fora da sua vez, recebe `fase_nao_permite`.
- `cancelada` (V4) só aparece na lista, para o app fechar a porta, também na saída (F2.3).

**Transições:** só o servidor muda a fase; o app nunca a envia.

```
captura ──enviar-captura──▶ conferencia ──enviar-conferencia, nada contestado──▶ registro (versão 1)
                                  └────enviar-conferencia, algum contestado──▶ divergencia ──equipe resolve tudo──▶ registro (nova versão)
qualquer fase ──contrato desfeito antes da entrada (site)──▶ cancelada
```

O prazo da conferência e o efeito do silêncio continuam pendentes do P2, com a Dra. Beatriz. Até lá:
- o servidor não muda a fase por tempo;
- `prazoConferencia` vem sempre `null`.

## 4. Mídia: envio assinado ao armazenamento privado

1. **`POST /vistorias/{vistoriaId}/midias`** com `PedidoDeEnvioDeMidia`.
   - A finalidade escolhe a linha da matriz.
   - `origem` tem de ser `camera-do-app`.
   - Num vídeo, `som` tem de vir `false`.
   - Não vai nenhuma coordenada; a posição já vem trocada por `dentroDoRaio` e `precisaoM`.
   - Na finalidade `captura`, a `vaga` tem de ser uma vaga do cômodo e `comodoId` um cômodo do roteiro.
   - Na `pedido-da-equipe`, o `divergenciaId` tem de ter um pedido em aberto para esta conta.
   - `substitui` serve o "Refazer": a mídia anterior fica guardada, fora do registro.
2. **Resposta 201:** `{ midiaId, envio: { url, metodo: "PUT", cabecalhos, confirmarAte } }`.
   - O app faz `PUT` dos bytes para `url`, com os `cabecalhos` dados, sem cookie.
   - **Um link, um arquivo (regra 1).**
     - O caminho é escolhido pelo servidor: `{contratoId}/{momento}/{fase}/{midiaId}.{jpg|mp4|mov}` (`caminhoDoArquivo`).
     - O link só serve para esse objeto.
     - Não há substituição: um segundo envio para o mesmo caminho falha.
     - Nenhuma política deixa listar o bucket.
   - O armazenamento fixa a validade técnica do link em 2 h; o coordenador aceitou-a, com o "curto" garantido pelo servidor.
   - **O servidor só aceita a confirmação até `confirmarAte`, 15 min depois de emitir o link.** Passado isso, responde `envio_expirado` e apaga o arquivo.
   - **A rotina apaga o que não foi confirmado em 15 min.** Até à confirmação, ninguém lê o arquivo: não há URL de leitura nem linha na resposta.
   - **O link nunca vai para registos nem para mensagens de erro.**
3. **`POST /vistorias/{vistoriaId}/midias/{midiaId}/confirmar`** (sem corpo, com `Idempotency-Key`). O servidor confere:
   - que o objeto existe e que o tamanho é o declarado;
   - os primeiros bytes contra o tipo;
   - o sha-256;
   - que o arquivo pertence à fase aberta: a fase da finalidade (`faseDaFinalidade`) tem de ser a fase atual da vistoria;
   - no vídeo: a duração (até 60 s) e que não há faixa de áudio.

   **Se alguma conferência falhar, o servidor apaga o arquivo e recusa** (regra 1).

   Responde 200 `{ midia: MidiaNaResposta }`. Antes da confirmação, a mídia não conta para nada, nem para a vaga nem para o resumo.
4. **Leitura:** as mídias chegam dentro de `GET /vistorias/{vistoriaId}` com `url` assinada de leitura, válida por 5 min (`urlExpiraEm`). Para renovar, o app relê a vistoria. Não há link público nem permanente.

**Limites:**
- **foto:** `image/jpeg`, até 15 MB;
- **vídeo:** `video/mp4` ou `video/quicktime`, até 100 MB e 60 s por trecho; o percurso é a sequência dos trechos por `tiradaEm`.

## 5. Rotas

`{vistoriaId}`, `{midiaId}` e `{sugestaoId}` são UUIDs; `{itemId}` é o id do item no roteiro; `{versao}` é um inteiro.

### 5.1 `GET /acesso`
- **Recebe:** nada.
- **Devolve 200** `{ ligada, contas }`, a forma de `EstadoDeAcesso` do app.
  - Com a chave ligada e a conta na lista: `{ ligada: true, contas: ["<id da conta da sessão>"] }`.
  - Fora disso: `{ ligada: false, contas: [] }`.
  - A lista inteira nunca sai do servidor.
- **Erros:** `sem_sessao`, `indisponivel`.

### 5.2 `GET /vistorias?momento=entrada|saida`
- **Recebe:** `momento`, opcional. É o `fluxo` do pedido "abrir-vistoria" da ponte; sem ele, vêm os dois.
- **Devolve 200** `{ vistorias: VistoriaNaLista[] }`. Cada uma traz `id`, `momento`, `fase`, `papel`, `aAgir`, `contrato.codigo`, `imovel.curto` e `atualizadaEm`.
  - Inclui as `cancelada`, para o app as fechar.
  - Ordem: a mais recente primeiro.
  - Lista vazia quando não há nenhuma.
- **Erros:** `sem_sessao`, `piloto_fechado`, `pedido_invalido` (momento torto), `indisponivel`.

### 5.3 `GET /vistorias/{vistoriaId}`
- **Devolve 200** `RespostaDaVistoria`.
  - Os campos das telas 1 e 2 são os do validador da Code 5, com os mesmos nomes: `fase`, `momento`, `imovel { titulo, local, curto }`, `capa { ref }`, `contrato { codigo, entrada, estadia }`, `moradora`, `proprietario`, `minutosPrevistos`, `dentroDoRaio`, `primeiroComodo`, `comodos[]` e `resumo`.
  - Os campos para as telas 3 a 8: `id`, `versaoDoEstado` (sobe a cada gravação), `papel`, `aAgir`, `comodos[].vagas`, `comodos[].midias`, `comodos[].itens[].incluidoNaLeitura`, `marcas[].nota`, `enviadaEm`, `prazoConferencia` (sempre `null`, P2), `sugestoes` (vazia até a F3; cada uma com `midiaId`, a foto lida, desde a `.3`), `conferencia` (vazia antes da fase `conferencia`; cada item com `contestadoEm`, a hora da contestação, desde a `.4`), `divergencias` e `registro`.
  - Desde a `.4`: `pessoas { captura { nome }, conferencia { nome } }`, o nome de cada parte pela fonte única do aceite (§10).
  - Desde a `.7`: `pessoas { captura { nome, papel? }, conferencia { nome, papel? } }`, com `papel` `"morador"` ou `"proprietario"`, lido das contas (§14).
  - `contrato.codigo` é o número público do contrato (`VN-CT-…`).
  - `capa.ref` e `comodos[].foto.ref` são URLs https das fotos do anúncio.
  - `dentroDoRaio` é o último registo de localização da conta da sessão nesta vistoria; sem registo, `false`.
  - O total de itens e o número de cômodos não vêm em campo nenhum: saem do roteiro (U1).
  - O roteiro é a cópia congelada na criação da vistoria. Um cômodo sem vagas não cria vistoria (C1b).
- **A resposta nunca tem:**
  - coordenadas;
  - o `decidida_por` da divergência nem nome de pessoa da equipe;
  - dados de outra conta além do nome e do papel das duas partes;
  - nada de dinheiro.
- **Erros:** `sem_sessao`, `piloto_fechado`, `nao_encontrada`, `vistoria_fechada`, `fase_nao_permite`, `indisponivel`.

### 5.4 `GET /vistorias/{vistoriaId}/ponto-do-imovel`
- **Devolve 200** `{ ponto: { lat, lng } }`, o ponto do anúncio (`properties.lat`, `properties.lng`).
  - Serve só para o aparelho calcular "dentro do raio" (`registroDeLocalizacao`).
  - Fica numa rota à parte para a resposta da vistoria continuar sem coordenadas, que é a cerca do validador.
  - O aparelho nunca envia a posição dele: só o resultado, dentro ou fora do raio.
- **Porta (regra 2).** A coordenada do imóvel é o endereço exato, por isso a porta é a regra do A21. A rota responde só:
  - às partes do contrato assinado pelas duas;
  - ao avaliador designado desta vistoria;
  - durante as fases da vistoria em que a rota está aberta (`captura`, `conferencia`, `divergencia`).

  A mais ninguém, nem com a vistoria noutra fase.
- **A resposta leva `Cache-Control: no-store`, e a coordenada nunca vai para registos.**
- **Erros:** os da §5.3, e `indisponivel` se o anúncio não tiver ponto.

### 5.5 `POST /vistorias/{vistoriaId}/localizacao`
- **Recebe** `{ dentroDoRaio: boolean, precisaoM: inteiro ≥ 0 | null, medidaEm }`.
- **Devolve 200** `{ dentroDoRaio, precisaoM, recebidaEm }`.
- **Erros:** os comuns, e `cerca` se vier qualquer coordenada.

### 5.6 `POST /vistorias/{vistoriaId}/midias` e `POST /vistorias/{vistoriaId}/midias/{midiaId}/confirmar`
Ver a §4.

### 5.7 `PUT /vistorias/{vistoriaId}/itens/{itemId}/marca`
- **Recebe** `{ modo: "testado"|"observado", estado: Achado | null, nota: string | null, tocadoEm }`.
  - `estado: null` desfaz: o item volta a "por marcar".
  - Guarda-se como histórico só de acréscimo, e vale a última marca.
- **Devolve 200** `{ itemId, marca: { modo, estado?, nota? } | null, versaoDoEstado }`.
- **Erros:** os comuns; `nao_encontrada` se o item não é do roteiro.

### 5.8 `PUT /vistorias/{vistoriaId}/sugestoes/{sugestaoId}/resposta`
- **Recebe** `{ resposta: "confirmar"|"corrigir"|"descartar"|"incluir", correcao: string | null, tocadoEm }`.
  - `corrigir` exige `correcao`.
  - `incluir` só vale numa sugestão `novo` e cria o item com `incluidoNaLeitura: true`.
  - `descartar` ("Não é da casa") guarda-se e sai da lista.
- **Devolve 200** `{ sugestao, versaoDoEstado }`.
- **Antes da F3,** a lista vem vazia e esta rota responde `nao_encontrada`.

### 5.9 `POST /vistorias/{vistoriaId}/enviar-captura`
- **Recebe:** corpo vazio.
- **Exige:**
  - em cada cômodo, todas as vagas com mídia confirmada, **ou** o cômodo marcado não vistoriado (`.5`, §11);
  - todos os itens marcados, menos os de um cômodo marcado não vistoriado;
  - nenhuma sugestão `aberto` nem `novo`.
- **Devolve 200** `{ fase: "conferencia", enviadaEm, versaoDoEstado }`.
- **Erros:** `incompleta`, com `faltam: [{ tipo: "vaga"|"marca"|"sugestao", … }]`, mais os comuns.

### 5.10 `PUT /vistorias/{vistoriaId}/itens/{itemId}/conferencia`
- **Recebe** `{ estado: "aceito"|"contestado"|"aberto", nota: string | null, fotoMidiaId: string | null, tocadoEm }`.
  - `contestado` exige `nota`, até 280 caracteres.
  - `fotoMidiaId`, opcional, tem de ser uma mídia `contestacao` já confirmada, da própria conta.
  - Pode mudar até `enviar-conferencia`.
  - Um item de um cômodo marcado não vistoriado não se confere item a item (`.6`): `fase_nao_permite`. Responde-se ao cômodo (§5.14).
- **Devolve 200** `{ itemId, estado, nota, fotoMidiaId, versaoDoEstado }`.

### 5.11 `POST /vistorias/{vistoriaId}/enviar-conferencia`
- **Recebe:** corpo vazio.
- **Exige:** nenhum item `aberto` fora dos cômodos marcados, e a resposta de cada cômodo marcado (`.6`).
- **Devolve 200** `{ fase: "divergencia" | "registro", versaoDoEstado, registro: RegistroNaResposta | null }`.
  - Sem contestações (de item nem de cômodo), o servidor cria a versão 1 do "Registro de estado do imóvel".
  - Cada cômodo contestado abre uma divergência desse cômodo, do tipo `pendente` (`.6`).
- **Erros:** `incompleta`, com `faltam: [{ tipo: "conferencia", itemId } | { tipo: "comodo", comodoId }]`.

### 5.12 `POST /vistorias/{vistoriaId}/registro/{versao}/aceite`
- **Recebe:** corpo vazio. A conta da sessão aceita aquela versão.
- **Devolve 200** `{ registro: RegistroNaResposta }`.
  - Quando as duas aceitam, `aceitoPelosDois: true`.
  - Uma versão aceita nunca se edita; uma mudança cria a versão seguinte, que precisa de novo aceite.
  - Aceitar de novo a mesma versão devolve o mesmo 200.
- **Erros:** `versao_superada`, mais os comuns.

## 6. O que fica fora deste contrato

- **A divergência do lado da equipe:** análise, pedido de foto, estado final e visita do avaliador. É feita no painel interno do site; aqui o app só lê `divergencias` e envia a foto pedida.
- **As sugestões da leitura automática (F3):** a forma está fixada aqui, mas a gravação é do serviço F3.
- **A leitura do selo pelo site** (§5 do modelo da Code 5): é interna ao site e não é uma rota do app.
- **Caução, acerto e termo de devolução:** nenhuma rota da vistoria os lê nem os grava.

## 7. Para o servidor falso da Code 5

- **Resposta-modelo:** `EXEMPLO_DA_VISTORIA` em `contrato-f2.ts` é a vistoria de ensaio da F1 (Marina e Paulo, dois cômodos), na forma exata da resposta da §5.3.
- **Códigos e matriz:** `CODIGOS` e `PERMISSOES` dão os códigos e a matriz para o servidor falso responder como o verdadeiro.
- **Ordem das verificações:** a da §1.
- **Um teste por fase e papel** chega para provar o lado do app: o falso nega com `fase_nao_permite` o que a matriz nega.

## 8. Regras do coordenador (18/12/2026, 11:21 CST)

Respostas às dúvidas da `f2-servidor.1`, transmitidas pelo Gerente. No código: `REGRAS_DO_ENVIO`, `REGRAS_DO_PONTO`, `REGRAS_DA_SESSAO`, `caminhoDoArquivo`, `faseDaFinalidade` e `normalizarOrigem`, presos em `contrato-f2.test.ts`.

1. **O link de envio.** Aceites as 2 h técnicas, com o "curto" garantido pelo servidor. Não se passa o envio pelo servidor do site só para encurtar o link.
   - **Um link, um arquivo:** o caminho é escolhido pelo servidor (contrato, fase, identificador); o link só serve para esse objeto; não há substituição, porque um segundo envio para o mesmo caminho falha; nada pode ser listado.
   - **Na confirmação,** dentro dos 15 min, o servidor confere o tamanho, o tipo pelos primeiros bytes (como no #4622) e que o arquivo pertence à fase aberta. Se alguma coisa falhar, apaga e recusa.
   - **O que não for confirmado em 15 min** é apagado pela rotina, e até lá ninguém o lê.
   - **O link nunca vai para registos nem para mensagens de erro.**
2. **O ponto do imóvel numa rota própria,** com a regra do A21 como porta: a coordenada do imóvel é o endereço exato.
   - Responde só a quem já pode ver o endereço exato pela regra do A21 (as partes do contrato assinado) e ao avaliador designado, durante a fase da vistoria. A mais ninguém.
   - A resposta não fica em cache (`no-store`), e a coordenada nunca vai para registos.
   - A localização da pessoa não sai do aparelho: o app manda só o resultado, dentro ou fora do raio.
3. **A integridade do aparelho fica fora da F2.** O V3 de 17/12 não a pede, e acrescentá-la seria uma decisão nova, porque muda quem consegue usar o app. Fica registada como proposta para depois do lançamento do app; o coordenador leva-a ao Daniel se o risco de fraude na vistoria o justificar.
4. **O cookie no app nativo** é tarefa da Code 5. A cerca, se falhar:
   - se as chamadas nativas não levarem o cookie da sessão do site, a Code 5 não escolhe sozinha a alternativa e leva-a ao coordenador;
   - a única saída aceite é a mesma sessão do site, passada de dentro do app para as chamadas nativas e conferida pelo servidor como qualquer sessão;
   - nunca uma chave própria do app.
5. **A grafia da origem fica `camera-do-app`.** A Code 5 corrige o outro uso no app (`camera-da-app` em `src/vistoria/captura.ts`).
   - Se já houver dados guardados com `camera-da-app` (no banco de teste ou noutro lado), a leitura normaliza para `camera-do-app` e não recusa registos antigos (`normalizarOrigem`).
   - As gravações novas continuam a exigir `camera-do-app`.

**Nota do contrato.** A palavra `origem` é só da mídia: o validador da Code 5 fecha a vistoria quando a encontra com outro conteúdo em qualquer objeto. Por isso, a origem de um item chama-se `incluidoNaLeitura`.

## 9. A foto de cada sugestão (`f2-servidor.3`, decisão do coordenador de 18/12/2026)

Resposta ao ponto D das faltas da Code 5, transmitida pelo Gerente. No código: o campo `midiaId` de `SugestaoNaResposta`, `REGRA_DA_FOTO_DA_SUGESTAO` e `fotoDaSugestao`, presos em `contrato-f2.test.ts`.

- **A sugestão ganha o campo `midiaId`:** o id da mídia desta vistoria que a leitura automática leu.
- **O campo é novo e opcional.** As respostas antigas, sem ele, continuam válidas.
- **Até o campo chegar, ou com `null`, a sugestão aparece sem foto.**
- **Nunca a primeira foto do cômodo no lugar dela:** uma sugestão ao lado da foto errada engana. Um `midiaId` que não está entre as mídias da vistoria também não vira foto (`fotoDaSugestao`).

**Nota de versão.** O coordenador chamou `f2-servidor.2` à versão com este campo, mas o contrato já estava em `f2-servidor.2` desde o registo das cinco regras (§8, commit `c915150a3`). Por ordem do Gerente, o campo fica registado como a versão seguinte, `f2-servidor.3`. É a mesma mudança: só o nome da versão diverge.

## 10. Pessoas e hora da contestação (`f2-servidor.4`, §52 do coordenador de 18/12/2026)

Decisão §52 do coordenador, transmitida pelo Gerente. No código: `pessoas` em `RespostaDaVistoria`, `PessoaNaResposta`, `REGRA_DAS_PESSOAS` e `pessoaNaResposta`; `ConferenciaNaResposta.contestadoEm`, `REGRA_DO_CONTESTADO_EM` e `contestadoEmDoItem`. Tudo preso em `contrato-f2.test.ts`.

- **Campo F, `pessoas`:** `{ captura: { nome }, conferencia: { nome } }`.
  - O nome vem da fonte única do nome mostrado à outra parte depois do aceite, a mesma do resto do site: `nomeCompleto` (`src/lib/perfil/perfil-publico.ts`), aplicado ao nome da conta.
  - Sem nome, ou com um e-mail no lugar dele: `null`.
  - O app tira o primeiro nome para a forma curta.
  - O nome completo só aparece onde a regra do aceite já o permite. A vistoria só existe com o contrato assinado pelas duas partes (A21), que é o aceite.
- **Campo K, `contestadoEm`:** a hora da contestação (ISO) na conferência de cada item.
  - Só existe num item `contestado`; nos outros estados é `null` ou ausente (`contestadoEmDoItem`).
- **Os dois campos são novos e opcionais.** As respostas antigas, sem eles, continuam válidas.
- **A `.4` leva só estes dois campos.** A cerca da regra 5 já estava de pé desde a `.2`: `normalizarOrigem` lê `camera-da-app` como `camera-do-app` (§8), presa pelo teste da regra 5.

**Nota de versão (.4).** O coordenador chamou `f2-servidor.2` à versão destes campos, mas o contrato já estava em `f2-servidor.3` desde o `midiaId` da D (§9). Por ordem do Gerente, os campos ficam registados como a versão seguinte, `f2-servidor.4`. É a mesma mudança: só o nome da versão diverge.

### 5.13 `PUT /vistorias/{vistoriaId}/comodos/{comodoId}/nao-vistoriado` (`.5`)
- **Recebe** `{ motivo: string | null }`. `null` desfaz a marca.
- **Devolve 200** `{ comodoId, naoVistoriado: { motivo } | null, versaoDoEstado }`.
- **Erros:** os comuns; `nao_encontrada` se o cômodo não é do roteiro; `pedido_invalido` se o motivo está vazio, passa de 280 caracteres ou traz CPF ou RG; `fase_nao_permite` se o cômodo já tem mídia da captura confirmada.

## 11. O cômodo não vistoriado (`f2-servidor.5`, §56 e §61 do coordenador de 18/12/2026)

Decisão §61 do coordenador, transmitida pelo Gerente; o campo provisório da Code 5 (tela 6) fica com o nome e a forma que ela deu. No código: `ComodoNaResposta.naoVistoriado`, `PedidoDeNaoVistoriado`, a ação `naoVistoriado` em `ACOES` e `PERMISSOES`, a rota `naoVistoriado` em `ROTAS` e `REGRA_DO_NAO_VISTORIADO`. Tudo preso em `contrato-f2.test.ts`.

- **Campo:** `comodos[].naoVistoriado: { motivo } | null`. É opcional: as respostas antigas, sem ele, continuam válidas.
- **Matriz:** uma célula nova, `naoVistoriado`, só para a captura e só na fase captura.
- **Uma marca no cômodo,** nunca marcas falsas nos itens. A função grava a marca do cômodo. No registro, os itens desse cômodo saem «Não verificado», por derivação; a decisão de uma divergência, se houver, vem antes.
- **Quando se pode marcar:** só num cômodo sem mídia da captura confirmada. Se depois se confirmar uma mídia da captura nesse cômodo, a marca sai sozinha.
- **Motivo:** de 1 a 280 caracteres, contados depois dos filtros das mensagens, porque a outra parte o lê. O contato sai mascarado; CPF e RG são recusados.
- **Envio da captura:** cada cômodo tem todas as vagas com foto confirmada, **ou** está marcado (a regra da §56, agora no servidor).
- **Na resposta (§5.3),** um cômodo marcado conta como `capturado` e sai dos `minutosQueFaltam`; as fotos contam o que há.

**Nota de versão (.5).** A `.5` vive no PR do servidor (#4889). O PR do contrato (#4887) fica na `.4`.

### 5.14 `PUT /vistorias/{vistoriaId}/comodos/{comodoId}/resposta` (`.6`)
- **Recebe** `{ resposta: "aceito"|"contestado", motivo: string | null, tocadoEm }`.
  - `contestado` exige `motivo`, de 1 a 280 caracteres depois dos filtros das mensagens; em `aceito` o motivo é ignorado.
  - Pode mudar até `enviar-conferencia`.
- **Devolve 200** `{ comodoId, estado, motivo, contestadoEm, versaoDoEstado }`.
- **Erros:** os comuns; `nao_encontrada` se o cômodo não é do roteiro ou não está marcado não vistoriado; `pedido_invalido` se contesta sem motivo válido ou com CPF ou RG.

## 12. A resposta da conferência por cômodo marcado (`f2-servidor.6`, §63 do coordenador de 18/12/2026)

Decisão §63 do coordenador, transmitida pelo Gerente. No código: `RespostaDaVistoria.conferenciaDosComodos`, `ConferenciaDoComodoNaResposta`, `PedidoDeRespostaDoComodo`, a ação `respostaDoComodo` em `ACOES` e `PERMISSOES`, a rota `respostaDoComodo` em `ROTAS`, `REGRA_DA_RESPOSTA_DO_COMODO`, `DivergenciaNaResposta.comodoId` e a falta `tipo: "comodo"` (`{ tipo: "comodo", comodoId }`) do envio da conferência. Tudo preso em `contrato-f2.test.ts`.

- **Os itens de um cômodo marcado ficam fora da conferência item a item.** Ninguém os viu e não têm foto; o que se pode aceitar ou contestar é o motivo.
- **Uma resposta por cômodo marcado,** só da conferência e só na fase conferência.
  - `aceito`: os itens ficam «Não verificado» no registro.
  - `contestado`: o motivo é obrigatório, de 1 a 280 caracteres, pelos filtros das mensagens (contato mascarado, CPF e RG recusados).
- **A contestação abre uma divergência do cômodo,** do tipo `pendente`: `itemId: null` e `comodoId`. A equipe pode pedir fotos à captura pelo pedido da equipe, como já existe. Os itens só saem de «Não verificado» pela decisão da divergência.
- **O envio da conferência** só aceita quando cada cômodo marcado tem a sua resposta; os itens desses cômodos não contam nos itens por conferir.
- **Onde se guarda:** numa tabela própria, ligada ao cômodo (`vistoria_guiada_conferencias_comodos`), nunca disfarçada de item.
- **Os campos são novos e opcionais.** As respostas antigas, sem `conferenciaDosComodos` e sem `comodoId`, continuam válidas.

**Nota de versão (.6).** A `.6` muda a forma da conferência, por isso sobe a versão. Vive, como a `.5`, só no PR do servidor (#4889), que desde o §68 é a única fonte do contrato (o #4887 fechou sem fusão).

## 13. Os filtros de texto também na base (§68, cura B, sem mudança de forma)

Decisão §68 do coordenador. As funções das pessoas são `security definer` e têm `execute` para `authenticated`; por isso, uma conta com sessão pode chamá-las sem passar pela rota. Os filtros das mensagens já não ficam só na rota.

- **Na base, `vistoria_guiada_texto_ok(text)`** recusa, sem mascarar, o texto que traga telefone, e-mail, CPF ou RG, pelas regras das mensagens:
  - CPF e RG pela `contem_documento`;
  - e-mail e telefone (10 a 13 dígitos) pelos padrões do `mask_contact`;
  - os ids e o número de um documento da plataforma não contam como contato.
- **Chamam-na as cinco funções que gravam texto livre,** antes de gravar, e recusam com `pedido_invalido`:
  - a nota da marca;
  - a nota da conferência;
  - a correção da sugestão;
  - o motivo do cômodo não vistoriado;
  - o motivo da resposta ao cômodo.
- **A rota mascara primeiro, nos cinco campos.** Até ao §68, a nota da marca, a nota da conferência e a correção da sugestão só eram aparadas e medidas na rota. Agora passam pelos filtros das mensagens, como os motivos: o contato sai mascarado, CPF e RG dão `pedido_invalido`, e os 1 a 280 caracteres contam depois do filtro.
- **Um texto que veio pela rota já não traz contato e passa.** Só a chamada direta com um contato é recusada.
- **A forma do contrato não muda,** por isso a versão fica na `.6`.

## 14. O papel de cada parte (`f2-servidor.7`, §70 do coordenador de 18/12/2026)

Decisão §70 do coordenador, transmitida pelo Gerente. O coordenador chamou a esta secção a 11; aqui é a 14, porque a 11 já é a do cômodo não vistoriado. No código: `PessoaNaResposta.papel`, `PapelDaParte`, `REGRA_DO_PAPEL_DAS_PESSOAS` e `papelDaParte`. Tudo preso em `contrato-f2.test.ts`.

- **Campo novo, opcional:** `pessoas.captura.papel` e `pessoas.conferencia.papel`, com o valor `"morador"` ou `"proprietario"`.
- **De onde vem:** da conta de cada parte nesta vistoria, comparada com o contrato.
  - A conta do morador do contrato é `"morador"`, e a conta do dono do imóvel é `"proprietario"`.
  - Pelo modelo A, na entrada a captura é do morador, e na saída é do proprietário.
  - O servidor não deduz o papel pelo momento: lê-o das contas (`vistoria_guiada_ler`).
- **Sem o campo (respostas antigas):** o app deduz pelo momento, pela regra do modelo A, e só nesse caso (`papelDaParte`).
- **Uso no app:** quando o nome é nulo, a tela mostra «o morador» ou «o proprietário» a partir deste campo (§69). Nunca um texto vazio.

**Nota de versão (.7).** Só este campo muda na `.7`. As respostas da `.6` continuam válidas.
