# Textos das telas de saída do site (para a F4 do aplicativo)

Extracção literal do código do site, feita sobre a `main` em `d230ad4ec`. Nenhum código foi mudado.

## Como ler

- Cada bloco tem por cima o caminho do ficheiro de origem (`####`) e o nome da função ou constante (**negrito**), com a linha onde começa.
- `- L123:` é a linha do texto no ficheiro.
- `` `texto` `` é o texto tal e qual está no código. Nos textos com `${…}`, o que está entre `${` e `}` é um valor que a tela preenche (datas, valores, nomes).
- «…» é uma frase inteira da tela, montada de texto e valores. O que está entre `{` e `}` é o valor, tal e qual está escrito no código; `{…}` marca um ícone ou um elemento interno.
- `→ texto de constante ou função: NOME` quer dizer que a tela mostra ali um texto definido numa constante ou função. O texto aparece no bloco com esse nome, no mesmo ficheiro ou num dos módulos listados a seguir.
- As mensagens do servidor são os erros que as telas mostram quando uma acção é recusada.

## As telas

| Tela | Onde aparece no site | Ficheiros principais |
|---|---|---|
| Conferência de saída | Detalhe do contrato, nas duas partes | `src/components/contrato/conferencia-contrato.tsx` |
| Acerto de saída | Contratos & blocos (proprietário) | `src/components/caucao/parecer-dono.tsx`, `src/components/caucao/descontos-dono.tsx`, `src/components/documentos/documentos-contrato.tsx` |
| Contestação | Conferência (as duas partes); Minhas locações (morador); disputa (as duas partes) | `src/components/contrato/conferencia-contrato.tsx`, `src/components/caucao/descontos-morador.tsx`, `src/components/documentos/documentos-contrato.tsx`, `src/components/caucao/disputa-caucao.tsx` |
| Termo de devolução | PDF que sai quando a devolução da caução é confirmada | `src/lib/fiscal/documento.ts` |
| Encerrar o contrato (saída antecipada) | Minha estadia → Encerrar contrato | `src/app/(dashboard)/dashboard/estadia/[contratoId]/encerrar/encerrar-tela.tsx` |

## 1. Conferência de saída

A mesma secção serve a entrada e a saída (`tipo`). As linhas só da entrada ficam porque estão no mesmo bloco de código; as da saída dizem "saída" ou `saida`.

### 1.1 Tela

#### `src/components/contrato/conferencia-contrato.tsx`

**`ROTULO_TIPO`** (linha 44)

- L44: `Conferência de entrada`
- L44: `Conferência de saída`

**`ROTULO_PARTE`** (linha 45)

- L45: `Proprietário`
- L45: `Inquilino`

**`Bloco`** (linha 70)

- L109: `Não foi possível concluir.`
- L125: `Não foi possível enviar o arquivo. Confira o tamanho e tente de novo.`
- L189: → texto de constante ou função: ROTULO_TIPO[tipo]
- L191: → texto de constante ou função: ROTULO_ESTADO[estado]
- L196: → texto de constante ou função: TEXTO_FOTOS_PROTEGIDAS
- L201: → texto de constante ou função: TEXTO_FOTO_ENTRADA
- L206: → texto de constante ou função: TEXTO_FOTO_SAIDA
- L210: «Registre fotos e itens por cômodo {textoPrazoConferencia(dados.prazoEntradaEm)} (48 h depois da entrada).»
- L211: → texto de constante ou função: textoPrazoConferencia(…)
- L219: «Registre fotos e itens por cômodo {textoPrazoConferencia(dados.prazoSaidaEm)} (48 h depois da saída).»
- L220: → texto de constante ou função: textoPrazoConferencia(…)
- L234: «Laudo independente anexado em {fmt(laudo.criadoEm)} — prevalece sobre as fotos. {…}»
- L238: `Abrir PDF`
- L249: `Remover o laudo? As fotos voltam a valer. O ato fica registrado.`
- L251: `Sim, remover laudo`
- L254: `Voltar`
- L260: `Remover laudo`
- L263: `Trocar laudo`
- L264: `Trocar o laudo independente (PDF, até 15 MB)`
- L290: → texto de constante ou função: ROTULO_PARTE[i.parte]
- L294: `· Precisa de reparo`
- L300: → texto de constante ou função: TEXTO_ITEM_SEM_FOTO
- L309: → texto de constante ou função: textoConferenciaVazia(…)
- L316: «{ROTULO_PARTE[r.parte]} {r.decisao === "confirmou" ? "confirmou" : "contestou"} em {fmt(r.decididoEm)} {r.motivo ? ` — ${r.motivo}` : ""}»
- L317: → texto de constante ou função: ROTULO_PARTE[r.parte]
- L326: `Cômodo (ex.: Sala)`
- L326: `Cômodo`
- L327: `Itens e estado do cômodo`
- L331: `Trocar foto`
- L331: `Escolher foto do cômodo`
- L332: `Foto do cômodo`
- L335: «Foto escolhida: {foto.name}»
- L339: `Nenhuma foto escolhida (opcional)`
- L345: `Precisa de reparo. Com manutenção fixa no imóvel, o pedido sai quando a conferência fechar.`
- L348: «{…} Adicionar item»
- L357: `Anexar laudo independente`
- L358: `Anexar laudo independente (PDF, até 15 MB)`
- L360: `PDF completo do laudo, de 1 KB a 15 MB.`
- L366: → texto de constante ou função: ERRO_ANTES_DA_OUTRA_PARTE
- L374: `Conte o motivo da contestação`
- L374: `Motivo da contestação`
- L377: `Enviar contestação`
- L380: `Voltar`
- L387: → texto de constante ou função: rotuloConfirmar(…)
- L390: `Contestar`
- L392: «{ajudaConfirmar(parte)} Depois de confirmar ou contestar, a conferência não pode mais ser alterada.»
- L393: → texto de constante ou função: ajudaConfirmar(…)

**`DataDasChaves`** (linha 409)

- L417: → texto de constante ou função: ROTULO_CHAVES
- L427: `Data salva.`
- L430: `Não foi possível salvar a data agora. Tente de novo.`
- L438: → texto de constante ou função: ROTULO_CHAVES
- L439: → texto de constante ou função: ROTULO_CHAVES
- L442: `Salvar data`
- L444: → texto de constante ou função: AJUDA_CHAVES

### 1.2 Textos dos módulos que a tela usa

#### `src/lib/conferencia.ts`

**`textoConferenciaVazia`** (linha 114)

- L115: `de entrada`
- L115: `de saída`
- L117: `Nenhum cômodo foi registrado nesta conferência ${qual}.`
- L118: `Nenhum cômodo registrado ainda na conferência ${qual}.`
- L119: `Ninguém registrou cômodos ainda. Registre abaixo o estado de cada cômodo, com foto, em "Adicionar item": a outra parte confere e confirma ou contesta.`

**`textoPrazoConferencia`** (linha 123)

- L126: `até ${ddmm} às ${horaBRT(prazo)}, ${ETIQUETA_BRASILIA}`

**`DA_PARTE`** (linha 158)

- L158: `do proprietário`
- L158: `do inquilino`

**`rotuloConfirmar`** (linha 161)

- L162: `Confirmar o registro ${DA_PARTE[outraParte(minhaParte)]}`

**`ajudaConfirmar`** (linha 166)

- L167: `${rotuloConfirmar(minhaParte)}. Seus próprios itens são opcionais.`

**`ERRO_ANTES_DA_OUTRA_PARTE`** (linha 170)

- L170: `Você só pode responder depois que a outra parte registrar ao menos um item.`

**`ROTULO_ESTADO_CONFERENCIA`** (linha 190)

- L191: `Não aberta`
- L192: `Em andamento`
- L193: `Aguardando a outra parte`
- L194: `Confirmada pelas duas partes`
- L195: `Contestada`

**`ERRO_LAUDO_GRANDE`** (linha 258)

- L258: `O laudo deve ter até 15 MB.`

**`ERRO_LAUDO_PEQUENO`** (linha 265)

- L265: `O arquivo é pequeno demais para ser um laudo. Anexe o PDF completo do laudo.`

**`erroTamanhoLaudo`** (linha 275)

- L276: `Arquivo vazio.`

#### `src/lib/protecao/visualizacao.ts`

**`TEXTO_FOTOS_PROTEGIDAS`** (linha 8)

- L9: `Fotos protegidas: as de entrada e saída são privadas entre você e o proprietário, sem download e com identificação de quem visualiza.`

#### `src/lib/caucao/parecer.ts`

**`TEXTO_FOTO_SAIDA`** (linha 116)

- L116: `Fotografe aqui tudo o que você pode querer descontar da caução. O desconto só vale com a foto de saída desta conferência, ao lado da de entrada, e ela não pode ser acrescentada depois que a conferência fechar.`

**`TEXTO_ITEM_SEM_FOTO`** (linha 118)

- L118: `Sem foto, este item não poderá virar desconto.`

#### `src/lib/estadia/chaves.ts`

