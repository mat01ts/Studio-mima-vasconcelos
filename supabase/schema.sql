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
alter table public.public_hits add column if not exists ip text;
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
language sql stable security definer set search_path = public as $$ select coalesce(public.mima_role() = 'admin', false) $$;

create or replace function public.mima_pro_id() returns text
language sql stable security definer set search_path = public as $$
  select pro_id from public.staff where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) limit 1
$$;

-- O que a profissional (não administradora) pode gravar: o dia a dia do salão.
-- Configurações, catálogo, pacotes, mensagens e cadastro da equipe são só da administradora;
-- a profissional só pode editar o próprio cadastro (kind 'pro' com o id dela).
create or replace function public.mima_can_write(k text, rid text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.mima_is_admin()
      or (public.mima_is_staff() and (
            k in ('client', 'appt', 'comanda', 'charge', 'clientpkg', 'product', 'stockmove', 'request')
         or (k = 'pro' and rid = public.mima_pro_id())))
$$;

-- IP de quem chamou (repassado pelo Supabase nos cabeçalhos da requisição)
create or replace function public.mima_client_ip() returns text
language sql stable as $$
  select nullif(btrim(split_part(coalesce(
    nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip',
    nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ''), ',', 1)), '')
$$;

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
  with check (public.mima_can_write(kind, id));
create policy records_update on public.records for update to authenticated
  using (public.mima_can_write(kind, id))
  with check (public.mima_can_write(kind, id));
create policy records_delete on public.records for delete to authenticated
  using (public.mima_is_admin() or (kind <> 'pro' and public.mima_can_write(kind, id)));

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
-- 5. Área da cliente (#agendar): catálogo e pré-agendamento — sem login
-- ---------------------------------------------------------------------
create index if not exists records_request_token on public.records ((data->>'token')) where kind = 'request';
drop function if exists public.public_book(json);  -- versão antiga (reserva direta)

-- Dados do catálogo: só o que é público.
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
    'online',   coalesce(s -> 'online', '{}'::jsonb),
    'hours',    s -> 'hours',
    'cats',     coalesce(s -> 'serviceCats', '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(x ->> 'name') from jsonb_array_elements(coalesce(s -> 'payments', '[]'::jsonb)) x where coalesce(x ->> 'name', '') <> ''
    ), '[]'::jsonb),
    'closedDays', coalesce((
      select jsonb_agg(x ->> 'date') from jsonb_array_elements(coalesce(s -> 'closedDays', '[]'::jsonb)) x
    ), '[]'::jsonb),
    'pros', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'name', r.data ->> 'name', 'role', r.data ->> 'role', 'color', r.data ->> 'color',
        'hours', r.data -> 'hours', 'breaks', coalesce(r.data -> 'breaks',
          case when r.data ->> 'breakStart' > '' and r.data ->> 'breakEnd' > ''
            then jsonb_build_array(jsonb_build_object('start', r.data ->> 'breakStart', 'end', r.data ->> 'breakEnd'))
            else '[]'::jsonb end),
        'services', coalesce(r.data -> 'services', '[]'::jsonb), 'off', coalesce(r.data -> 'off', '[]'::jsonb)
      ) order by coalesce((r.data ->> 'sort')::numeric, 0), r.data ->> 'name')
      from public.records r
      where r.kind = 'pro'
        and coalesce((r.data ->> 'active')::boolean, true)
        and coalesce((r.data ->> 'online')::boolean, true)
    ), '[]'::jsonb),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'name', r.data ->> 'name', 'cat', r.data ->> 'cat',
        'price', coalesce((r.data ->> 'price')::numeric, 0), 'dur', coalesce((r.data ->> 'dur')::int, 30),
        'priceFrom', coalesce((r.data ->> 'priceFrom')::boolean, false), 'finish', coalesce((r.data ->> 'finish')::boolean, false),
        'desc', r.data ->> 'desc', 'note', r.data ->> 'note', 'sort', coalesce((r.data ->> 'sort')::numeric, 0),
        'variants', coalesce(r.data -> 'variants', '[]'::jsonb),
        'photo', coalesce(r.data ->> 'photo', ''), 'gallery', coalesce(r.data -> 'gallery', '[]'::jsonb)
      ) order by r.data ->> 'cat', coalesce((r.data ->> 'sort')::numeric, 0), r.data ->> 'name')
      from public.records r
      where r.kind = 'service'
        and coalesce((r.data ->> 'active')::boolean, true)
        and coalesce((r.data ->> 'online')::boolean, true)
    ), '[]'::jsonb),
    -- horários ocupados (para sugerir horários livres): só profissional, dia e hora — nada de nomes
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

