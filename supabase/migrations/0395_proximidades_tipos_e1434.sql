-- 0395 (E1434 — mockup aprovado pelo Daniel em 11/12/2026): as categorias do "O que há perto" ganham tipos novos
-- (padaria, restaurante, café, salão, banco, terminal, parque, cinema). A restrição da 0238 só aceitava os 8 tipos de
-- então e recusava (23514) a gravação de um lugar destes no cadastro. Entra também "empresa" (âncoras oficiais do
-- E259), que já existia no código e nunca entrou na restrição. Só alarga a lista: nenhuma linha existente deixa de caber.
alter table public.property_proximities drop constraint if exists property_proximities_tipo_chk;
alter table public.property_proximities add constraint property_proximities_tipo_chk
  check (tipo is null or tipo in ('hospital', 'farmacia', 'universidade', 'escola', 'mercado', 'padaria', 'restaurante', 'cafe', 'academia', 'salao', 'coworking', 'banco', 'empresa', 'onibus', 'terminal', 'parque', 'cinema'));
comment on constraint property_proximities_tipo_chk on public.property_proximities is
  'E1434: os tipos de TIPOS_LUGAR (src/lib/proximidades/osm.ts). Tipo novo no código entra aqui na mesma migração.';