**`ROTULO_CHAVES`** (linha 7)

- L7: `Data da entrega das chaves`

**`AJUDA_CHAVES`** (linha 8)

- L8: `Opcional. Aparece no termo de devolução da caução.`

**`ERRO_DATA_CHAVES`** (linha 9)

- L9: `Escolha uma data válida, até hoje.`

**`ERRO_SAIDA_NAO_ABERTA`** (linha 10)

- L10: `Registre primeiro um item na conferência de saída; depois, a data das chaves.`

### 1.3 Mensagens do servidor que a tela mostra

#### `src/lib/data/conferencia-actions.ts`

**`ERRO_FECHADA`** (linha 54)

- L54: `Esta conferência já foi fechada: nada muda depois do fechamento. Uma correção vira uma versão nova, pela equipe.`

**`registrarEntregaDasChaves`** (linha 97)

- L99: `Você não faz parte deste contrato.`
- L100: `Este contrato não está em um momento de conferência.`
- L103: `Muitos registros em pouco tempo. Tente de novo em instantes.`
- L114: `Não foi possível salvar a data agora. Tente de novo.`

**`registrarItemConferencia`** (linha 122)

- L130: `Tipo de conferência inválido.`
- L132: `Você não faz parte deste contrato.`
- L133: `Este contrato não está em um momento de conferência.`
- L134: `Foto inválida.`
- L138: `O prazo de 48 horas para a conferência de ${input.tipo === "entrada" ? "entrada" : "saída"} já passou.`
- L140: `Muitos registros em pouco tempo. Tente de novo em instantes.`
- L151: `Não foi possível abrir a conferência. Tente de novo.`
- L154: `Você já respondeu esta conferência e ela não pode mais ser alterada.`
- L170: `Não foi possível salvar o item. Tente de novo.`

**`responderConfortoEntrada`** (linha 183)

- L185: `Você não faz parte deste contrato.`
- L186: `O padrão mínimo é conferido pelo morador.`
- L187: `Este contrato não está em um momento de conferência.`
- L188: `O prazo de 48 horas para a conferência de entrada já passou.`
- L193: `Não foi possível carregar a lista da conferência agora. Tente de novo.`
- L196: `Foto inválida.`
- L197: `Muitos envios em pouco tempo. Tente de novo em instantes.`
- L203: `Não foi possível abrir a conferência. Tente de novo.`
- L206: `Não foi possível conferir a sua resposta agora. Tente de novo.`
- L207: `Você já respondeu esta conferência e ela não pode mais ser alterada.`
- L209: `O padrão mínimo desta entrada já foi respondido.`
- L215: `Não foi possível salvar o padrão mínimo. Tente de novo.`

**`responderConferencia`** (linha 233)

- L239: `Tipo de conferência inválido.`
- L240: `Resposta inválida.`
- L242: `Você não faz parte deste contrato.`
- L253: `Não foi possível abrir a conferência. Tente de novo.`
- L275: `Não foi possível registrar sua resposta. Ela pode já ter sido enviada.`

**`subirArquivo`** (linha 323)

- L328: `Arquivo ausente.`
- L336: `Não foi possível ler a imagem. Envie outra foto.`
- L338: `Não foi possível salvar o arquivo. Tente de novo.`

**`enviarFotoConferencia`** (linha 343)

- L346: `Você não faz parte deste contrato.`
- L347: `Muitos envios em pouco tempo. Tente de novo em instantes.`

**`ERRO_TROCA_LAUDO`** (linha 354)

- L355: `Não há laudo anexado nesta conferência.`
- L356: `Só quem anexou o laudo pode removê-lo ou trocá-lo.`

**`retirarLaudoConferencia`** (linha 364)

- L367: `Tipo de conferência inválido.`
- L369: `Você não faz parte deste contrato.`
- L370: `Muitos envios em pouco tempo. Tente de novo em instantes.`
- L373: `Não foi possível ler a conferência agora. Tente de novo.`
- L374: `Não há laudo anexado nesta conferência.`
- L376: `Não foi possível remover o laudo agora. Tente de novo.`
- L377: `Não foi possível remover o laudo.`

**`anexarLaudoConferencia`** (linha 384)

- L387: `Tipo de conferência inválido.`
- L389: `Você não faz parte deste contrato.`
- L390: `Muitos envios em pouco tempo. Tente de novo em instantes.`
- L397: `Não foi possível abrir a conferência. Tente de novo.`
- L401: `Esta conferência já tem um laudo independente anexado.`
- L402: `Não há laudo anexado para trocar.`
- L418: `Não foi possível trocar o laudo agora. Tente de novo.`
- L418: `Não foi possível trocar o laudo.`
- L429: `Não foi possível anexar o laudo. Ele pode já ter sido anexado.`

## 2. Acerto de saída (parecer do proprietário, descontos e devolução da caução)

### 2.1 Parecer do proprietário sobre a caução

#### `src/components/caucao/parecer-dono.tsx`

**`ParecerDaCaucaoDono`** (linha 38)

- L66: `Não foi possível enviar o arquivo. Confira o tamanho e tente de novo.`
- L91: → texto de constante ou função: linhaParecerAbreEm(…)
- L101: → texto de constante ou função: PERGUNTA_PARECER
- L104: → texto de constante ou função: RESPOSTAS_PARECER[0]
- L107: → texto de constante ou função: RESPOSTAS_PARECER[1]
- L112: → texto de constante ou função: textoConfirmarSemDesconto(…)
- L114: `Confirmar`
- L123: `Item da conferência de saída`
- L125: `Escolha`
- L135: `Foto de entrada`
- L137: `Escolha`
- L146: `Tipo`
- L155: → texto de constante ou função: LINHA_DESGASTE
- L157: `Valor`
- L161: `Trocar o comprovante`
- L161: `Enviar o comprovante (orçamento ou nota)`
- L167: `Incluir outro desconto`
- L170: → texto de constante ou função: textoBotaoEnviarParecer(…)

#### `src/lib/caucao/parecer.ts`

**`MSG_PARECER_JA_DADO`** (linha 28)

- L28: `O parecer desta saída já foi dado e não pode ser mudado.`

**`msgParecerForaDoPrazo`** (linha 30)

- L31: `O prazo do parecer terminou no dia ${diaBR(p.parecerAte)}: a caução ficou liberada por inteiro.`

**`msgConferenciaAberta`** (linha 35)

- L36: `O parecer abre quando a conferência da saída fechar, no máximo em ${horaAnunciada(p.abreEm)}.`
- L36: `O parecer abre quando a conferência da saída fechar.`

**`MSG_ITEM_FORA_DA_SAIDA`** (linha 39)

- L39: `Cada desconto precisa partir de um item que você registrou na conferência de saída.`

**`MSG_SEM_FOTO_DE_ENTRADA`** (linha 41)

- L41: `Escolha uma foto da conferência de entrada deste contrato para comparar com a de saída.`

**`msgSomaAcimaDaCaucao`** (linha 43)

- L44: `A soma dos descontos (${brl(p.soma)}) passa da caução de ${brl(p.caucao)}.`

**`MSG_PARECER_INCOERENTE`** (linha 47)

- L47: `Escolha "Sim, sem desconto" ou inclua pelo menos um desconto.`

**`TEXTO_FOTO_ENTRADA`** (linha 114)

- L114: `Fotografe cada cômodo agora: na saída, só é possível pedir desconto sobre o que estiver registrado nesta conferência.`

**`TEXTO_FOTO_SAIDA`** (linha 116)

- L116: `Fotografe aqui tudo o que você pode querer descontar da caução. O desconto só vale com a foto de saída desta conferência, ao lado da de entrada, e ela não pode ser acrescentada depois que a conferência fechar.`

**`TEXTO_ITEM_SEM_FOTO`** (linha 118)

- L118: `Sem foto, este item não poderá virar desconto.`

**`LINHA_DESGASTE`** (linha 120)

- L120: `Desgaste natural nunca desconta da caução.`

**`PERGUNTA_PARECER`** (linha 121)

- L121: `O imóvel voltou como estava na entrada?`

**`RESPOSTAS_PARECER`** (linha 122)

- L122: `Sim, sem desconto`
- L122: `Há desconto`

**`textoConfirmarSemDesconto`** (linha 124)

- L125: `Confirmar o parecer sem desconto? A caução de ${brl(p.caucao)} fica liberada por inteiro, e isso não se desfaz.`

**`textoBotaoEnviarParecer`** (linha 127)

- L128: `Enviar o parecer (${p.n} desconto(s), ${brl(p.pleiteado)})`

**`ASSUNTOS_DO_PARECER`** (linha 132)

- L133: `Dê o parecer da saída`
- L134: `Falta menos de 24 horas para o parecer`
- L135: `Caução liberada por inteiro`
- L137: `Descontos pedidos na Caução`

**`textoAvisoSaida`** (linha 141)

- L142: `A estadia terminou. Dê o parecer da saída até ${diaBR(p.parecerAte)}: sem desconto, ou com cada desconto e a sua prova. Sem parecer até lá, a caução de ${brl(p.caucao)} fica liberada por inteiro.`