-- Pré-agendamento enviado pela cliente. Não reserva horário: vira um pedido
-- (kind 'request') que a Mima responde pelo WhatsApp e marca na agenda.
-- p = { name, phone, items [{serviceId, variant}], proId?, date?, time?, period?, payment, notes? }
create or replace function public.public_request(p json) returns json
language plpgsql volatile security definer set search_path = public as $$
declare
  s        jsonb;
  o        jsonb;
  it       jsonb;
  sv       jsonb;
  vr       jsonb;
  items    jsonb := '[]'::jsonb;
  v_phone  text := regexp_replace(coalesce(p ->> 'phone', ''), '\D', '', 'g');
  v_ip     text := public.mima_client_ip();
  nm       text := btrim(coalesce(p ->> 'name', ''));
  note     text := left(btrim(coalesce(p ->> 'notes', '')), 500);
  pay      text := left(btrim(coalesce(p ->> 'payment', '')), 40);
  pro_id   text := nullif(p ->> 'proId', '');
  v_date   text := coalesce(p ->> 'date', '');
  v_time   text := coalesce(p ->> 'time', '');
  v_period text := coalesce(p ->> 'period', '');
  d        date;
  today    date := (now() at time zone public.mima_tz())::date;
  rid      text := public.mima_uid();
  tok      text := replace(gen_random_uuid()::text, '-', '') || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  nowtxt   text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  arr      jsonb := coalesce((p -> 'items')::jsonb, '[]'::jsonb);
