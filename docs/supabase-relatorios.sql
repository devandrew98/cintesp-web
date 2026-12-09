-- ============================================================
-- CINTESP — Relatórios (formulários montados pelo administrador)
-- Rode no SQL Editor do Supabase. Idempotente.
--
-- Fluxo:
--   1) o administrador monta o modelo (título + campos) e escolhe quem recebe;
--      cada destinatário ganha um "envio" (pendente);
--   2) o pesquisador preenche em "Assinaturas e Relatórios" e envia as respostas;
--   3) o administrador vê quem enviou / quem falta, abre as respostas e baixa o PDF;
--   4) (opcional) assinatura com certificado gov.br no assinador.iti.br:
--      o pesquisador sobe o PDF assinado; o administrador assina por cima e sobe o final.
--
-- PDFs assinados ficam no bucket PRIVADO "relatorios", em <id-do-envio>/:
--   pesquisador.pdf → assinado pelo pesquisador;  final.pdf → com a assinatura do administrador.
-- ============================================================

create table if not exists public.relatorio_modelos (
  id          uuid primary key default gen_random_uuid(),
  titulo      text not null,
  subtitulo   text not null default '',
  -- Lista de campos: [{ id, tipo, rotulo, obrigatorio, origem, opcoes, colunas, ... }]
  campos      jsonb not null default '[]'::jsonb,
  rotulo_assinatura_1 text not null default 'Assinatura do(a) Bolsista',
  rotulo_assinatura_2 text not null default 'Assinatura do(a) Orientador(a)',
  criado_por  uuid references public.usuarios (id) on delete set null,
  criado_em   timestamptz not null default now(),
  encerrado   boolean not null default false
);

create table if not exists public.relatorio_envios (
  id                    uuid primary key default gen_random_uuid(),
  modelo_id             uuid not null references public.relatorio_modelos (id) on delete cascade,
  pesquisador_id        uuid not null references public.usuarios (id) on delete cascade,
  status                text not null default 'pendente' check (status in ('pendente', 'enviado')),
  respostas             jsonb not null default '{}'::jsonb,
  enviado_em            timestamptz,
  assinado_pesquisador  boolean not null default false,
  assinado_final        boolean not null default false,
  criado_em             timestamptz not null default now(),
  unique (modelo_id, pesquisador_id)
);

create index if not exists idx_relatorio_envios_pesquisador on public.relatorio_envios (pesquisador_id);
create index if not exists idx_relatorio_envios_modelo on public.relatorio_envios (modelo_id);

alter table public.relatorio_modelos enable row level security;
alter table public.relatorio_envios enable row level security;

-- ---------- Modelos: admin tudo; pesquisador lê só os que recebeu ----------
drop policy if exists "relatorio_modelos: leitura" on public.relatorio_modelos;
create policy "relatorio_modelos: leitura" on public.relatorio_modelos
  for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.relatorio_envios e
               where e.modelo_id = relatorio_modelos.id and e.pesquisador_id = auth.uid())
  );

drop policy if exists "relatorio_modelos: admin cria" on public.relatorio_modelos;
create policy "relatorio_modelos: admin cria" on public.relatorio_modelos
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists "relatorio_modelos: admin altera" on public.relatorio_modelos;
create policy "relatorio_modelos: admin altera" on public.relatorio_modelos
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "relatorio_modelos: admin exclui" on public.relatorio_modelos;
create policy "relatorio_modelos: admin exclui" on public.relatorio_modelos
  for delete to authenticated
  using (public.is_admin());

-- ---------- Envios ----------
drop policy if exists "relatorio_envios: leitura" on public.relatorio_envios;
create policy "relatorio_envios: leitura" on public.relatorio_envios
  for select to authenticated
  using (public.is_admin() or pesquisador_id = auth.uid());

drop policy if exists "relatorio_envios: admin cria" on public.relatorio_envios;
create policy "relatorio_envios: admin cria" on public.relatorio_envios
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists "relatorio_envios: altera" on public.relatorio_envios;
create policy "relatorio_envios: altera" on public.relatorio_envios
  for update to authenticated
  using (public.is_admin() or (pesquisador_id = auth.uid() and not assinado_final))
  with check (public.is_admin() or pesquisador_id = auth.uid());

drop policy if exists "relatorio_envios: admin exclui" on public.relatorio_envios;
create policy "relatorio_envios: admin exclui" on public.relatorio_envios
  for delete to authenticated
  using (public.is_admin());

-- O pesquisador só mexe em respostas/status/data de envio/assinado_pesquisador.
create or replace function public.relatorio_envios_valida()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then
    return new;
  end if;
  if new.modelo_id is distinct from old.modelo_id
     or new.pesquisador_id is distinct from old.pesquisador_id
     or new.assinado_final is distinct from old.assinado_final then
    raise exception 'Você não pode alterar este campo do relatório.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_relatorio_envios_valida on public.relatorio_envios;
create trigger trg_relatorio_envios_valida
  before update on public.relatorio_envios
  for each row execute function public.relatorio_envios_valida();

-- ---------- Bucket privado dos PDFs assinados ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('relatorios', 'relatorios', false, 20971520)   -- 20 MB
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "relatorios: leitura" on storage.objects;
create policy "relatorios: leitura" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'relatorios'
    and (
      public.is_admin()
      or exists (select 1 from public.relatorio_envios e
                 where e.id::text = (storage.foldername(name))[1] and e.pesquisador_id = auth.uid())
    )
  );

drop policy if exists "relatorios: envio" on storage.objects;
create policy "relatorios: envio" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'relatorios'
    and (
      public.is_admin()
      or exists (select 1 from public.relatorio_envios e
                 where e.id::text = (storage.foldername(name))[1]
                   and e.pesquisador_id = auth.uid()
                   and not e.assinado_final
                   and name = e.id::text || '/pesquisador.pdf')
    )
  );

drop policy if exists "relatorios: altera" on storage.objects;
create policy "relatorios: altera" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'relatorios'
    and (
      public.is_admin()
      or exists (select 1 from public.relatorio_envios e
                 where e.id::text = (storage.foldername(name))[1]
                   and e.pesquisador_id = auth.uid()
                   and not e.assinado_final
                   and name = e.id::text || '/pesquisador.pdf')
    )
  )
  with check (bucket_id = 'relatorios');

drop policy if exists "relatorios: admin exclui" on storage.objects;
create policy "relatorios: admin exclui" on storage.objects
  for delete to authenticated
  using (bucket_id = 'relatorios' and public.is_admin());