**`textoLembreteParecer`** (linha 145)

- L146: `Falta menos de 24 horas para você dar o parecer da saída. Depois de ${diaBR(p.parecerAte)}, a caução de ${brl(p.caucao)} fica liberada por inteiro.`

**`textoLiberacaoSemDesconto`** (linha 149)

- L150: `O parecer foi dado sem desconto: a caução de ${brl(p.caucao)} está liberada por inteiro e deve ser devolvida até ${diaBR(p.devolverAte)}.`

**`textoLiberacaoSilencio`** (linha 153)

- L154: `O parecer não foi dado até ${diaBR(p.parecerAte)}: a caução de ${brl(p.caucao)} está liberada por inteiro e deve ser devolvida até ${diaBR(p.devolverAte)}.`

**`textoDescontosPedidos`** (linha 157)

- L158: `O proprietário pediu ${p.n} desconto(s) na caução, somando ${brl(p.pleiteado)}. Responda a cada um até ${horaAnunciada(p.contestarAte)}: o item sem resposta vale como aceito.`

**`linhaParecerAbreEm`** (linha 162)

- L163: `O parecer abre quando a conferência da saída fechar, no máximo em ${horaAnunciada(p.abreEm)}. O prazo para dá-lo vai até ${diaBR(p.parecerAte)}.`

**`textoAguardandoParecerDono`** (linha 167)

- L170: `Dê o parecer da saída até ${ate}`
- L171: `Compare o imóvel com as fotos de entrada. Sem desconto, a caução de ${brl(p.caucao)} fica liberada por inteiro. Se o parecer não for dado até ${ate}, ela é liberada por inteiro do mesmo jeito.`
- L172: `Dar o parecer`

**`textoAguardandoParecerMorador`** (linha 175)

- L177: `Aguardando o parecer do proprietário`
- L178: `O proprietário tem até ${diaBR(p.parecerAte)} para dizer se há desconto na caução de ${brl(p.caucao)}. Sem parecer até lá, ela fica liberada por inteiro.`

**`TIPOS_DO_DESCONTO`** (linha 223)

- L224: `Dano`
- L225: `Sujeira excessiva`
- L226: `Item faltando`

#### `src/lib/data/parecer-caucao-actions.ts`

**`MSG_INDISPONIVEL`** (linha 42)

- L42: `O parecer da caução não está disponível agora.`

**`MSG_SO_O_DONO`** (linha 44)

- L44: `Só o proprietário do imóvel dá o parecer da caução.`

**`MSG_SEM_PARECER`** (linha 46)

- L46: `Este contrato não tem parecer da caução: registre a devolução em Contratos, como de costume.`

**`MSG_COMPROVANTE_DO_ITEM`** (linha 48)

- L48: `Envie o comprovante de cada desconto (orçamento ou nota) antes de enviar o parecer.`

**`MSG_NAO_GRAVOU`** (linha 50)

- L50: `Não foi possível registrar o parecer agora. Tente de novo.`

**`MSG_ARQUIVO`** (linha 52)

- L52: `Envie o comprovante em PDF (até 15 MB) ou numa imagem JPG, PNG ou WebP (até 8 MB).`

**`MSG_PDF_ILEGIVEL`** (linha 54)

- L54: `Não foi possível abrir este PDF. Envie o comprovante completo, ou uma foto dele.`

**`enviarComprovanteDoDesconto`** (linha 172)

- L187: `Não foi possível salvar o comprovante. Tente de novo.`

### 2.2 Descontos, do lado do proprietário

#### `src/components/caucao/descontos-dono.tsx`

**`DescontosDoDono`** (linha 25)

- L50: → texto de constante ou função: MOTIVO_DESCONTOS_RETIRADOS
- L63: → texto de constante ou função: textoRespostaDada(…)
- L68: → texto de constante ou função: linhaRetiradoEm(…)
- L73: → texto de constante ou função: ROTULO_RETIRAR
- L81: → texto de constante ou função: BOTOES_DA_RETIRADA[0]
- L84: → texto de constante ou função: BOTOES_DA_RETIRADA[1]

Os textos de `src/lib/caucao/resposta.ts` estão em 3.2.

### 2.3 Devolução da caução, do lado do proprietário

#### `src/components/documentos/documentos-contrato.tsx`

**`EstadoDaDevolucaoNosItens`** (linha 48)

- L59: → texto de constante ou função: linhaDaLista(…)
- L61: → texto de constante ou função: linhaDoTotalDevolvido(…)

**`EncerradaSemDevolucao`** (linha 72)

- L76: → texto de constante ou função: TITULO_ENCERRADA_SEM_DEVOLUCAO
- L77: → texto de constante ou função: textoEncerradaSemDevolucao(…)

**`RegistoNosItens`** (linha 85)

- L97: → texto de constante ou função: TITULO_DO_REGISTO
- L103: → texto de constante ou função: TITULO_DO_REGISTO
- L104: → texto de constante ou função: rotuloDoValorAgora(…)
- L105: → texto de constante ou função: textoDaConta(…)
- L108: → texto de constante ou função: CAMPO_DA_DATA
- L112: → texto de constante ou função: CAMPO_DO_MEIO
- L114: `Pix`
- L115: `Transferência`
- L116: `Dinheiro`
- L117: `Outro`
- L123: → texto de constante ou função: botaoDoRegisto(…)
- L127: → texto de constante ou função: textoConfirmarRegisto(…)
- L137: `Falha de conexão.`
- L145: → texto de constante ou função: botaoDoRegisto(…)
- L148: → texto de constante ou função: ROTULO_VOLTAR

**`AnexarComprovante`** (linha 247)

- L256: «Até o morador responder, você pode trocar o arquivo. Depois de uma contestação, ele fica fixo.»
- L261: «A equipe precisa do {doc}. Anexe até {horaAnunciada(new Date(acerto.comprovantePedidoAte))}.»
- L266: «Se quiser, anexe o {doc} (PDF ou foto). Só você, o morador e a equipe da Viva o veem.»
- L285: `Falha de conexão.`
- L291: `Anexando…`
- L291: `Trocar o comprovante`
- L291: `Anexar o comprovante`

**`LinkDoComprovante`** (linha 298)

- L302: `Ver o comprovante`
- L305: `Comprovante anexado.`

**`DevolucaoCaucaoDono`** (linha 310)

- L341: «Caução: devolvidos {formatBRL(acerto.valorDevolvido)} de {formatBRL(acerto.caucaoTotal)} em {dataBR(acerto.dataDevolucao)} — {rotulo(acerto) || statusHumano(acerto.status)}.»
- L344: → texto de constante ou função: linhaDoDonoNaDisputa(…)
- L345: → texto de constante ou função: linhaDaDevolucaoParcial(…)
- L358: «Devolução anterior: {rotulo(acerto)}.»
- L367: «Devolução anterior: {rotulo(acerto)}.»
- L369: `Registrar devolução da caução`
- L377: `Devolução da caução — você devolve direto ao morador; a plataforma só registra`
- L381: `Valor devolvido (caução:`
- L385: `Data`
- L389: `Como`
- L391: `Pix`
- L392: `Transferência`
- L393: `Dinheiro`
- L394: `Outro`
- L398: `Com desconto, explique os motivos ao morador (com fotos da conferência) pela conversa antes de registrar.`
- L402: `Cancelar`
- L411: `Falha de conexão.`
- L418: `Registrando…`
- L418: `Registrar devolução`

#### `src/lib/caucao/devolucao-itens.ts`

**`MEIO`** (linha 37)

- L37: `Pix`
- L37: `transferência`
- L37: `outra forma`

**`TITULO_DO_REGISTO`** (linha 41)

- L41: `Registrar a devolução`

**`rotuloDoValorAgora`** (linha 42)

- L42: `Valor a devolver agora: ${brl(p.falta)}`

**`CAMPO_DA_DATA`** (linha 43)

- L43: `Data da devolução`

**`CAMPO_DO_MEIO`** (linha 44)

- L44: `Meio`

**`botaoDoRegisto`** (linha 45)

- L45: `Registrar a devolução de ${brl(p.falta)}`

**`textoConfirmarRegisto`** (linha 46)

- L47: `Registrar a devolução de ${brl(p.falta)}, feita em ${dataBR(p.data)}, por ${meioDe(p.meio)}? O morador vai confirmar se recebeu.`

**`textoDaConta`** (linha 50)

- L51: `, menos ${brl(v.devolvido)} já devolvidos`
- L52: `A caução inteira, ${brl(v.caucao)}${menos}.`
- L53: `Caução de ${brl(v.caucao)}, menos ${brl(v.descontos)} de descontos${menos}.`
- L54: `A parte que ninguém discute, ${brl(v.indiscutivel)}, menos ${brl(v.devolvido)} já devolvidos. O resto depende da disputa.`
- L55: `O total ${v.conta === "acordo" ? "do acordo" : "do resultado"}, ${brl(v.valorDevido ?? 0)}, menos ${brl(v.devolvido)} já devolvidos.`