begin
  select data into s from public.records where kind = 'settings' and id = 'main';
  s := coalesce(s, '{}'::jsonb);
  o := coalesce(s -> 'online', '{}'::jsonb);
  if not coalesce((o ->> 'enabled')::boolean, true) then raise exception 'Catálogo pausado'; end if;

  -- validações
  if length(nm) < 3 or length(nm) > 80 then raise exception 'Nome inválido'; end if;
  if length(v_phone) not between 10 and 13 then raise exception 'WhatsApp inválido'; end if;
  if pay = '' then raise exception 'Escolha a forma de pagamento'; end if;
  if jsonb_typeof(arr) <> 'array' or jsonb_array_length(arr) = 0 or jsonb_array_length(arr) > 8 then raise exception 'Escolha os serviços'; end if;
  if v_period not in ('', 'manha', 'tarde', 'noite', 'qualquer') then raise exception 'Período inválido'; end if;
  if v_time <> '' and v_time !~ '^\d{2}:\d{2}$' then raise exception 'Horário inválido'; end if;
  if v_date <> '' then
    begin d := v_date::date; exception when others then raise exception 'Data inválida'; end;
    if d < today or d > today + least(180, coalesce((o ->> 'maxDays')::int, 60)) then raise exception 'Data fora do período liberado'; end if;
    v_date := d::text;
  else
    v_time := ''; v_period := '';
  end if;
  if pro_id is not null and not exists (
    select 1 from public.records r where r.kind = 'pro' and r.id = pro_id
      and coalesce((r.data ->> 'active')::boolean, true) and coalesce((r.data ->> 'online')::boolean, true)
  ) then pro_id := null; end if;

  -- limites contra abuso: 5 pedidos por hora do mesmo aparelho/rede (IP),
  -- 3 pedidos em aberto por telefone e 40 por hora no total
  insert into public.public_hits (phone, ip) values (v_phone, v_ip);
  delete from public.public_hits where at < now() - interval '2 days';
  if v_ip is not null and (select count(*) from public.public_hits where ip = v_ip and at > now() - interval '1 hour') > 5 then
    raise exception 'Muitos pedidos seguidos (limite). Tente mais tarde';
  end if;
  if (select count(*) from public.public_hits where at > now() - interval '1 hour') > 40 then
    raise exception 'Muitos pedidos agora (limite). Tente mais tarde';
  end if;
  if (select count(*) from public.records r
      where r.kind = 'request' and r.data ->> 'phone' = v_phone
        and coalesce(r.data ->> 'status', '') in ('novo', 'conversando')) >= 3 then
    raise exception 'Limite de pedidos em aberto';
  end if;

  -- serviços e valores conferidos aqui (não confia no preço enviado pelo navegador)
  for it in select value from jsonb_array_elements(arr) loop
    select r.data into sv from public.records r
    where r.kind = 'service' and r.id = (it ->> 'serviceId')
      and coalesce((r.data ->> 'active')::boolean, true) and coalesce((r.data ->> 'online')::boolean, true);
    if sv is null then raise exception 'Serviço indisponível'; end if;
    vr := null;
    if jsonb_array_length(coalesce(sv -> 'variants', '[]'::jsonb)) > 0 then
      select x into vr from jsonb_array_elements(sv -> 'variants') x where x ->> 'name' = (it ->> 'variant') limit 1;
      if vr is null then raise exception 'Escolha o comprimento'; end if;
    end if;
    items := items || jsonb_build_array(jsonb_build_object(
      'serviceId', it ->> 'serviceId',
      'variant', coalesce(vr ->> 'name', ''),
      'name', (sv ->> 'name') || case when vr is null then '' else ' (' || (vr ->> 'name') || ')' end,
      'price', coalesce((vr ->> 'price')::numeric, (sv ->> 'price')::numeric, 0),
      'dur', coalesce(nullif(vr ->> 'dur', '')::int, (sv ->> 'dur')::int, 30)));
  end loop;

  insert into public.records (kind, id, data) values ('request', rid, jsonb_build_object(
    'id', rid, 'token', tok, 'status', 'novo', 'name', nm, 'phone', v_phone, 'items', items,
    'proId', pro_id, 'date', v_date, 'time', v_time, 'period', v_period, 'payment', pay, 'notes', note,
    'source', 'online', 'createdAt', nowtxt, 'updatedAt', nowtxt));

  return json_build_object('id', rid, 'token', tok);
end $$;

-- "Minha área": status dos pedidos feitos neste aparelho (cada pedido tem um token secreto)
create or replace function public.public_my(tokens text[]) returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object(
    'token', r.data ->> 'token',
    'status', r.data ->> 'status',
    'appt', case when a.data is not null and coalesce(a.data ->> 'status', '') not in ('cancelado', 'faltou') then
      json_build_object('date', a.data ->> 'date', 'start', a.data ->> 'start', 'end', a.data ->> 'end',
                        'proName', split_part(coalesce(pr.data ->> 'name', ''), ' ', 1)) end
  )), '[]'::json)
  from public.records r
  left join public.records a  on a.kind = 'appt' and a.id = r.data ->> 'apptId'
  left join public.records pr on pr.kind = 'pro'  and pr.id = a.data ->> 'proId'
  where r.kind = 'request'
    and coalesce(array_length(tokens, 1), 0) between 1 and 30
    and r.data ->> 'token' = any (tokens)
    and length(r.data ->> 'token') >= 20
$$;

