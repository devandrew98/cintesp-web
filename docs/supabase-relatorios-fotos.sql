-- Fotos dentro dos relatórios (campo "Fotos" e coluna "Fotos" de tabela).
-- Rode UMA vez no SQL Editor do Supabase (depois de supabase-relatorios.sql).
-- O pesquisador pode enviar fotos para <envio>/fotos/<arquivo> enquanto o relatório
-- dele não estiver assinado pela coordenação. Leitura e exclusão já são cobertas
-- pelas políticas existentes (a pasta raiz é o id do envio).

drop policy if exists "relatorios: envio fotos" on storage.objects;
create policy "relatorios: envio fotos" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'relatorios'
    and exists (select 1 from public.relatorio_envios e
                where e.id::text = (storage.foldername(name))[1]
                  and e.pesquisador_id = auth.uid()
                  and not e.assinado_final
                  and name like e.id::text || '/fotos/%')
  );

-- O pesquisador pode apagar as fotos do próprio envio (o app limpa as que ele
-- tirou do formulário ao reenviar), enquanto não estiver assinado pela coordenação.
drop policy if exists "relatorios: apaga fotos" on storage.objects;
create policy "relatorios: apaga fotos" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'relatorios'
    and exists (select 1 from public.relatorio_envios e
                where e.id::text = (storage.foldername(name))[1]
                  and e.pesquisador_id = auth.uid()
                  and not e.assinado_final
                  and name like e.id::text || '/fotos/%')
  );