**`linhasDoEstado`** (linha 60)

- L62: `Já devolvido: ${brl(v.devolvido)} de ${brl(v.caucao)}.`
- L64: `A parte que ninguém discute já foi devolvida. O resto, ${brl(Math.max(0, centavos(v.caucao) - centavos(v.devolvido)) / 100)}, depende da disputa.`
- L66: `Falta devolver: ${brl(v.falta)}, até ${dataBR(v.devolverAte)}.`

**`linhaDaLista`** (linha 74)

- L75: `Devolução ${p.k}: ${brl(p.valor)}, em ${dataBR(p.data)}, por ${meioDe(p.meio)} · ${p.estado}`

**`linhaDoTotalDevolvido`** (linha 76)

- L76: `Total devolvido: ${brl(p.total)} de ${brl(p.caucao)}.`

**`estadoDaLinha`** (linha 78)

- L78: ` com descontos`

**`linhaDaDevolucaoParcial`** (linha 81)

- L81: `Esta devolução é uma parte da caução: depois dela, ficam ${brl(p.aberto)} em aberto.`

**`BOTAO_NAO_RECEBI`** (linha 91)

- L91: `Não recebi este valor`

**`TITULO_ENCERRADA_SEM_DEVOLUCAO`** (linha 95)

- L95: `Caução encerrada sem devolução`

**`PELO`** (linha 96)

- L97: `Pelo acordo entre as partes`
- L98: `Pelo resultado do vistoriador parceiro`
- L99: `Pelo resultado do Juizado Especial`

**`textoEncerradaSemDevolucao`** (linha 102)

- L103: `` ${o === "descontos" ? "Os descontos cobrem toda a caução: não há valor a devolver." : `${PELO[o]}, não há valor a devolver.`} O termo de encerramento está nos documentos do contrato. ``

#### `src/lib/caucao/devolucao-maquina.ts`

**`documentoDoMeio`** (linha 106)

- L107: `comprovante da transferência`
- L108: `recibo assinado pelo morador, ou outro comprovante do pagamento em dinheiro`
- L109: `comprovante do pagamento`

**`motivoSemProva`** (linha 113)

- L114: `o comprovante da transferência não foi apresentado no prazo`
- L115: `o recibo do pagamento em dinheiro não foi apresentado no prazo`
- L116: `o comprovante do pagamento não foi apresentado no prazo`

**`textoPedidoDoComprovante`** (linha 123)

- L125: `A equipe precisa do ${comFecho(doc)} para decidir a contestação da devolução de ${brl(p.valor)}. Anexe o ${comFecho(doc)} até ${horaAnunciada(fimDoPrazoDoAnexo(p.pedidoEm))}; depois desse prazo, a equipe decide com o que houver.`

**`textoLembreteDoAnexo`** (linha 129)

- L131: `Faltam menos de 24 horas para você anexar o ${comFecho(doc)} da devolução da caução de ${brl(p.valor)}. Depois de ${horaAnunciada(fimDoPrazoDoAnexo(p.pedidoEm))}, a equipe decide com o que houver.`

**`textoAvisoDoRegistro`** (linha 137)

- L138: `O proprietário registrou a devolução da caução: ${brl(p.valor)}, em ${diaDaData(p.dataDevolucao)}. Confirme ou conteste em até 5 dias; sem resposta, a devolução vale como confirmada.`

**`textoLembrete`** (linha 142)

- L143: `Faltam menos de 24 horas para você confirmar ou contestar a devolução da caução de ${brl(p.valor)}. Sem resposta, ela vale como confirmada em ${horaAnunciada(fimDoPrazoDeResposta(p.avisoEm))}.`

**`textoRespostaTardia`** (linha 147)

- L148: `O prazo para responder terminou em ${horaAnunciada(fimDoPrazoDeResposta(p.avisoEm))}; a devolução valeu como confirmada.`

**`textoContestacaoAoDono`** (linha 152)

- L153: `O morador contestou a devolução da caução de ${brl(p.valor)}. Motivo: ${p.motivo}. A equipe da Viva vai analisar, e o seu prazo fica suspenso até a decisão.`

**`linhaDoDonoNaDisputa`** (linha 157)

- L158: `A equipe da Viva está analisando. O seu prazo fica suspenso até a decisão.`

**`textoFimDoPrazoAoMorador`** (linha 162)

- L163: `A devolução da caução de ${brl(p.valor)}, registrada pelo proprietário em ${diaBRT(p.registradoEm)}, foi considerada confirmada porque não houve resposta em 5 dias.`

**`textoFimDoPrazoAoDono`** (linha 167)

- L168: `A devolução da caução de ${brl(p.valor)} foi considerada confirmada: o morador não respondeu em 5 dias.`

**`textoDecisaoConfirmada`** (linha 172)

- L173: `A equipe da Viva analisou a contestação e confirmou a devolução da caução de ${brl(p.valor)}.`

**`textoDecisaoNaoConfirmada`** (linha 177)

- L178: `A equipe da Viva analisou a contestação e não confirmou a devolução da caução de ${brl(p.valor)}. Motivo: ${p.motivo}.`
- L179: `${base} Registre a devolução correta para concluir.`

**`linhaDeConfirmacao`** (linha 186)

- L187: `pelo morador, em ${dataHoraCompleta(new Date(p.confirmadoEm))}.`
- L188: `por falta de resposta do morador no prazo de 5 dias contados do aviso de ${dataHoraCompleta(new Date(p.avisoEm))}, conforme as regras da plataforma.`
- L192: `` por decisão da equipe da Viva Nomads, em ${diaBRT(dia)}, ${p.atendimento ? `no atendimento ${p.atendimento}, ` : ""}após contestação do morador. ``

**`NOTA_DA_FASE_PARA_A_EQUIPE`** (linha 198)

- L198: `Nesta fase, a contestação pode ser sobre o desconto. A equipe confirma só se o valor foi recebido; ela não julga o desconto.`

**`rotuloDoAcerto`** (linha 210)

- L211: `aguardando a confirmação do morador`
- L212: `contestada pelo morador`
- L212: `contestada pelo morador — fale pela Central de Ajuda`
- L213: `devolução com descontos`
- L213: `devolução`
- L215: `${comDescontos} confirmada por falta de resposta do morador`
- L216: `${comDescontos} confirmada pela equipe da Viva`
- L217: `${comDescontos} confirmada pelo morador`

**`linhaDaContestacaoSemChamado`** (linha 246)

- L253: `Contestação de devolução sem atendimento aberto`
- L254: `contestada em ${diaBRT(a.contestado_em)}`
- L258: `Ver o contrato`

#### `src/lib/data/documentos-actions.ts`

**`registrarDevolucaoCaucao`** (linha 247)

- L249: `Contrato não encontrado.`
- L250: `Só o proprietário registra a devolução.`
- L257: `Não foi possível registrar agora. Tente de novo.`
- L267: `Não foi possível registrar agora. Tente de novo.`
- L275: `Não foi possível registrar agora. Tente de novo.`
- L305: `Não foi possível registrar agora.`

#### `src/lib/data/devolucao-caucao-actions.ts`

**`MSG_SEM_LEITURA`** (linha 42)

- L42: `Não foi possível ler a devolução. Tente de novo em instantes.`

**`MSG_SO_O_DONO`** (linha 44)

- L44: `Só o proprietário do imóvel anexa o comprovante.`

**`MSG_JA_DECIDIDA`** (linha 46)

- L46: `A equipe já decidiu esta contestação.`

**`MSG_OUTRO_CHAMADO`** (linha 48)

- L48: `Este chamado não é o da contestação desta devolução: decida no chamado ligado a ela.`

**`MSG_DEVOLUCAO_ENCERRADA`** (linha 50)

- L50: `Esta devolução já está encerrada: o comprovante não pode ser anexado.`

**`MSG_JA_ANEXADO`** (linha 52)

- L52: `O comprovante desta devolução já foi anexado.`

**`MSG_ARQUIVO`** (linha 54)

- L54: `Envie o comprovante em PDF (até 15 MB) ou numa imagem JPG, PNG ou WebP (até 8 MB).`

**`MSG_PDF_ILEGIVEL`** (linha 56)

- L56: `Não foi possível abrir este PDF. Envie o comprovante completo, ou uma foto dele.`

**`MSG_ESPERA_ANEXO`** (linha 58)

- L58: `O prazo do proprietário para anexar o comprovante ainda está a correr. Decida depois do anexo, ou no fim do prazo.`

**`MSG_MOTIVO_DA_DECISAO`** (linha 60)

- L60: `Escreva o motivo da decisão (pelo menos 5 letras): ele vai para o morador e para o proprietário.`

**`MSG_SIMULACAO`** (linha 62)

- L62: `Este chamado é de simulação: só decide devoluções de um contrato em que as duas contas são de teste.`

**`anexarComprovanteDaDevolucao`** (linha 74)

- L81: `Entre para anexar o comprovante.`
- L108: `Não foi possível salvar o comprovante. Tente de novo.`
- L125: `Não foi possível salvar o comprovante. Tente de novo.`

