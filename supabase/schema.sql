-- =====================================================================
--  Estúdio Mima Vasconcelos — banco de dados na nuvem (Supabase)
--  Cole este arquivo inteiro no SQL Editor do Supabase e clique em RUN.
--  Pode rodar de novo sem problema (é idempotente).
-- =====================================================================

-- Fuso usado para "hoje" e para a antecedência mínima da agenda online
-- (troque se o salão estiver em outro fuso).
create or replace function public.mima_tz() returns text
language sql immutable as $$ select 'America/Sao_Paulo'::text $$;

-- ---------------------------------------------------------------------
-- 1. Tabelas
-- ---------------------------------------------------------------------

-- Todos os dados do app ficam numa tabela genérica:
--   kind = settings | pro | service | package | clientpkg | client | appt |
--          comanda | charge | product | stockmove | expense | payout | template
create table if not exists public.records (
  kind        text        not null,
  id          text        not null,
  data        jsonb       not null,
  updated_at  timestamptz not null default now(),
  updated_by  uuid        default auth.uid(),
  primary key (kind, id)
);
create index if not exists records_appt_date on public.records ((data->>'date')) where kind = 'appt';
create index if not exists records_client_phone on public.records ((regexp_replace(coalesce(data->>'phone', ''), '\D', '', 'g'))) where kind = 'client';

-- Quem pode entrar no app (o login é feito no Supabase Auth com e-mail e senha).
--   role 'admin'        → acesso total
--   role 'profissional' → agenda, clientes, comandas etc. Não vê despesas nem pagamentos de comissão.
--   pro_id              → id da profissional no app (ex.: 'mima', 'lorena')
create table if not exists public.staff (
  email       text primary key,
  pro_id      text,
  role        text not null default 'profissional' check (role in ('admin', 'profissional')),
  name        text,
  created_at  timestamptz not null default now()
);

-- Controle simples de abuso da página pública
create table if not exists public.public_hits (
  id    bigserial primary key,
  phone text,
  at    timestamptz not null default now()
);
create index if not exists public_hits_at on public.public_hits (at);

-- ---------------------------------------------------------------------
-- 2. Funções auxiliares
-- ---------------------------------------------------------------------
create or replace function public.mima_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.staff where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) limit 1
$$;

create or replace function public.mima_is_staff() returns boolean
language sql stable security definer set search_path = public as $$ select public.mima_role() is not null $$;

create or replace function public.mima_is_admin() returns boolean
language sql stable security definer set search_path = public as $$ select public.mima_role() = 'admin' $$;

-- 'HH:MM' → minutos do dia
create or replace function public.mima_tmin(t text) returns int
language sql immutable as $$
  select case when t ~ '^\d{1,2}:\d{2}' then split_part(t, ':', 1)::int * 60 + split_part(t, ':', 2)::int else null end
$$;

create or replace function public.mima_hhmm(m int) returns text
language sql immutable as $$ select lpad((m / 60)::text, 2, '0') || ':' || lpad((m % 60)::text, 2, '0') $$;

create or replace function public.mima_uid() returns text
language sql volatile as $$ select substr(replace(gen_random_uuid()::text, '-', ''), 1, 18) $$;

create or replace function public.records_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

drop trigger if exists records_touch on public.records;
create trigger records_touch before insert or update on public.records
  for each row execute function public.records_touch();

-- ---------------------------------------------------------------------
-- 3. Segurança (RLS)
-- ---------------------------------------------------------------------
alter table public.records     enable row level security;
alter table public.staff       enable row level security;
alter table public.public_hits enable row level security;

drop policy if exists records_select on public.records;
drop policy if exists records_insert on public.records;
drop policy if exists records_update on public.records;
drop policy if exists records_delete on public.records;

create policy records_select on public.records for select to authenticated
  using (public.mima_is_admin() or (public.mima_is_staff() and kind not in ('expense', 'payout')));
create policy records_insert on public.records for insert to authenticated
  with check (public.mima_is_admin() or (public.mima_is_staff() and kind not in ('expense', 'payout')));
create policy records_update on public.records for update to authenticated
  using (public.mima_is_admin() or (public.mima_is_staff() and kind not in ('expense', 'payout')))
  with check (public.mima_is_admin() or (public.mima_is_staff() and kind not in ('expense', 'payout')));
