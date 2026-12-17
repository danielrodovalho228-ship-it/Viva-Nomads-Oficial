# Pauta L2, peça 2: devolução da caução

**Base:** `docs/pauta-item-77-custodia-da-caucao.md` (13/12). Esta peça confere aquele anexo com o código de hoje e separa o que corre em produção do que está desligado.

## O que corre hoje, sem chave (E1248)
- **Onde está o dinheiro:** o proprietário recebe a caução direto e devolve-a direto. Texto: «a Viva não recebe nem segura esse dinheiro» (`src/lib/faixas.ts:71-72`).
- **Fluxo:**
  - O proprietário registra a devolução.
  - O morador confirma ou contesta em 5 × 24 h a contar da hora do aviso.
  - Se o morador não responder, a devolução fica confirmada (`PRAZO_HORAS = 5 * 24`, `src/lib/caucao/devolucao-maquina.ts:26,36-38,138`).
  - Diz o código: «A máquina corre sem chave (decisão 2)» (`src/lib/caucao/devolucao-servidor.ts:10-11`).
- **Contestação:** abre um chamado.
  - A Central registra `central_decisao` («confirmada» ou «não confirmada»), só por admin (`src/lib/data/devolucao-caucao-actions.ts:152,191`; `devolucao-maquina.ts:172-180`).
  - Instrução à equipe: «A equipe confirma só se o valor foi recebido; ela não julga o desconto.» (`devolucao-maquina.ts:198`).
  - Ao proprietário depois da contestação: «A equipe da Viva vai analisar, e o seu prazo fica suspenso até a decisão.» (`:153`).
- **Teto:** `PRAZO_DEVOLUCAO_DIAS` de `src/lib/caucao/prazos.ts:20` (= `PRAZO_REEMBOLSO_DIAS = 30`, `src/lib/caucao.ts:41`). Não confundir com o homônimo de `src/lib/vistoria/laudo.ts:23` (15 dias, do laudo). Texto: «devolução em até 30 dias após a entrega das chaves» (`src/app/(dashboard)/dashboard/reembolsos/page.tsx:241`).
  - Passado o teto nasce uma pendência que impede o proprietário de publicar anúncios novos (`src/lib/caucao/prazos.ts:236-247`).

## O que está desligado
- **`CAUCAO_PRAZOS_ATIVA`**, «só com o parecer da Dra. Beatriz» (`src/lib/flags.ts:111-116`). Cobre:
  - o parecer em `PRAZO_PARECER_DIAS = 7` dias e a liberação integral pelo silêncio (`src/lib/caucao/prazos.ts:17,162-166`);
  - os descontos item a item (dano, sujeira excessiva, item faltando; «Desgaste natural nunca desconta da caução.»), com prova de foto de entrada, foto de saída e orçamento ou nota (`prazos.ts:40,57-66`);
  - a disputa com dossiê e as saídas (acordo, vistoriador parceiro, Juizado), com o texto `TEXTO_VIVA_NAO_DECIDE` (`prazos.ts:24`).
- **`CAUCAO_CUSTODIA_ATIVA`** e **`DIVISAO_NA_ORIGEM_ATIVA`:** custódia e divisão na origem, à espera do CNPJ e dos pareceres (`flags.ts:131-145`).

## Diferenças com o anexo do item 77
1. O anexo diz «5 dias». O código conta **5 × 24 h a partir da hora exata do aviso**.
2. O anexo pede «fotos e laudo» como prova do dano. O código pede foto de entrada, foto de saída e orçamento ou nota.
3. Os contratos do regime antigo nunca recebem a liberação do 7.º dia (`prazos.ts:89-92,165,194`).
4. Uma disputa parada recebe aviso aos 83 dias e é arquivada aos 90, com «A Viva não decidiu nada» (`src/lib/caucao/disputa.ts:214-223`).

## Contradições
1. **Quem decide a contestação:**
   - Em produção, a Central registra `central_decisao`.
   - O texto da disputa e a FAQ dizem «A Viva não decide a disputa» (`prazos.ts:24`; `src/lib/atendimento/faq.ts:55`).
2. **Para onde vai o dinheiro:**
   - O cabeçalho de `src/lib/caucao.ts:6` fala de «poupança da caução (em nome do locador)».
   - O texto público diz «paga direto ao proprietário».
   - A Forma 2 do item 77 diz poupança «do morador».

## PROPOSTA DE TEXTO (Termos, seção nova «Caução»)
> A caução é paga pelo morador direto ao proprietário, até {REGRAS_CONTRATO.caucaoMaxAlugueis} vezes o valor mensal; a Viva não recebe nem segura esse dinheiro. No fim da estadia, o proprietário registra a devolução na plataforma, em até {PRAZO_DEVOLUCAO_DIAS, de caucao/prazos.ts} dias depois da entrega das chaves. O morador confirma ou contesta em até {PRAZO_HORAS} horas a partir do aviso; sem resposta, a devolução vale como confirmada. Na contestação, [versão do parecer].

Versões para o fim da proposta:
- **(i)** «a Central da Viva registra se o valor devolvido foi recebido; ela não julga o desconto.» (o que corre hoje)
- **(ii)** a frase de `TEXTO_VIVA_NAO_DECIDE` (o que dizem a FAQ e a disputa desligada).

## O que se pede ao parecer
- Hoje a Central registra se a devolução foi recebida, sem julgar o desconto. Isso pode ser dito ao morador como «a Viva não decide a disputa»? Se não puder, qual das duas versões vale?
- O prazo do morador em horas, contado da hora do aviso, serve, ou a lei e o CDC pedem dias corridos ou úteis?
- Impedir o proprietário de publicar enquanto a devolução está atrasada é uma consequência que pode estar nos Termos?
- As questões do item 77 continuam abertas: forma de custódia, prova do dano e o papel da Central com `CAUCAO_PRAZOS_ATIVA` ligada.
