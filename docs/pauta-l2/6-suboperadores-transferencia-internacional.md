# Pauta L2, peça 6: suboperadores completos e transferência internacional

**O ponto de partida:**
- A tabela da §5 da Privacidade lista só **Asaas** e **ZapSign** (`src/app/(public)/privacidade/page.tsx:37-51`).
- O bloco «PONTOS PARA REVISÃO JURÍDICA» já pede para avaliar:
  - a infraestrutura (Supabase, Vercel), o e-mail transacional e os mapas (`:19-21`);
  - a transferência internacional, «art. 33 da LGPD» (`:22-23`).
- **Regra das integrações:** cada uma só corre de verdade se a sua variável de ambiente existir (`docs/INTEGRACOES.md:3-4`). O código não diz quais estão definidas em produção. A única exceção é a `ANTHROPIC_API_KEY`, que um comentário diz estar em produção (`src/lib/flags.ts:186`).

## Região do que o código mostra
- **Vercel:** `"regions": ["iad1"]`, nos EUA, Virgínia (`vercel.json:4`).
- **Supabase:** um teste diz «Supabase em us-east-1 / Virgínia = iad1» (`src/lib/vercel-regiao.test.ts:5-6`).
- **Documentos desatualizados:** `README.md:84` e `DEPLOY.md:26,42` dizem São Paulo («gru1»). Contradizem o `vercel.json`.
- **Os outros serviços:** a região não consta no código.

## A tabela completa: quem recebe dado pessoal, pelo código

| Serviço | Dados pessoais | Finalidade | Na §5 hoje? | Como liga | Região no código |
|---|---|---|---|---|---|
| Supabase | todo o banco (perfis, e-mail, CPF, contratos, mensagens), login, fotos | banco, login, arquivos | não | essencial | us-east-1 (comentário de teste) |
| Vercel | todo o tráfego; analytics | hospedagem | não | essencial | iad1 (EUA) |
| Asaas | nome, e-mail, CPF ou CNPJ | cobrança da taxa de serviço | **sim** | `ASAAS_API_KEY` | não consta |
| ZapSign | nomes e e-mail das partes | assinatura do contrato | **sim** | `ZAPSIGN_API_TOKEN` | não consta |
| Resend | e-mail e conteúdo | e-mail transacional | não | `RESEND_API_KEY` | não consta |
| SMTP do Supabase Auth | e-mail | confirmação e senha | não | painel do Supabase | não consta |
| Z-API (WhatsApp) | telefone e texto | notificações | não | `ZAPI_INSTANCE` + `ZAPI_TOKEN` | não consta |
| Expo / Google FCM | token do aparelho e texto | push | não | sempre / `FCM_SERVICE_ACCOUNT_JSON` | não consta |
| Anthropic | mensagens do chat da Viva; transcrição de chamados; PDF ou imagem do documento do imóvel; dados e fotos do imóvel | atendimento por IA; leitura do documento; anúncio | só a §6 descreve o anúncio, sem nome | `ATENDIMENTO_IA_ATIVO`; chave sem chave própria para o documento; `GERACAO_IA_ATIVA` | não consta |
| Mapbox | endereço digitado, coordenadas | geocodificação, bairro, rotas | não | token | não consta |
| Google Places / Routes | coordenadas do imóvel | proximidades, ônibus | não | `GOOGLE_PLACES_API_KEY`; `ROTAS_ONIBUS_ATIVO` | não consta |
| Cloudflare Turnstile | IP | CAPTCHA | não | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | não consta |
| LinkedIn | identificador da conta (guardado como hash) | selo «LinkedIn conectado» | não | `LINKEDIN_CLIENT_ID` | não consta |
| SMS do Supabase Auth (Twilio ou outro) | telefone | código de verificação | não | provedor no painel; a tela diz «em breve» | não consta |
| CAF / Certta | nome, CPF, documento | verificação de identidade | não («em breve», §7) | `CAF_API_TOKEN`; desligada até ao contrato | não consta |
| OCR e CNPJ genéricos | documento; CNPJ do proprietário | leitura do documento | não | `*_API_URL` + `*_API_TOKEN` | não consta |
| NFS-e (Focus NFe / PlugNotas) | dados fiscais | nota fiscal | não | `NFSE_API_TOKEN` | não consta |
| OpenAI | áudio (área interna dos sócios) | transcrição | não | `TRANSCRICAO_API_KEY` | não consta |
| Google Drive (rclone) | cópia do banco e dos arquivos | backup noturno | não | script de backup | não consta |
| ViaCEP, BrasilAPI, Nominatim, Carto | CEP, endereço | endereço e mapa base | não | sem chave | não consta |