**`decidirDevolucaoPelaCentral`** (linha 145)

- L152: `Sem permissão.`
- L156: `Escolha a decisão.`
- L157: `Chamado não encontrado.`
- L162: `Chamado não encontrado.`
- L166: `Este chamado tem mais de uma devolução; abra um chamado por devolução.`
- L168: `Este chamado não é uma contestação de devolução da caução.`
- L175: `Esta devolução não está contestada.`
- L197: `Não foi possível registrar a decisão agora. Tente de novo.`

## 3. Contestação

### 3.1 Contestação da conferência de saída

Fica na própria secção da conferência. Ver 1.1, bloco `Bloco`: o botão `Contestar`, o campo do motivo e o botão `Enviar contestação`.

### 3.2 Resposta do morador aos descontos (aceitar ou contestar cada um)

#### `src/components/caucao/descontos-morador.tsx`

**`ROTULO_VER_COMPROVANTE`** (linha 33)

- L33: `Ver o comprovante`

**`Provas`** (linha 36)

- L42: `Saída: ${i.comodo}`

**`Cabeca`** (linha 47)

- L57: → texto de constante ou função: linhaRetiradoEm(…)
- L62: → texto de constante ou função: ROTULO_VER_COMPROVANTE

**`RespostaDosDescontos`** (linha 69)

- L103: → texto de constante ou função: MOTIVO_DESCONTOS_RETIRADOS
- L104: → texto de constante ou função: msgRespostaForaDoPrazo(…)
- L108: → texto de constante ou função: LINHA_DA_FRONTEIRA
- L121: → texto de constante ou função: textoRespostaDada(…)
- L128: → texto de constante ou função: BOTOES_DA_RESPOSTA[0]
- L131: → texto de constante ou função: BOTOES_DA_RESPOSTA[1]
- L136: → texto de constante ou função: ROTULO_DO_MOTIVO
- L148: → texto de constante ou função: textoBotaoEnviarRespostas(…)

#### `src/lib/caucao/resposta.ts`

**`LINHA_DA_FRONTEIRA`** (linha 16)

- L17: `Se o dinheiro não chegou, use "Não recebi este valor": a equipe confere pelo comprovante. Se você discorda de um desconto, use "Contesto este desconto": a Viva não decide o desconto, mas registra a sua resposta no dossiê.`

**`BOTOES_DA_RESPOSTA`** (linha 18)

- L18: `Aceito este desconto`
- L18: `Contesto este desconto`

**`ROTULO_DO_MOTIVO`** (linha 20)

- L20: `Por que você contesta este desconto? Isso vai para o proprietário e fica no dossiê.`

**`MSG_MOTIVO_DA_CONTESTACAO`** (linha 22)

- L22: `Escreva o motivo da contestação (pelo menos 5 letras): ele vai para o proprietário e fica no dossiê.`

**`textoBotaoEnviarRespostas`** (linha 23)

- L24: `Enviar as respostas (${p.aceitos} aceito(s), ${p.contestados} contestado(s))`

**`TEXTO_RESPOSTAS_ENVIADAS`** (linha 26)

- L26: `Respostas enviadas. O proprietário foi avisado.`

**`textoRespostaDada`** (linha 31)

- L32: `Você`
- L32: `O morador`
- L33: `${quem} aceitou este desconto.`
- L34: `${quem} contestou este desconto: ${p.motivo ?? ""}`

**`msgRespostaForaDoPrazo`** (linha 41)

- L42: `O prazo para responder aos descontos terminou no dia ${horaAnunciada(p.contestarAte)}. Os itens sem resposta passaram a valer como aceitos.`

**`ROTULO_RETIRAR`** (linha 44)

- L44: `Retirar este desconto`

**`textoConfirmarRetirada`** (linha 45)

- L46: `Retirar o desconto de ${brl(p.valor)} (${p.tipo}, ${p.comodo})? Ele sai da conta da caução, e isso não se desfaz.`

**`BOTOES_DA_RETIRADA`** (linha 48)

- L48: `Retirar`
- L48: `Manter`

**`TEXTO_DESCONTO_RETIRADO`** (linha 49)

- L49: `Desconto retirado. O morador foi avisado.`

**`linhaRetiradoEm`** (linha 51)

- L52: `Retirado pelo proprietário em ${diaBR(diaDeBrasilia(p.data))}`

**`textoConfirmarUltimaRetirada`** (linha 55)

- L56: `Este é o último desconto. Ao retirá-lo, a caução de ${brl(p.caucao)} fica liberada por inteiro, e isso não se desfaz.`

**`MOTIVO_DESCONTOS_RETIRADOS`** (linha 59)

- L59: `O proprietário retirou todos os descontos.`

**`MSG_LISTA_MUDADA`** (linha 61)

- L62: `O proprietário retirou um desconto enquanto você respondia. Nada foi enviado ainda: a lista foi atualizada, e as suas respostas aos outros itens continuam marcadas. Confira e envie de novo.`

**`textoRespostasComRetirados`** (linha 67)

- L68: `As respostas aos outros itens foram gravadas, e o proprietário foi avisado.`
- L71: `Respostas enviadas. Enquanto você respondia, o proprietário retirou o desconto de ${brl(i.valor)} (${i.tipo}, ${i.comodo}): a sua resposta a ele não conta, porque ele saiu da caução. ${fim}`
- L74: `Respostas enviadas. Enquanto você respondia, o proprietário retirou ${p.retirados.length} descontos, somando ${brl(soma)}: as suas respostas a eles não contam, porque eles saíram da caução. ${fim}`

**`textoTodosRetiradosNaResposta`** (linha 77)

- L78: `Enquanto você respondia, o proprietário retirou todos os descontos: a caução de ${brl(p.caucao)} está liberada por inteiro. Não há mais nada a responder.`

**`ASSUNTOS_DA_RESPOSTA`** (linha 84)

- L85: `Falta menos de 24 horas para responder aos descontos`
- L86: `O morador respondeu aos descontos`
- L87: `Descontos valendo`
- L88: `Um desconto foi retirado`

**`textoLembreteResposta`** (linha 91)

- L92: `Faltam menos de 24 horas para você responder aos descontos da caução. Depois de ${horaAnunciada(p.contestarAte)}, os itens sem resposta valem como aceitos.`

**`textoRespostasDoMorador`** (linha 95)

- L96: `O morador aceitou ${p.aceitos} e contestou ${p.contestados} desconto(s).`
- L97: `${base} Os contestados somam ${brl(p.contestado)}; a parte que ninguém discute, ${brl(p.indiscutivel)}, está liberada.`

**`textoDescontosValendo`** (linha 100)

- L101: `O prazo de resposta terminou: os descontos valem. A devolução é de ${brl(p.devolver)}, até ${diaBR(p.devolverAte)}.`

**`textoDescontoRetirado`** (linha 104)

- L105: `O proprietário retirou o desconto de ${brl(p.valor)} (${p.tipo}, ${p.comodo}). Os descontos que restam somam ${brl(p.pleiteado)}.`

**`textoLiberacaoRetirados`** (linha 108)

- L109: `O proprietário retirou todos os descontos: a caução de ${brl(p.caucao)} está liberada por inteiro e deve ser devolvida até ${diaBR(p.devolverAte)}.`

**`MSG_JA_RESPONDIDO`** (linha 115)

- L115: `As suas respostas a estes descontos já foram enviadas e não podem ser mudadas.`

**`MSG_RESPOSTA_INDISPONIVEL`** (linha 117)

- L117: `A resposta aos descontos não está disponível agora.`

**`MSG_SO_O_MORADOR`** (linha 119)

- L119: `Só o morador do contrato responde aos descontos.`

**`MSG_RESPOSTAS_NAO_GRAVARAM`** (linha 121)

- L121: `Não foi possível enviar as respostas agora. Tente de novo.`

**`MSG_RETIRADA_INDISPONIVEL`** (linha 123)

- L123: `Não é possível retirar este desconto agora.`

**`MSG_SO_O_DONO_RETIRA`** (linha 125)

- L125: `Só o proprietário do imóvel retira um desconto.`

**`MSG_JA_RETIRADO`** (linha 127)

- L127: `Este desconto já foi retirado.`

**`MSG_RETIRADA_NAO_GRAVOU`** (linha 129)

- L129: `Não foi possível retirar o desconto agora. Tente de novo.`

#### `src/lib/data/resposta-caucao-actions.ts`

Sem texto literal próprio: as mensagens vêm dos módulos acima, por constante.

### 3.3 Confirmar ou contestar a devolução da caução (morador)

#### `src/components/documentos/documentos-contrato.tsx`

**`DevolucaoCaucaoInquilino`** (linha 426)