-- A cliente cancela o próprio pedido (só enquanto não foi agendado)
create or replace function public.public_cancel(token text) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare n int;
begin
  if length(coalesce(token, '')) < 20 then return false; end if;
  update public.records
     set data = data || jsonb_build_object('status', 'cancelado', 'canceledByClient', true,
                                           'updatedAt', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
   where kind = 'request' and data ->> 'token' = token and data ->> 'status' in ('novo', 'conversando');
  get diagnostics n = row_count;
  return n > 0;
end $$;

revoke all on function public.public_agenda() from public;
revoke all on function public.public_request(json) from public;
revoke all on function public.public_my(text[]) from public;
revoke all on function public.public_cancel(text) from public;
grant execute on function public.public_agenda() to anon, authenticated;
grant execute on function public.public_request(json) to anon, authenticated;
grant execute on function public.public_my(text[]) to anon, authenticated;
grant execute on function public.public_cancel(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. Primeiro acesso e equipe — tudo pelo próprio app
--    1) A Mima abre o app e toca em "Criar conta": a PRIMEIRA conta criada
--       vira administradora (só funciona enquanto não existe nenhuma).
--    2) Em Profissionais, ela informa o e-mail de cada profissional; a pessoa
--       cria a própria conta com esse e-mail e já entra com acesso.
-- ---------------------------------------------------------------------
create or replace function public.mima_setup_status() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('ready', true, 'hasAdmin', exists (select 1 from public.staff where role = 'admin'))
$$;

create or replace function public.mima_claim_admin(p_name text) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare em text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if em = '' then return false; end if;
  lock table public.staff in exclusive mode;
  if exists (select 1 from public.staff where role = 'admin') then return false; end if;
  insert into public.staff (email, pro_id, role, name) values (em, 'mima', 'admin', left(btrim(coalesce(p_name, '')), 80))
  on conflict (email) do update set role = 'admin', pro_id = coalesce(public.staff.pro_id, 'mima');
  return true;
end $$;

create or replace function public.mima_staff_list() returns json
language sql stable security definer set search_path = public as $$
  select case when public.mima_is_admin() then coalesce((
    select json_agg(json_build_object('email', email, 'proId', pro_id, 'role', role, 'name', name) order by role, email)
    from public.staff), '[]'::json) end
$$;

-- Dá (ou atualiza) o acesso de uma pessoa da equipe. Só administradora.
create or replace function public.mima_staff_set(p_email text, p_pro_id text, p_role text, p_name text) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare em text := lower(btrim(coalesce(p_email, '')));
begin
  if not public.mima_is_admin() then raise exception 'Só a administradora pode alterar a equipe'; end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'E-mail inválido'; end if;
  if p_role not in ('admin', 'profissional') then raise exception 'Papel inválido'; end if;
  if em = lower(coalesce(auth.jwt() ->> 'email', '')) and p_role <> 'admin' then raise exception 'Você não pode tirar o seu próprio acesso de administradora'; end if;
  -- um e-mail por profissional
  delete from public.staff where pro_id = p_pro_id and email <> em and role <> 'admin';
  insert into public.staff (email, pro_id, role, name) values (em, nullif(p_pro_id, ''), p_role, left(btrim(coalesce(p_name, '')), 80))
  on conflict (email) do update set pro_id = excluded.pro_id, role = excluded.role, name = excluded.name;
  return true;
end $$;

create or replace function public.mima_staff_remove(p_email text) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare em text := lower(btrim(coalesce(p_email, '')));
begin
  if not public.mima_is_admin() then raise exception 'Só a administradora pode alterar a equipe'; end if;
  if em = lower(coalesce(auth.jwt() ->> 'email', '')) then raise exception 'Você não pode remover o seu próprio acesso'; end if;
  delete from public.staff where email = em;
  return found;
end $$;

revoke all on function public.mima_setup_status() from public;
revoke all on function public.mima_claim_admin(text) from public;
revoke all on function public.mima_staff_list() from public;
revoke all on function public.mima_staff_set(text, text, text, text) from public;
revoke all on function public.mima_staff_remove(text) from public;
grant execute on function public.mima_setup_status() to anon, authenticated;
grant execute on function public.mima_claim_admin(text) to authenticated;
grant execute on function public.mima_staff_list() to authenticated;
grant execute on function public.mima_staff_set(text, text, text, text) to authenticated;
grant execute on function public.mima_staff_remove(text) to authenticated;
