# Contribuindo — regras permanentes

Regras de arquitetura e produto que **não** podem ser quebradas por trabalho novo.
Elas nascem da regra de ouro do negócio e da integridade da área logada.

## Regra de ouro (modelo de negócio)

A plataforma **conecta, verifica, documenta e registra — NUNCA movimenta dinheiro.**
Todo o vocabulário do produto tem que sustentar isso.

- **Vocabulário proibido na UI** (em contexto de aluguel/caução): `carteira`, `saldo`,
  `repasse`, e qualquer termo que sugira que a plataforma retém/movimenta valores.
- Todo serviço é **"via parceiro"** com status honesto. Enquanto a parceria não estiver
  assinada, o card fica **sem CTA ativo**, com status "em estruturação — via parceiro".

## Integridade da casca do dashboard

1. **Toda rota nova do dashboard nasce dentro do route group `src/app/(dashboard)/`.**
   Esse grupo aplica `AuthGuard` + `DashboardShell` (menu lateral + barra do topo).
   Nunca crie uma tela de área logada fora dele (o sintoma é a página abrir "solta",
   sem menu — foi o bug de `Pedidos de moradia`).
2. **Todo item de menu aponta para uma rota interna** (`/dashboard/*`, `/qualificar`,
   `/admin*`) e renderiza dentro da casca. Nunca aponte um item de menu para uma rota
   do grupo `(public)`.
3. **Item de menu sem página pronta usa o placeholder padrão** `<EmConstrucao/>`
   (`src/components/dashboard/primitives.tsx`) — nunca 404, nunca página em branco,
   nunca rota pública. **REGRA DEFINITIVA (QA 10/07):** o `<EmConstrucao/>` é
   exclusivo para rota que **ainda não existe** no código. Página **já construída
   NUNCA regride** para o placeholder — na dúvida, pergunte antes de rebaixar.
4. **O menu do proprietário tem no máximo 9 itens.** Funcionalidade nova entra como
   **card do hub Ferramentas** (`/dashboard/ferramentas`) ou como **seção de uma
   página existente** — não como novo item de menu, salvo decisão explícita de produto.
   Menu atual: Visão geral · Meus imóveis · Pedidos de moradia · Mensagens · Fechamento ·
   Contratos & blocos · Ferramentas · Assinatura · Conta. Grupo Admin só para `role=admin`.
   **O menu do inquilino tem no máximo 7 itens** (mesma regra). Menu atual: Visão geral ·
   Meus pedidos · Favoritos & comparações · Minhas locações · Mensagens · Verificação ·
   Conta. Comparar e Buscas salvas são **abas** dentro de "Favoritos & comparações"
   (`src/components/dashboard/favoritos-tabs.tsx`), não itens de menu. "Solicitações" é
   **contextual**: só entra no menu quando há locação ativa (`useHasActiveLocacao`).
5. **Papel:** nenhum link de contexto de um papel aponta para página do outro papel.
   Área de admin só existe no DOM para `role=admin` (não é hide por CSS) e tem guard
   de papel no cliente **e** no proxy.

## Remover da UI ≠ apagar

Remover um item do menu (ou esconder atrás de flag) **não** apaga a rota, a página, a
tabela nem a coluna. O que sai da navegação continua vivo no código (rota sem link ou
atrás de flag `NEXT_PUBLIC_<FLAG>`), até decisão explícita de remoção de dados.

## Verificação automática

O e2e `e2e/qa-full.mjs` verifica que **nenhum item de menu renderiza fora da casca**
(todos têm a sidebar). Rode-o antes de mexer no menu ou em rotas do dashboard.

## Migrações: o merge aplica

Toda migração nova `supabase/migrations/NNNN_nome.sql` vem com
`supabase/producao/aplicar-NNNN.sql` (um arquivo por migração, 4 dígitos) que:

1. está entre `begin;` e `commit;` (erro desfaz tudo — nada pela metade);
2. é idempotente (rodar duas vezes não muda nada nem gera NOTICE);
3. se registra em `supabase_migrations.schema_migrations` com o nome `NNNN_nome`
   (`insert … where not exists`);
4. tem o rollback em `supabase/producao/rollback/NNNN_rollback.sql` (nunca roda sozinho).

O número `NNNN` da migração nova é o maior que já existe na `main` mais um, nunca a contagem de arquivos (há números que nunca existiram; o estado está em `docs/e867-documentacao-tecnica.md`, secção 4.1).