- L437: «Caução: {formatBRL(acerto.valorDevolvido)} de {formatBRL(acerto.caucaoTotal)} — {rotulo(acerto) || statusHumano(acerto.status)}.»
- L448: `Falha de conexão.`
- L455: «O proprietário registrou a devolução de {formatBRL(acerto.valorDevolvido)} da caução de {formatBRL(acerto.caucaoTotal)}, em {dataBR(acerto.dataDevolucao)}. Você recebeu?»
- L459: «Responda até {horaAnunciada(new Date(acerto.prazoRespostaAte))}. Sem resposta, a devolução vale como confirmada.»
- L465: → texto de constante ou função: linhaDaDevolucaoParcial(…)
- L467: → texto de constante ou função: LINHA_DA_FRONTEIRA
- L471: `O que aconteceu? Isso vai para a equipe da Viva.`
- L472: → texto de constante ou função: MOTIVO_MAXIMO
- L479: `Sim, recebi`
- L483: `Enviar a contestação`
- L483: `Não recebi / discordo`
- L487: `Cancelar`
- L491: `Confirmando, sai o termo de devolução em PDF para os dois.`

#### `src/lib/data/documentos-actions.ts`

**`responderDevolucaoCaucao`** (linha 331)

- L333: `Devolução não encontrada.`
- L339: `Não foi possível registrar agora. Tente de novo.`
- L340: `Devolução não encontrada.`
- L342: `Só o inquilino confirma a devolução.`
- L346: `Esta devolução já foi respondida.`
- L369: `Não foi possível registrar agora.`
- L371: `Esta devolução já foi respondida.`

### 3.4 Disputa da caução (acordo e resultado de fora)

#### `src/components/caucao/disputa-caucao.tsx`

**`ROTULO_VOLTAR`** (linha 45)

- L45: `Voltar`

**`ROTULO_VER_DOCUMENTO`** (linha 46)

- L46: `Ver o documento`

**`DisputaDaCaucao`** (linha 51)

- L124: → texto de constante ou função: CAMPO_DA_PROPOSTA
- L127: → texto de constante ou função: textoAjudaDaProposta(…)
- L129: → texto de constante ou função: BOTAO_ENVIAR_PROPOSTA
- L138: → texto de constante ou função: TITULO_ESTADO_ARQUIVADO
- L139: → texto de constante ou função: textoEstadoArquivado(…)
- L154: → texto de constante ou função: ROTULO_VER_DOCUMENTO
- L159: → texto de constante ou função: ROTULO_REGISTRAR_DEVOLUCAO
- L164: → texto de constante ou função: TEXTO_VIVA_NAO_DECIDE
- L175: → texto de constante ou função: BOTOES_DA_PROPOSTA[0]
- L178: → texto de constante ou função: BOTOES_DA_PROPOSTA[1]
- L191: → texto de constante ou função: BOTOES_DA_DISPUTA[1]
- L196: → texto de constante ou função: BOTOES_DA_DISPUTA[2]
- L200: → texto de constante ou função: rotuloDaVersaoDoDossie(…)
- L204: → texto de constante ou função: PERGUNTA_DO_RESULTADO
- L209: → texto de constante ou função: ROTULOS_DO_RESULTADO[s]
- L214: → texto de constante ou função: CAMPO_DO_VALOR_DO_RESULTADO
- L218: → texto de constante ou função: CAMPO_DO_DOCUMENTO_DO_RESULTADO
- L222: → texto de constante ou função: BOTAO_REGISTRAR_RESULTADO
- L234: → texto de constante ou função: ROTULO_VOLTAR

#### `src/lib/caucao/disputa.ts`

**`oPapel`** (linha 80)

- L80: `O proprietário`
- L80: `O morador`

**`doPapel`** (linha 81)

- L81: `do proprietário`
- L81: `do morador`

**`doResultado`** (linha 82)

- L82: `do vistoriador parceiro`
- L82: `do Juizado Especial`

**`CAMPO_DA_PROPOSTA`** (linha 85)

- L85: `Valor total a devolver ao morador`

**`textoAjudaDaProposta`** (linha 86)

- L87: `Entre ${brl(p.piso)}, a parte que ninguém discute, e ${brl(p.caucao)}, a caução inteira. Já devolvido: ${brl(p.devolvido)}.`

**`BOTAO_ENVIAR_PROPOSTA`** (linha 89)

- L89: `Enviar a proposta`

**`textoConfirmarProposta`** (linha 90)

- L91: `Enviar a proposta de devolução total de ${brl(p.valor)}? Você não poderá retirá-la: ela vale até a outra parte aceitar ou recusar.`

**`textoPropostaEnviada`** (linha 93)

- L94: `Proposta enviada. ${oPapel(p.para)} foi avisado.`

**`textoPropostaPropria`** (linha 98)

- L99: `A sua proposta: devolução total de ${brl(p.valor)}, enviada em ${diaBR(diaDeBrasilia(p.data))}. Aguardando a resposta ${doPapel(p.espera)}.`

**`textoPropostaRecebida`** (linha 101)

- L102: `${oPapel(p.de)} propôs um acordo: devolução total de ${brl(p.valor)}, enviada em ${diaBR(diaDeBrasilia(p.data))}.`

**`BOTOES_DA_PROPOSTA`** (linha 104)

- L104: `Aceitar o acordo`
- L104: `Recusar e propor outro valor`

**`textoConfirmarAceite`** (linha 107)

- L108: `Aceitar o acordo de devolução total de ${brl(p.valor)}? A disputa se encerra, e isso não se desfaz.`

**`TEXTO_ACORDO_ACEITO`** (linha 110)

- L110: `Acordo aceito. A disputa está encerrada.`

**`textoConfirmarRecusa`** (linha 111)

- L112: `Recusar a proposta de ${brl(p.valor)}? A disputa continua aberta, e a sua contraproposta vai a seguir.`

**`TEXTO_PROPOSTA_RECUSADA`** (linha 114)

- L114: `Proposta recusada. A sua contraproposta foi enviada.`

**`PERGUNTA_DO_RESULTADO`** (linha 117)

- L117: `De onde vem o resultado?`

**`ROTULOS_DO_RESULTADO`** (linha 118)

- L118: `Vistoriador parceiro`
- L118: `Juizado Especial`

**`CAMPO_DO_VALOR_DO_RESULTADO`** (linha 119)

- L119: `Valor total a devolver ao morador, pelo resultado`

**`CAMPO_DO_DOCUMENTO_DO_RESULTADO`** (linha 120)

- L120: `Documento do resultado (laudo ou decisão, em PDF ou imagem)`

**`BOTAO_REGISTRAR_RESULTADO`** (linha 121)

- L121: `Registrar o resultado`

**`textoConfirmarResultado`** (linha 122)

- L123: `Registrar o resultado ${doResultado(p.saida)}: devolução total de ${brl(p.valor)}? A disputa se encerra, a outra parte é avisada e vê o documento, e isso não se desfaz.`

**`TEXTO_RESULTADO_REGISTRADO`** (linha 125)

- L125: `Resultado registrado. A disputa está encerrada.`

**`msgAbaixoDoPiso`** (linha 128)

- L129: `O valor não pode ficar abaixo de ${brl(p.piso)}, a parte que ninguém discute.`

**`msgAcimaDaCaucao`** (linha 131)

- L132: `O valor não pode passar da caução de ${brl(p.caucao)}.`

**`MSG_JA_HA_PROPOSTA`** (linha 134)

- L134: `Já há uma proposta aberta. Aguarde a resposta, ou responda à que você recebeu.`

**`MSG_PROPRIA`** (linha 135)

- L135: `Quem fez a proposta não pode aceitá-la.`

**`MSG_JA_RESPONDIDA`** (linha 136)

- L136: `Esta proposta já foi respondida.`

**`MSG_DISPUTA_ENCERRADA`** (linha 137)

- L137: `Esta disputa já foi encerrada.`

**`MSG_RESULTADO_SEM_DOCUMENTO`** (linha 138)

- L138: `Anexe o documento do resultado (laudo ou decisão).`

**`MSG_SO_AS_PARTES`** (linha 139)

- L139: `Só o proprietário e o morador deste contrato agem nesta disputa.`

**`MSG_DESCONTOS_NAO_MUDAM`** (linha 140)

- L140: `Depois do acordo ou do resultado, os descontos não mudam mais: vale o valor registrado.`

**`MSG_NAO_REGISTROU`** (linha 141)

- L141: `Não foi possível registrar agora. Tente de novo.`

**`MSG_ARQUIVO_NAO_SUBIU`** (linha 143)

- L143: `Não foi possível enviar o arquivo. Confira o tamanho e tente de novo.`

**`MSG_DOCUMENTO_DO_RESULTADO_INVALIDO`** (linha 145)

- L145: `Envie o documento do resultado em PDF (até 15 MB) ou numa imagem JPG, PNG ou WebP (até 8 MB).`

**`MSG_DISPUTA_INDISPONIVEL`** (linha 147)

- L147: `A disputa da caução não está disponível agora.`

**`MSG_PROPOSTA_SEM_EFEITO`** (linha 149)

- L149: `Esta proposta ficou sem efeito: a conta da caução mudou depois dela.`

**`MSG_SEM_EFEITO_NAO_SE_ACEITA`** (linha 151)

