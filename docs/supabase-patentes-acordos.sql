-- ============================================================
-- CINTESP WEB — Patentes e Acordos de Cooperação (abas de Documentos)
-- Rode no SQL Editor do Supabase. É idempotente.
--
-- Acesso: LÊ quem já foi liberado na plataforma (permissão 'ver_quadro' ou
-- administrador); contas novas ("Participante") não veem. Só administradores
-- gravam. Pedido de patente em sigilo não pode vazar antes da publicação.
-- Os arquivos ficam num bucket PRIVADO (o app gera links temporários).
-- ============================================================

create table if not exists public.propriedade_registros (
  id            uuid primary key default gen_random_uuid(),
  tipo          text not null check (tipo in ('patente', 'acordo')),
  dados         jsonb not null default '{}'::jsonb,
  anexos        jsonb not null default '[]'::jsonb,
  criado_por    uuid references public.usuarios (id) on delete set null,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists idx_propriedade_tipo on public.propriedade_registros (tipo, criado_em desc);

alter table public.propriedade_registros enable row level security;

create or replace function public.pode_ver_propriedade()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.usuarios u
      join public.funcoes f on f.id = u.funcao_id
     where u.id = auth.uid()
       and f.permissoes && array['ver_quadro', 'gerenciar_tudo']
  );
$$;
grant execute on function public.pode_ver_propriedade() to authenticated;

drop policy if exists "propriedade: leitura" on public.propriedade_registros;
create policy "propriedade: leitura" on public.propriedade_registros
  for select to authenticated using (public.pode_ver_propriedade());

drop policy if exists "propriedade: admin gere" on public.propriedade_registros;
create policy "propriedade: admin gere" on public.propriedade_registros
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.propriedade_registros to authenticated;

insert into storage.buckets (id, name, public, file_size_limit)
values ('propriedade', 'propriedade', false, 26214400)   -- 25 MB
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "propriedade_arquivos_leitura" on storage.objects;
create policy "propriedade_arquivos_leitura" on storage.objects
  for select to authenticated using (bucket_id = 'propriedade' and public.pode_ver_propriedade());

drop policy if exists "propriedade_arquivos_admin" on storage.objects;
create policy "propriedade_arquivos_admin" on storage.objects
  for all to authenticated
  using (bucket_id = 'propriedade' and public.is_admin())
  with check (bucket_id = 'propriedade' and public.is_admin());
