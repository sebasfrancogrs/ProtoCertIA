-- Ejecutar en Supabase SQL Editor: https://supabase.com/dashboard/project/jxdbayezfqoovpxmpqwm/sql/new

-- Tabla principal de certificados
create table if not exists certificates (
  id          uuid primary key default gen_random_uuid(),
  lote_pk     text,
  codigo_pk   text,
  producto    text,
  proveedor   text,
  fecha_fab   date,
  fecha_venc  date,
  datos_json  jsonb,
  pdf_url     text,
  created_at  timestamptz default now()
);

-- Índices para búsquedas rápidas
create index if not exists idx_certs_lote_pk   on certificates (lote_pk);
create index if not exists idx_certs_producto  on certificates using gin (to_tsvector('spanish', coalesce(producto, '')));
create index if not exists idx_certs_created   on certificates (created_at desc);

-- RLS: permitir acceso anónimo (simplificado para hackathon)
alter table certificates enable row level security;

create policy "allow_all" on certificates
  for all using (true) with check (true);

-- Storage bucket para PDFs
insert into storage.buckets (id, name, public)
values ('certificates', 'certificates', true)
on conflict (id) do nothing;

create policy "allow_upload" on storage.objects
  for insert to anon with check (bucket_id = 'certificates');

create policy "allow_read" on storage.objects
  for select to anon using (bucket_id = 'certificates');