- L151: `Esta proposta ficou sem efeito e já não pode ser aceita.`

**`ASSUNTOS_DA_DISPUTA`** (linha 168)

- L169: `Proposta de acordo na Caução`
- L170: `Acordo registrado`
- L171: `Proposta de acordo recusada`
- L172: `Resultado da disputa registrado`
- L173: `Proposta de acordo sem efeito`

**`PapelNoAviso`** (linha 175)

- L175: `Proprietário`
- L175: `Morador`

**`textoAvisoProposta`** (linha 177)

- L178: `${PapelNoAviso(p.de)} propôs um acordo: devolução total de ${brl(p.valor)}. Aceite ou recuse no contrato.`

**`textoAvisoAcordo`** (linha 181)

- L182: `O acordo foi registrado: a devolução total é de ${brl(p.valor)}, até ${diaBR(p.devolverAte)}. A disputa está encerrada.`

**`textoAvisoRecusada`** (linha 185)

- L186: `A proposta de acordo de ${brl(p.valor)} foi recusada. A disputa continua aberta.`

**`textoAvisoResultado`** (linha 189)

- L190: `${PapelNoAviso(p.de)} registrou o resultado ${doResultado(p.saida)}: devolução total de ${brl(p.valor)}. O documento está no contrato. A disputa está encerrada.`

**`textoAvisoPropostaSemEfeito`** (linha 194)

- L195: `A proposta de acordo de ${brl(p.valor)} ficou sem efeito: um desconto foi retirado, e a parte que ninguém discute passou a ${brl(p.piso)}. Se quiser, faça uma nova proposta.`

**`textoAvisoPropostaSemEfeitoNoAceite`** (linha 199)

- L200: `A proposta de acordo de ${brl(p.valor)} ficou sem efeito: a conta da caução mudou depois dela, e o valor saiu dos limites (${brl(p.piso)} a ${brl(p.caucao)}). Se quiser, faça uma nova proposta.`

**`ASSUNTOS_DO_ARQUIVAMENTO`** (linha 205)

- L206: `A disputa será arquivada em 7 dias`
- L207: `Disputa arquivada`

**`textoAvisoArquivamento`** (linha 210)

- L211: `A disputa da caução está sem movimento há 83 dias. Se nada for registrado até ${diaBR(p.arquivaEm)}, ela será arquivada. Para mantê-la aberta, registre uma proposta de acordo ou o resultado externo.`

**`TEXTO_DISPUTA_ARQUIVADA`** (linha 214)

- L215: `A disputa da caução foi arquivada depois de 90 dias sem movimento. A Viva não decidiu nada: os itens contestados ficam como estavam, e o dossiê continua disponível no contrato. Para retomá-la, registre um acordo ou o resultado externo.`

**`TITULO_ESTADO_ARQUIVADO`** (linha 217)

- L217: `Disputa arquivada`

**`textoEstadoArquivado`** (linha 218)

- L219: `Arquivada em ${diaBR(diaDeBrasilia(p.data))}, depois de 90 dias sem movimento. A Viva não decidiu nada. Para retomá-la, registre um acordo ou o resultado externo.`

**`BOTOES_DA_DISPUTA`** (linha 228)

- L228: `Baixar o dossiê`
- L228: `Propor um acordo`
- L228: `Registrar o resultado`

**`ROTULO_REGISTRAR_DEVOLUCAO`** (linha 230)

- L230: `Registrar a devolução`

**`TITULO_ENCERRADA_POR_ACORDO`** (linha 231)

- L231: `Disputa encerrada por acordo`

**`tituloEncerradaPeloResultado`** (linha 232)

- L233: `Disputa encerrada pelo resultado ${doResultado(p.saida)}`

**`textoEncerradaPorAcordo`** (linha 235)

- L236: `Acordo aceito em ${diaBR(diaDeBrasilia(p.data))}: devolução total de ${brl(p.valor)}. Já devolvido: ${brl(p.devolvido)}. Falta devolver: ${brl(p.falta)}, até ${diaBR(p.devolverAte)}.`

**`textoEncerradaPeloResultado`** (linha 238)

- L239: `Resultado registrado em ${diaBR(diaDeBrasilia(p.data))} ${p.papel === "dono" ? "pelo proprietário" : "pelo morador"}: devolução total de ${brl(p.valor)}. Já devolvido: ${brl(p.devolvido)}. Falta devolver: ${brl(p.falta)}, até ${diaBR(p.devolverAte)}. O documento está no contrato.`

#### `src/lib/caucao/dossie.ts`

**`rotuloDaVersaoDoDossie`** (linha 44)

- L45: `Dossiê de ${dataEHora(p.geradoEm)} (versão ${p.versao})`

**`MSG_DOSSIE_FALHOU`** (linha 49)

- L49: `Não foi possível gerar o dossiê agora. Tente de novo em instantes.`

**`TEXTO_DOSSIE_EM_PREPARACAO`** (linha 50)

- L50: `Dossiê em preparação`

#### `src/lib/caucao/prazos.ts`

**`TEXTO_VIVA_NAO_DECIDE`** (linha 24)

- L24: `A Viva não decide a disputa. Ela entrega ${DOSSIE_EM_PDF} e oferece as saídas: acordo entre as partes, vistoriador parceiro ou Juizado Especial.`

#### `src/lib/data/disputa-caucao-actions.ts`

Sem texto literal próprio: as mensagens vêm dos módulos acima, por constante.

## 4. Termo de devolução da caução (PDF)

Em `conteudoDocumento`, as linhas 198 a 210 são o cabeçalho e o rodapé comuns a todos os documentos. Os ramos do recibo e do comprovante (linhas 211 a 263) ficam de fora desta lista.

#### `src/lib/fiscal/documento.ts`

**`SEM_DESCONTOS`** (linha 56)

- L56: `Sem descontos`

**`linhaDasChaves`** (linha 62)

- L63: `Chaves entregues em`

**`emAbertoDoTermo`** (linha 89)

- L91: `a definir pela disputa`
- L91: `a devolver`

**`linhaDaOrigemDosDescontos`** (linha 95)

- L97: `Descontos aceitos pelo locatário ou vencido o prazo de resposta.`
- L98: `Descontos definidos por acordo entre as partes.`
- L99: `Descontos definidos pelo resultado do vistoriador parceiro.`
- L100: `Descontos definidos pelo resultado do Juizado Especial.`

**`linhaDoEncerramento`** (linha 105)

- L106: `pelo proprietário`
- L106: `pelo locatário`
- L107: `acordo aceito ${pelo} em ${dataBR(p.data)}`
- L108: `prazo de resposta do locatário encerrado em ${dataBR(p.data)}`
- L109: `resultado ${p.como === "vistoriador" ? "do vistoriador parceiro" : "do Juizado Especial"} registrado ${pelo} em ${dataBR(p.data)}`

**`ROTULO_TIPO`** (linha 161)

- L162: `Recibo de locação`
- L163: `Comprovante de Caução`
- L164: `Termo de devolução da Caução`

**`FORMA`** (linha 167)

- L167: `Pix`
- L167: `transferência`
- L167: `outra forma`

**`conteudoDocumento`** (linha 191)

- L198: `Número`
- L199: `Emitido em`
- L201: `Locador`
- L202: `Locatário`
- L203: `Imóvel`
- L204: `Contrato`
- L207: `Documento gerado pela plataforma Viva Nomads a partir do registro do locador e da confirmação do locatário. Não é nota fiscal.`
- L208: `A Viva Nomads não recebe aluguel nem caução: os valores são pagos diretamente entre as partes.`
- L210: `Confira a autenticidade em ${d.conferirUrl}`
- L272: `pelo morador`
- L276: `Contrato ${d.contratoRef}`
- L279: `Caução depositada`
- L280: `Descontos`
- L281: `Valor devolvido`
- L282: `Devolvido em`
- L284: `Confirmada em`
- L284: `Confirmado pelo locatário em`
- L288: `` ${d.locador.nome} declara ter devolvido a ${d.locatario.nome} o valor de ${brl(d.valor)} referente à caução do contrato ${d.contratoRef}${descontos > 0 ? `, com descontos de ${brl(descontos)}` : ", sem descontos"}. ``
- L289: `Confirmação: ${d.confirmacao}`
- L290: `Este termo encerra a caução deste contrato.`
- L290: `O locatário confirmou o recebimento na plataforma. Este termo encerra a caução deste contrato.`

**`termoDosItens`** (linha 297)

