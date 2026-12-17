# Pauta L2, peça 1: vistoria de entrada e de saída (decisão A)

**Leitura do nome.** O código não usa a expressão «modelo A». A peça lê-a como a **decisão (A) do coordenador, de 15/12/2026**: a vistoria passou a ser item a item, com o mockup aprovado no lugar da «Opção B» do Prompt 35B (`supabase/migrations/0421_conferencia_respostas_por_item.sql:1`, `src/lib/estadia/conferencia-item-a-item.ts:2-3`). Se «modelo A» quiser dizer outra coisa, esta peça muda.

## O que o código faz hoje
- **Quem faz:** as próprias partes; nem a Viva nem um vistoriador.
  - Na entrada, o morador registra os itens e o proprietário responde a cada um.
  - Na saída é ao contrário (`src/lib/conferencia.ts:239-247`).
  - Só quem registra pode anexar itens (`src/lib/data/conferencia-actions.ts:157-159`).
- **Item:** cômodo, descrição e foto opcional (`src/lib/conferencia.ts:295-301`).
  - A resposta é «confere» ou «contesta», uma vez só, e não se altera.
  - Quem contesta escreve o motivo e pode anexar uma foto (`0421_…sql:38-95`).
- **Laudo de parceiro independente (opcional):** um PDF por vistoria, que «prevalece sobre as fotos» (`src/lib/conferencia.ts:321-366`).
- **Prazo:** a janela é de 48 h na entrada e na saída (`JANELA_ENTRADA_HORAS`, `JANELA_SAIDA_HORAS` em `src/lib/conferencia.ts:24,40`).
  - Conta da hora de check-in ou de check-out das instruções; sem hora, às 23:59 desse dia (`:45-56`).
- **Silêncio:** passada a janela, a rotina diária fecha a vistoria mesmo sem respostas e registra «Sem resposta: <parte>».
  - O fechamento grava um hash de tudo (`src/lib/fiscal/fechamento.ts:47-51,76-98,114-121`).
  - Nenhuma regra do código diz que o silêncio vale como aceitação.
- **Item contestado:** vai para a Central item a item (`src/lib/estadia/conferencia-item-a-item.ts:89-130`).
  - A tela da equipe é só de leitura: «A equipe só lê: nenhuma decisão nova nasce aqui» (`src/lib/central/vistoria-item-a-item-equipe.ts:4-6`).
- **Chaves:**
  - A vistoria da decisão (A) não tem chave: está ativa.
  - A vistoria guiada no app só abre para as contas piloto (`VISTORIA_CONTAS_PILOTO`).
  - Não confundir com `VISTORIA_ATIVA`, que é a avaliação por avaliador credenciado (peça 5).
- **Vistorias antigas:** as abertas antes da 0421 continuam na «Opção B», em que cada parte confirma ou contesta o registro da outra de uma vez (`src/lib/conferencia.ts:5-7,230-232`).

## O que dizem os textos
- **Home, passo 4:** «Na chegada, você e o proprietário conferem o estado do imóvel e registram tudo na plataforma.» (`src/app/(public)/page.tsx:260`).
- **Tela de contestação (`notaViva`):** «Se os dois lados não concordarem, a equipe da Viva decide o que fica tratado, com as fotos dos dois lados. A Viva não decide quem paga: isso segue o contrato e o acerto.» (`src/lib/estadia/conferencia-item-a-item.ts:138`).
- **Protótipo da vistoria guiada:** «Pendente P2, com a Dra. Beatriz: se o silêncio no prazo vale como aceitação, e o número de dias.» (`src/lib/prototipos/vistoria-guiada/textos.ts:17-20`).
- **Termos:** não descrevem a vistoria.

## Contradições
1. **Quem decide o item contestado:**
   - A tela diz que «a equipe da Viva decide o que fica tratado».
   - A tela da equipe só lê.
   - `TEXTO_VIVA_NAO_DECIDE` (peça 2) diz que a Viva não decide.
2. **O que vale o silêncio:**
   - Em produção, a janela de 48 h fecha sem respostas.
   - O protótipo diz que o prazo e o valor do silêncio ainda esperam o parecer.

## PROPOSTA DE TEXTO (para os Termos, seção nova «Vistoria de entrada e de saída»)
> Na entrada e na saída, o morador e o proprietário fazem a vistoria do imóvel na plataforma, item a item, com fotos. Quem não registrou responde a cada item: confere ou contesta, com o motivo. A janela é de {JANELA_ENTRADA_HORAS} horas a partir do check-in e de {JANELA_SAIDA_HORAS} horas a partir do check-out. Passada a janela, a vistoria fecha com o que estiver registrado, e o item sem resposta fica marcado assim. Um laudo de parceiro independente, quando anexado, prevalece sobre as fotos. A Viva guarda o registro e não decide quem paga: isso segue o contrato e o acerto entre as partes.

E, na tela de contestação, uma das duas versões, conforme o parecer:
- **(i)** «Se os dois lados não concordarem, o item segue para a Central, que registra o que fica tratado.»
- **(ii)** a frase de `TEXTO_VIVA_NAO_DECIDE`.

## O que se pede ao parecer
- O item sem resposta na janela vale como aceito, como não aceito ou só como «sem resposta»? A proposta fica na terceira opção, que é o que o código grava.
- 48 horas é um prazo razoável para a vistoria de entrada de uma estadia de 30 a 180 dias?
- A Central pode registrar o que fica tratado num item contestado (versão i), ou a Viva só guarda o registro (versão ii)? A resposta muda o texto da tela de contestação e o da peça 2.
- O laudo de parceiro independente pode «prevalecer sobre as fotos» por regra da plataforma?