Fontes, linha a linha:
- `src/lib/payments/asaas.ts:21,100-102`
- `src/lib/integrations/zapsign.ts:14,64-66`
- `src/lib/notifications/email.ts:12-36`
- `src/lib/notifications/whatsapp.ts:8-10,44-51`
- `src/lib/notifications/push.ts:11,39-41`
- `src/app/api/viva/chat/route.ts:19-30`
- `src/lib/atendimento/viva-servidor.ts:52,779-787`
- `src/lib/documento/conferidor.ts:33,63-68`
- `src/app/api/ai/anuncio/route.ts:34`
- `src/lib/integrations/geocoding.ts`
- `src/lib/integrations/places.ts`
- `src/lib/integrations/rotas.ts:6,39,80`
- `src/lib/seguranca/captcha-servidor.ts:21-23`
- `src/lib/linkedin/servidor.ts:32-52`
- `src/lib/telefone/disponibilidade.ts:15-16`
- `src/lib/integrations/caf.ts:56,92-97`
- `src/lib/integrations/conferencia-doc.ts:4-20`
- `src/lib/integrations/nfse.ts:12`
- `src/lib/socios/caixa-actions.ts:58-67`
- `docs/e929-backup-storage.md:16-18`
- `src/lib/cep/buscar.ts`

**Não há** Sentry nem PostHog (`docs/INTEGRACOES.md:84-86`).

## Contradições
1. A §5 diz-se «fonte única dos parceiros» (`privacidade/page.tsx:37`), mas lista 2 dos cerca de 20 serviços que recebem dado pessoal.
2. `src/lib/flags.ts:42` diz que a IA está «Coberta na Política de Privacidade (seção 5)». Está na §6, e sem o nome do provedor.
3. `README.md` e `DEPLOY.md` dizem São Paulo; o `vercel.json` diz `iad1`.

## PROPOSTA DE TEXTO (Privacidade §5)
- **Uma tabela em dois blocos.**
  - **Infraestrutura:** Supabase, Vercel, e-mail (Resend e SMTP do Supabase), backup.
  - **Parceiros por finalidade:** Asaas, ZapSign, WhatsApp, push, IA, mapas, CAPTCHA, LinkedIn.
- **Regra de entrada:** cada linha só entra quando a integração está ligada em produção. A lista do que está ligado vem do Daniel, porque o código não a tem.
- **Linha nova de transferência internacional:**
> Alguns parceiros armazenam ou processam dados fora do Brasil, como a hospedagem e o banco de dados, nos Estados Unidos. Nesses casos, a transferência segue o art. 33 da LGPD, com [base do parecer: cláusulas-padrão da ANPD, consentimento específico, ou outra].
- **Na §6, o nome do provedor de IA:**
> O texto e as fotos do anúncio são enviados ao provedor de IA (Anthropic) para gerar a sugestão; não enviamos seu contato nem o endereço exato. [Frase sobre o que as fotos podem mostrar, conforme o parecer.]

## O que se pede ao parecer
- Qual a base do art. 33 para a hospedagem e o banco nos EUA? Cláusulas-padrão contratuais da ANPD (Res. CD/ANPD 19/2024) ou outra?
- A infraestrutura (Supabase, Vercel) entra na tabela como suboperador ou em bloco à parte?
- Os serviços sem chave definida em produção ficam fora da tabela até ligarem, como fizemos com a CAF?
- A IA que lê o documento do imóvel (PDF ou imagem, que pode ter nome e CPF do proprietário) precisa de linha própria e de aviso no envio do documento?
- A área interna dos sócios (transcrição de áudio) entra na Política de Privacidade pública?
- A §6 de hoje diz que a IA não recebe «dados pessoais», mas as fotos do anúncio vão para o provedor e uma foto pode mostrar pessoas ou documentos. A frase «nem dados pessoais» pode ficar? Ou a §6 deve dizer que as fotos podem conter dados pessoais e pedir ao proprietário que não os mostre?
