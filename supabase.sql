-- Mis Mascotas. Se ejecuta una sola vez en Supabase → SQL Editor, en el proyecto mi-salud.
-- Solo crea cosas nuevas: no toca la tabla "records" ni los archivos de Mi Salud.
begin;

create table public.pet_records (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  store text not null,
  id text not null,
  data jsonb,
  deleted boolean not null default false,
  changed_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  primary key (user_id, store, id)
);
create index pet_records_synced_idx on public.pet_records (user_id, synced_at);

-- Anota cuándo llegó cada cambio e ignora los que son más viejos que lo ya guardado.
create function public.pet_records_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.changed_at < old.changed_at then return null; end if;
  new.synced_at = now();
  return new;
end $$;
create trigger pet_records_before_write before insert or update on public.pet_records
  for each row execute function public.pet_records_before_write();

-- Cada quien ve y cambia solo sus filas; sin sesión no hay acceso.
alter table public.pet_records enable row level security;
revoke all on public.pet_records from anon;
grant select, insert, update, delete on public.pet_records to authenticated;
create policy "pet_records: solo mis filas" on public.pet_records for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

commit;