Ao mesclar na `main`, a Action **Aplicar migrações em produção**
(`.github/workflows/aplicar-migracoes.yml` → `scripts/aplicar-migracoes.sh`) aplica, em ordem,
os `aplicar-NNNN.sql` ainda não registrados e pula os já aplicados. **O merge do Daniel é a
aprovação** — por isso o PR com migração diz no título que traz migração e o que ela faz.
Se um script falhar, a Action para e fica vermelha; nada é desfeito automaticamente.
A Action roda à mão (Actions → Aplicar migrações em produção → Run workflow), com a opção
"simular" para só listar o que aplicaria. O log é público: o script nunca imprime a URL do
banco nem dados (a saída das consultas é descartada; do erro sai só a primeira linha).

## Migrações: a base declarada (E1270)

O `create or replace` não tem memória. Quem refaz uma função tem de partir, à mão, do texto da **última** versão
(o E1265: a 0374 refez a guarda dos documentos a partir de uma cópia antiga e perdeu o envio e a anulação). A trava
`tests/migracoes/base-declarada.test.ts` (corre no `npm test`, em todos os PRs) confere, nas migrações **acima da 0376**:

- **A base.** Quem refaz uma função (ou recria um gatilho) declara de onde partiu, no cabeçalho, uma linha por função.
  O comando imprime a linha pronta, com o hash do corpo normalizado da última versão:

  ```
  node scripts/migracoes/base-declarada.mjs --base documentos_fiscais_imutavel
  -- base: public.documentos_fiscais_imutavel() ← 0376 sha256:<12 hex>
  node scripts/migracoes/base-declarada.mjs --gatilho <nome>
  -- base: trigger <nome> on public.<tabela> ← NNNN sha256:<12 hex>
  ```
  Uma função nova não declara base. Um gatilho recriado tem também o `drop trigger if exists` antes.
- **O que se tirou.** Cada linha do corpo normalizado da base que não está no novo declara-se, com o motivo. Uma
  linha reescrita conta como tirada. O comando lista-as a partir do rascunho:

  ```
  node scripts/migracoes/base-declarada.mjs --remocoes supabase/migrations/NNNN_rascunho.sql
  -- remove: public.f(uuid, text) "<linha normalizada>" — <motivo>
  ```
- **Quem chama.** A função refeita lista todos os chamadores: funções, políticas (`politica:<tabela>.<nome>`), views
  (`view:<nome>`) e a aplicação (`rpc:<caminho em src>`). A guarda recalcula a lista; uma função partilhada por
  superfícies com regras diferentes separa-se, não se reescreve para uma delas.

  ```
  node scripts/migracoes/base-declarada.mjs --chamadores contem_documento
  -- chamadores: public.contem_documento(text) ← avaliacao_valida, avaliacao_resposta_valida, …
  ```
- **A sobrecarga.** Uma função nova com o nome de outra viva declara o destino da antiga:
  `-- sobrecarga: public.f(<tipos antigos>) removida` (com o `drop function` na mesma migração) ou
  `-- sobrecarga: public.f(<tipos antigos>) mantida — <motivo>`.
- **O security definer.** Uma função **criada** com `security definer` tem, depois do create, na migração e no aplicar,
  `revoke all on function … from public, anon, authenticated` (ou `from public, anon`, se é chamada com sessão) e os
  `grant` explícitos. A exceção declara-se: `-- sem-revoke: public.f() — <motivo>`.
- **O aplicar e o rollback.** O aplicar nunca se escreve sozinho: toda a mudança de função nasce na migração, e o
  aplicar é a cópia dela para produção (um `aplicar-NNNN.sql` sem a `NNNN_*.sql`, ou o inverso, é recusado). O aplicar
  refaz cada função com o mesmo corpo da migração (e só essas). A migração que cria ou refaz uma função tem o rollback,
  que repõe cada função refeita com o corpo da base e apaga cada função nova.
- **O rpc( em `src/`.** O nome da função vai entre aspas na própria chamada (`rpc("nome")`), nunca numa constante ou
  num template: a lista de chamadores tem de se poder recalcular.

A normalização tira os comentários (só fora das aspas simples e dos `$x$` aninhados), põe o código em minúsculas,
colapsa os espaços e tira as linhas vazias. As migrações até à 0376 ficam congeladas em
`tests/migracoes/base-declarada.congeladas.json` (o retrato de hoje; não ganha entradas). A guarda prova de **onde** se
partiu; o **comportamento** prova-se na spec executada da migração (o molde da t1821).