create policy records_delete on public.records for delete to authenticated
  using (public.mima_is_admin() or (public.mima_is_staff() and kind not in ('expense', 'payout')));

-- Cada pessoa só enxerga a própria linha em staff.
-- (Cadastre e altere a equipe pelo Table Editor ou pelo SQL Editor do Supabase.)
drop policy if exists staff_self on public.staff;
create policy staff_self on public.staff for select to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- public_hits: sem políticas → só as funções abaixo (security definer) acessam.

revoke all on public.records, public.staff, public.public_hits from anon;
grant select, insert, update, delete on public.records to authenticated;
grant select on public.staff to authenticated;

-- ---------------------------------------------------------------------
-- 4. Tempo real (sincroniza os aparelhos na hora)
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'records'
  ) then
    alter publication supabase_realtime add table public.records;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 5. Página pública de agendamento (#agendar) — sem login
-- ---------------------------------------------------------------------

-- Dados necessários para montar a página: só o que é público.
create or replace function public.public_agenda() returns json
language plpgsql stable security definer set search_path = public as $$
declare
  s     jsonb;
  today date := (now() at time zone public.mima_tz())::date;
begin
  select data into s from public.records where kind = 'settings' and id = 'main';
  s := coalesce(s, '{}'::jsonb);

  return json_build_object(
    'salon', jsonb_build_object(
      'name',      coalesce(s #>> '{salon,name}', 'Estúdio Mima Vasconcelos'),
      'whats',     coalesce(s #>> '{salon,whats}', ''),
      'address',   coalesce(s #>> '{salon,address}', ''),
      'instagram', coalesce(s #>> '{salon,instagram}', ''),
      'city',      coalesce(s #>> '{salon,city}', '')
    ),
    'online', coalesce(s -> 'online', '{}'::jsonb),
    'hours',  s -> 'hours',
    'closedDays', coalesce((
      select jsonb_agg(x ->> 'date') from jsonb_array_elements(coalesce(s -> 'closedDays', '[]'::jsonb)) x
    ), '[]'::jsonb),
    'pros', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'name', r.data ->> 'name', 'role', r.data ->> 'role', 'color', r.data ->> 'color',
        'hours', r.data -> 'hours', 'breakStart', r.data ->> 'breakStart', 'breakEnd', r.data ->> 'breakEnd',
        'services', coalesce(r.data -> 'services', '[]'::jsonb), 'off', coalesce(r.data -> 'off', '[]'::jsonb)
      ) order by coalesce((r.data ->> 'order')::numeric, 0), r.data ->> 'name')
      from public.records r
      where r.kind = 'pro'
        and coalesce((r.data ->> 'active')::boolean, true)
        and coalesce((r.data ->> 'online')::boolean, true)
    ), '[]'::jsonb),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'name', r.data ->> 'name', 'cat', r.data ->> 'cat',
        'price', coalesce((r.data ->> 'price')::numeric, 0), 'dur', coalesce((r.data ->> 'dur')::int, 30),
        'priceFrom', coalesce((r.data ->> 'priceFrom')::boolean, false), 'desc', r.data ->> 'desc'
      ) order by r.data ->> 'cat', r.data ->> 'name')
      from public.records r
      where r.kind = 'service'
        and coalesce((r.data ->> 'active')::boolean, true)
        and coalesce((r.data ->> 'online')::boolean, true)
    ), '[]'::jsonb),
    -- horários ocupados: só profissional, dia e hora (nada de nomes)
    'busy', coalesce((
      select jsonb_agg(jsonb_build_object('proId', r.data ->> 'proId', 'date', r.data ->> 'date',
                                          'start', r.data ->> 'start', 'end', r.data ->> 'end'))
      from public.records r
      where r.kind = 'appt'
        and r.data ->> 'date' >= today::text
        and coalesce(r.data ->> 'status', '') not in ('cancelado', 'faltou')
    ), '[]'::jsonb)
  );
end $$;