- L299: `Este termo encerra a caução deste contrato.`
- L301: `Contrato ${d.contratoRef}`
- L307: `pelo acordo entre as partes`
- L307: `pelo resultado do vistoriador parceiro`
- L307: `pelo resultado do Juizado Especial`
- L313: `Caução depositada`
- L314: `Total devolvido`
- L315: `Descontos`
- L316: `Encerrada em`
- L322: `${d.locador.nome} declara que a caução do contrato ${d.contratoRef}, de ${brl(caucao)}, foi encerrada sem devolução, ${fixou}.`
- L323: `${d.locador.nome} declara que a caução do contrato ${d.contratoRef}, de ${brl(caucao)}, foi encerrada sem devolução: os descontos de ${brl(caucao)} cobrem a caução inteira.`
- L339: `Caução depositada`
- L340: `Total devolvido`
- L340: `${brl(total)}, em ${n} ${n === 1 ? "devolução" : "devoluções"}`
- L341: `Descontos`
- L342: `Encerrada em`
- L347: `` ${d.locador.nome} declara ter devolvido a ${d.locatario.nome} o total de ${brl(total)} referente à caução do contrato ${d.contratoRef}, ${desc > 0 ? `com descontos de ${brl(desc)}` : "sem descontos"}, em devoluções já confirmadas. O encerramento não teve devolução nova. ``
- L355: `pelo morador`
- L356: `Confirmada em`
- L356: `Confirmado pelo locatário em`
- L358: `Caução depositada`
- L359: `Já devolvido antes desta devolução`
- L360: `Devolvido agora`
- L361: `Total devolvido`
- L363: `Confirmação: ${d.confirmacao}`
- L369: `Em aberto`
- L369: `Devolvido em`
- L371: `${d.locador.nome} declara ter devolvido a ${d.locatario.nome} o valor de ${brl(d.valor)}, referente a parte da caução do contrato ${d.contratoRef}.`
- L373: `Este termo registra uma devolução parcial: a caução deste contrato continua em aberto.`
- L382: `Descontos`
- L382: `Devolvido em`
- L385: `` ${d.locador.nome} declara ter devolvido a ${d.locatario.nome} o total de ${brl(total)} referente à caução do contrato ${d.contratoRef}, ${desc > 0 ? `com descontos de ${brl(desc)}` : "sem descontos"}. ``
- L387: `O locatário confirmou o recebimento na plataforma. ${fecho}`

## 5. Encerrar o contrato (saída antecipada)

Página `/dashboard/estadia/[contratoId]/encerrar`. Tem dois passos: o motivo, e depois "O que acontece" com a confirmação na própria página.

### 5.1 Entrada pela página da estadia

#### `src/lib/estadia/acoes.ts`

**`encerrarDaEstadia`** (linha 67)

- L68: `Encerrar contrato`

#### `src/lib/estadia/estadia.ts`

**`acoesDaEstadia`** (linha 280), só a acção de encerrar

- L286: `Encerrar contrato`

### 5.2 Tela

#### `src/app/(dashboard)/dashboard/estadia/[contratoId]/encerrar/page.tsx`

**`metadata`** (linha 9)

- L9: `Encerrar contrato`

**`EncerrarPage`** (linha 18)

- L25: `Minha estadia`
- L26: `Encerrar contrato`
- L26: `${e.imovel.titulo} · Contrato ${e.numero}`
- L28: `Este contrato já está encerrado.`
- L30: `Já existe um pedido de encerramento. A Viva está conduzindo com vocês.`

#### `src/app/(dashboard)/dashboard/estadia/[contratoId]/encerrar/encerrar-tela.tsx`

**`EncerrarTela`** (linha 15)

- L27: `Por que encerrar?`
- L35: `Conte em poucas palavras`
- L39: `Continuar`
- L45: `O que acontece`
- L49: → texto de constante ou função: TEXTO_REGRAS_DESLIGADAS
- L53: `Confirmar o pedido de encerramento? A outra parte e a Viva são avisadas.`
- L54: `Confirmar pedido`
- L67: `Pedir encerramento`
- L70: `Voltar`

#### `src/components/ui/confirmar-na-pagina.tsx`

**`ConfirmarNaPagina`** (linha 12)

- L14: `Confirmar`
- L68: `Aguarde…`
- L71: `Cancelar`

### 5.3 Textos dos módulos que a tela usa

#### `src/lib/estadia/encerramento.ts`

**`MOTIVOS_ENCERRAMENTO`** (linha 11)

- L12: `Mudança de planos do morador`
- L13: `Imóvel indisponível (proprietário)`
- L14: `Problema no imóvel`
- L15: `Acordo entre as partes`
- L16: `Outro`

**`TEXTO_REGRAS_DESLIGADAS`** (linha 21)

- L22: `As regras de encerramento estão sendo finalizadas. Ao confirmar, a Viva recebe o pedido e conduz o encerramento com vocês.`

**`validarPedidoEncerramento`** (linha 37)

- L39: `Escolha um motivo.`
- L41: `Conte em poucas palavras o motivo.`

### 5.4 Mensagens do servidor que a tela mostra

#### `src/lib/data/estadia-actions.ts`

**`pedirEncerramento`** (linha 622)

- L625: `Este contrato já está encerrado.`
- L635: `Já existe um pedido de encerramento aberto para este contrato.`
- L635: `Não foi possível registrar o pedido.`

#### `src/lib/data/estadia.ts`

**`MSG_ESTADIA_NAO_CARREGOU`** (linha 78)

- L78: `Não foi possível carregar a estadia agora. Tente de novo.`

**`contextoDaEstadia`** (linha 80): a sessão e o papel no contrato, conferidos por `pedirEncerramento` antes de tudo (`estadia-actions.ts`, L623)

- L81: `Contrato não encontrado.`
- L84: `Serviço indisponível.`
- L88: `Entre para continuar.`
- L90: → texto de constante ou função: MSG_ESTADIA_NAO_CARREGOU
- L92: `Contrato não encontrado.`
- L94: `Contrato não encontrado.`

### 5.5 Quando a conexão cai ao confirmar

`EncerrarTela` chama `pedirEncerramento` dentro de `semQuedaDeRede`, sem frase própria (L59). Se a chamada nem chega ao servidor, a tela mostra, no mesmo sítio do erro do servidor (L75–L78), uma destas frases:

#### `src/lib/erro-de-rede.ts`

**`MSG_SEM_CONEXAO`** (linha 12): a conexão caiu

- L12: `A conexão caiu. Confira a internet e tente de novo.`

**`MSG_ACAO_FALHOU`** (linha 43): outra falha sem motivo vindo do servidor (a frase padrão de `semQuedaDeRede`)

- L43: `Não foi possível concluir agora. Tente de novo.`

### 5.6 Depois do pedido: a página da estadia

Confirmado o pedido, a tela volta para a página da estadia (`HREF_ESTADIA`, L61), que passa a mostrar o painel do pedido às duas partes. A entrada "Encerrar contrato" (5.1) deixa de levar ao formulário: a página de encerrar mostra então a frase de L30 da 5.2.

#### `src/app/(dashboard)/dashboard/estadia/[contratoId]/page.tsx`

**`EstadiaPage`**, só o painel do pedido de encerramento (linha 143)

- L144: `Pedido de encerramento`
- L146: «{ROTULO_STATUS_ENCERRAMENTO[e.encerramento.status] ?? "Pedido recebido"} · {rotuloMotivo(e.encerramento.motivo)}»
- L148: `A Viva conduz o encerramento com vocês. Nenhum valor foi calculado pela plataforma.`

#### `src/lib/estadia/encerramento.ts`

**`ROTULO_STATUS_ENCERRAMENTO`** (linha 24)

- L25: `Pedido recebido`
- L26: `A Viva está conduzindo`
- L27: `Concluído`
- L29: `Sem efeito` (só na Central da equipe; as partes não o veem)
- L30: `Arquivado` (só na Central da equipe; as partes não o veem)

**`rotuloMotivo`** (linha 33): o motivo escrito com os rótulos de `MOTIVOS_ENCERRAMENTO` (5.3)

- L34: `Outro` (motivo desconhecido)

### 5.7 Quando a página não abre

A página chama `notFound()` com um endereço que não é de contrato, ou com um contrato que não existe ou não é desta conta (L20 e L22 da 5.2). Se a leitura do contrato falhar, a página cai no erro do painel (`carregarEstadia` lança `MSG_ESTADIA_NAO_CARREGOU`).

#### `src/components/ui/voltar-lista.tsx`

**`VoltarLista`** (linha 9), o link do topo da 5.2 (L25)

- L16: «← {rotulo}»

#### `src/app/(dashboard)/dashboard/not-found.tsx`

**`metadata`** (linha 5)

- L5: `Página não encontrada`

**`NaoEncontradoNoPainel`** (linha 14)

- L19: `Página não encontrada`
- L21: `Este endereço não existe mais ou não é desta conta. Estadias, propostas, visitas e pedidos abrem só para quem faz parte deles.`
- L24: `Voltar ao painel`
- L26: `Falar com a Viva`

#### `src/app/(dashboard)/dashboard/error.tsx`

**`ErroDoPainel`** (linha 12)

- L18: `Não conseguimos abrir esta tela`
- L19: `Foi só um tropeço. Tente de novo; se continuar, volte ao início do painel.`
- L22: `Tentar de novo`
- L25: `Voltar ao painel`
- L28: → texto de constante ou função: CodigoDoErro

#### `src/components/ui/codigo-do-erro.tsx`

**`CodigoDoErro`** (linha 4)

- L9: «Código para a equipe: {codigo}»