-- Cria o agendamento pedido pela cliente.
-- p = { proId, date 'YYYY-MM-DD', start 'HH:MM', services [ids], name, phone, note }
create or replace function public.public_book(p json) returns json
language plpgsql volatile security definer set search_path = public as $$
declare
  s        jsonb;
  o        jsonb;
  pro      jsonb;
  hrs      jsonb;
  sv       record;
  items    jsonb := '[]'::jsonb;
  dur      int := 0;
  v_phone  text := regexp_replace(coalesce(p ->> 'phone', ''), '\D', '', 'g');
  nm       text := btrim(coalesce(p ->> 'name', ''));
  note     text := left(btrim(coalesce(p ->> 'note', '')), 500);
  pro_id   text := p ->> 'proId';
  d        date;
  t0       int := public.mima_tmin(p ->> 'start');
  t1       int;
  dow      int;
  today    date := (now() at time zone public.mima_tz())::date;
  slot_ts  timestamptz;
  cid      text;
  cname    text;
  aid      text := public.mima_uid();
  nowtxt   text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  svc_ids  jsonb := coalesce((p -> 'services')::jsonb, '[]'::jsonb);
begin
  select data into s from public.records where kind = 'settings' and id = 'main';
  s := coalesce(s, '{}'::jsonb);
  o := coalesce(s -> 'online', '{}'::jsonb);
  if not coalesce((o ->> 'enabled')::boolean, true) then
    raise exception 'Agenda online pausada';
  end if;

  -- validações básicas
  if length(nm) < 3 or length(nm) > 80 then raise exception 'Nome inválido'; end if;
  if length(v_phone) not between 10 and 13 then raise exception 'WhatsApp inválido'; end if;
  if t0 is null then raise exception 'Horário inválido'; end if;
  begin
    d := (p ->> 'date')::date;
  exception when others then
    raise exception 'Data inválida';
  end;
  if d < today or d > today + least(180, coalesce((o ->> 'maxDays')::int, 60)) then
    raise exception 'Data fora do período liberado';
  end if;
  if jsonb_typeof(svc_ids) <> 'array' or jsonb_array_length(svc_ids) = 0 or jsonb_array_length(svc_ids) > 8 then
    raise exception 'Escolha os serviços';
  end if;

  -- limites contra abuso: 3 pedidos abertos por telefone, 40 pedidos por hora no total
  insert into public.public_hits (phone) values (v_phone);
  delete from public.public_hits where at < now() - interval '2 days';
  if (select count(*) from public.public_hits where at > now() - interval '1 hour') > 40 then
    raise exception 'Muitos pedidos agora (limite). Tente mais tarde';
  end if;
  if (select count(*) from public.records r
      where r.kind = 'appt' and r.data ->> 'source' = 'online'
        and regexp_replace(coalesce(r.data ->> 'phone', ''), '\D', '', 'g') = v_phone
        and r.data ->> 'date' >= today::text
        and coalesce(r.data ->> 'status', '') in ('agendado')) >= 3 then
    raise exception 'Limite de pedidos em aberto';
  end if;

  -- profissional
  select data into pro from public.records where kind = 'pro' and id = pro_id;
  if pro is null or not coalesce((pro ->> 'active')::boolean, true) or not coalesce((pro ->> 'online')::boolean, true) then
    raise exception 'Profissional indisponível';
  end if;

  -- serviços (na ordem escolhida)
  for sv in
    select r.id, r.data, e.ord
    from jsonb_array_elements_text(svc_ids) with ordinality e(sid, ord)
    join public.records r on r.kind = 'service' and r.id = e.sid
    where coalesce((r.data ->> 'active')::boolean, true) and coalesce((r.data ->> 'online')::boolean, true)
    order by e.ord
  loop
    if jsonb_array_length(coalesce(pro -> 'services', '[]'::jsonb)) > 0 and not (pro -> 'services') ? sv.id then
      raise exception 'Profissional não faz este serviço';
    end if;
    items := items || jsonb_build_array(jsonb_build_object(
      'serviceId', sv.id, 'name', sv.data ->> 'name',
      'price', coalesce((sv.data ->> 'price')::numeric, 0), 'dur', coalesce((sv.data ->> 'dur')::int, 30)));
    dur := dur + coalesce((sv.data ->> 'dur')::int, 30);
  end loop;
  if jsonb_array_length(items) <> jsonb_array_length(svc_ids) then raise exception 'Serviço indisponível'; end if;
  if dur <= 0 then dur := 30; end if;
  t1 := t0 + dur;

  -- dia e expediente
  if exists (select 1 from jsonb_array_elements(coalesce(s -> 'closedDays', '[]'::jsonb)) x where x ->> 'date' = d::text)
     or coalesce(pro -> 'off', '[]'::jsonb) ? d::text then
    raise exception 'Dia fechado';
  end if;
  dow := extract(dow from d)::int;
  if jsonb_typeof(pro -> 'hours') = 'object' and (pro -> 'hours') ? dow::text then
    hrs := pro -> 'hours' -> dow::text;
  else
    hrs := s -> 'hours' -> dow::text;
  end if;
  if hrs is null or jsonb_typeof(hrs) <> 'array' or coalesce(hrs ->> 0, '') = '' or coalesce(hrs ->> 1, '') = '' then
    raise exception 'Fora do expediente';
  end if;
  if t0 < public.mima_tmin(hrs ->> 0) or t1 > public.mima_tmin(hrs ->> 1) then
    raise exception 'Fora do expediente';
  end if;
  if coalesce(pro ->> 'breakStart', '') <> '' and coalesce(pro ->> 'breakEnd', '') <> ''
     and t0 < public.mima_tmin(pro ->> 'breakEnd') and public.mima_tmin(pro ->> 'breakStart') < t1 then
    raise exception 'Horário ocupado (intervalo)';
  end if;
  slot_ts := ((d::text || ' ' || public.mima_hhmm(t0))::timestamp) at time zone public.mima_tz();
  if slot_ts < now() + make_interval(hours => coalesce((o ->> 'minAdvance')::int, 0)) then
    raise exception 'Horário ocupado (antecedência mínima)';
  end if;

  -- trava por profissional + dia para não haver dois pedidos no mesmo horário
  perform pg_advisory_xact_lock(hashtext('mima:' || pro_id || ':' || d::text));
  if exists (
    select 1 from public.records r
    where r.kind = 'appt' and r.data ->> 'proId' = pro_id and r.data ->> 'date' = d::text
      and coalesce(r.data ->> 'status', '') not in ('cancelado', 'faltou')
      and t0 < public.mima_tmin(r.data ->> 'end') and public.mima_tmin(r.data ->> 'start') < t1
  ) then
    raise exception 'Horário ocupado';
  end if;

  -- cliente: reaproveita pelo telefone ou cria
  select r.id, r.data ->> 'name' into cid, cname from public.records r
  where r.kind = 'client' and regexp_replace(coalesce(r.data ->> 'phone', ''), '\D', '', 'g') = v_phone
  order by r.updated_at desc limit 1;
  if cid is null then
    cid := public.mima_uid();
    cname := nm;
    insert into public.records (kind, id, data) values ('client', cid, jsonb_build_object(
      'id', cid, 'name', nm, 'phone', v_phone, 'origin', 'Agendamento online',
      'createdAt', nowtxt, 'updatedAt', nowtxt));
  end if;

  insert into public.records (kind, id, data) values ('appt', aid, jsonb_build_object(
    'id', aid, 'type', 'cliente', 'proId', pro_id, 'clientId', cid, 'clientName', cname, 'phone', v_phone,
    'items', items, 'date', d::text, 'start', public.mima_hhmm(t0), 'end', public.mima_hhmm(t1),
    'status', case when coalesce((o ->> 'autoConfirm')::boolean, false) then 'confirmado' else 'agendado' end,
    'source', 'online', 'seen', false, 'notes', note, 'bookedAs', nm,
    'createdAt', nowtxt, 'updatedAt', nowtxt));

  return json_build_object('id', aid, 'date', d, 'start', public.mima_hhmm(t0), 'end', public.mima_hhmm(t1));
end $$;

revoke all on function public.public_agenda() from public;
revoke all on function public.public_book(json) from public;
grant execute on function public.public_agenda() to anon, authenticated;
grant execute on function public.public_book(json) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. Equipe — edite e rode as linhas abaixo depois de criar os usuários
--    em Authentication → Users (Add user → e-mail e senha).
-- ---------------------------------------------------------------------
-- insert into public.staff (email, pro_id, role, name) values
--   ('mima@exemplo.com',   'mima',   'admin',        'Mima Vasconcelos'),
--   ('lorena@exemplo.com', 'lorena', 'profissional', 'Lorena')
-- on conflict (email) do update set pro_id = excluded.pro_id, role = excluded.role, name = excluded.name;
