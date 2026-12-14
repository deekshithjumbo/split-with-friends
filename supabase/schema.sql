-- Split with friends: the online database.
-- The browser cannot touch the tables. It can only call the functions at the bottom,
-- which check the trip code (and the phone key where needed). No secrets in this file.

-- ---------- Tables ----------
create table public.trips (
  code        text primary key,
  name        text not null check (char_length(name) between 1 and 50),
  created_at  timestamptz not null default now(),
  creator     uuid not null,
  creator_key text not null,          -- scrambled copy of the creator's phone key
  deleted_at  timestamptz
);

create table public.friends (
  id    uuid primary key default gen_random_uuid(),
  trip  text not null references public.trips on delete cascade,
  name  text not null check (char_length(name) between 1 and 30),
  upi   text check (upi ~ '^[A-Za-z0-9_.-]{2,}@[A-Za-z][A-Za-z0-9.-]+$' and char_length(upi) <= 80),
  unique (trip, id)
);
create unique index friends_one_name_per_trip on public.friends (trip, lower(name));

alter table public.trips add constraint trips_creator_fk
  foreign key (code, creator) references public.friends (trip, id) deferrable initially deferred;

create table public.expenses (
  id        uuid primary key default gen_random_uuid(),
  trip      text not null references public.trips on delete cascade,
  what      text not null check (char_length(what) between 1 and 60),
  amount    integer not null check (amount between 1 and 99999999),
  paid_by   uuid not null,
  category  text not null check (category in ('Food', 'Travel', 'Stay', 'Other')),
  mode      text not null check (mode in ('equal', 'unequal')),
  added_at  timestamptz not null default now(),
  adder_key text not null,
  unique (trip, id),
  foreign key (trip, paid_by) references public.friends (trip, id) deferrable initially deferred
);

create table public.shares (
  trip    text not null,
  expense uuid not null,
  friend  uuid not null,
  amount  integer not null check (amount >= 0),
  ticked  boolean not null,
  primary key (expense, friend),
  foreign key (trip, expense) references public.expenses (trip, id) on delete cascade,
  foreign key (trip, friend) references public.friends (trip, id) deferrable initially deferred
);

create table public.payments (
  id          uuid primary key default gen_random_uuid(),
  trip        text not null references public.trips on delete cascade,
  from_friend uuid not null,
  to_friend   uuid not null check (to_friend <> from_friend),
  amount      integer not null check (amount > 0),
  paid_at     timestamptz not null default now(),
  foreign key (trip, from_friend) references public.friends (trip, id) deferrable initially deferred,
  foreign key (trip, to_friend) references public.friends (trip, id) deferrable initially deferred
);

create index expenses_trip on public.expenses (trip);
create index shares_trip on public.shares (trip);
create index payments_trip on public.payments (trip);

-- Lock every table: no direct reading or writing from the browser.
alter table public.trips enable row level security;
alter table public.friends enable row level security;
alter table public.expenses enable row level security;
alter table public.shares enable row level security;
alter table public.payments enable row level security;
revoke all on public.trips, public.friends, public.expenses, public.shares, public.payments from anon, authenticated;

-- ---------- Helpers (not callable from the browser) ----------
create schema private;

create function private.scramble(p_key text) returns text language plpgsql immutable set search_path = '' as $$
begin
  if p_key is null or char_length(p_key) < 32 then raise exception 'Missing phone key'; end if;
  return encode(sha256(convert_to(p_key, 'UTF8')), 'hex');
end $$;

-- A trip that can still be changed. Locks it so two people cannot write at once.
create function private.open_trip(p_code text) returns public.trips language plpgsql set search_path = '' as $$
declare t public.trips;
begin
  select * into t from public.trips where code = p_code for update;
  if not found then raise exception 'Trip not found'; end if;
  if t.deleted_at is not null then raise exception 'This trip was deleted'; end if;
  return t;
end $$;

-- ---------- What the browser may call ----------
create function public.get_trip(p_code text, p_phone_key text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.trips; mine text; creator boolean;
begin
  select * into t from public.trips where code = p_code
    and (deleted_at is null or deleted_at > now() - interval '30 days');
  if not found then return null; end if;
  if p_phone_key is not null then mine := private.scramble(p_phone_key); end if;
  creator := coalesce(mine = t.creator_key, false);
  return jsonb_build_object(
    'id', t.code, 'name', t.name, 'created', t.created_at, 'creatorId', t.creator,
    'deletedOn', t.deleted_at, 'isCreator', creator,
    'friends', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'upi', f.upi) order by f.name), '[]')
                from public.friends f where f.trip = t.code),
    'expenses', (select coalesce(jsonb_agg(jsonb_build_object(
                   'id', e.id, 'what', e.what, 'amount', e.amount, 'paidBy', e.paid_by,
                   'category', e.category, 'mode', e.mode, 'added', e.added_at,
                   'canEdit', t.deleted_at is null and (creator or coalesce(e.adder_key = mine, false)),
                   'sharers', (select coalesce(jsonb_agg(s.friend) filter (where s.ticked), '[]') from public.shares s where s.expense = e.id),
                   'shares', (select coalesce(jsonb_object_agg(s.friend, s.amount) filter (where s.amount > 0), '{}') from public.shares s where s.expense = e.id)
                 ) order by e.added_at), '[]') from public.expenses e where e.trip = t.code),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'from', p.from_friend, 'to', p.to_friend, 'amount', p.amount) order by p.paid_at), '[]')
                 from public.payments p where p.trip = t.code));
end $$;

-- The first name in the list is the creator ("Who are you?").
create function public.create_trip(p_name text, p_friends text[], p_phone_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_code text; v_creator uuid := gen_random_uuid(); v_key text;
begin
  v_key := private.scramble(p_phone_key);
  if coalesce(array_length(p_friends, 1), 0) not between 2 and 50 then raise exception 'A trip needs 2 to 50 friends'; end if;
  v_code := encode(extensions.gen_random_bytes(16), 'hex');
  insert into public.trips (code, name, creator, creator_key) values (v_code, btrim(p_name), v_creator, v_key);
  insert into public.friends (id, trip, name)
    select case when n = 1 then v_creator else gen_random_uuid() end, v_code, btrim(f)
    from unnest(p_friends) with ordinality as x(f, n);
  return public.get_trip(v_code, p_phone_key);
end $$;

create function public.add_friend(p_code text, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.open_trip(p_code);
  if (select count(*) from public.friends where trip = p_code) >= 50 then raise exception 'A trip can have 50 friends at most'; end if;
  insert into public.friends (trip, name) values (p_code, btrim(p_name)) returning id into v_id;
  return v_id;
end $$;

create function public.rename_friend(p_code text, p_friend uuid, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.open_trip(p_code);
  update public.friends set name = btrim(p_name) where trip = p_code and id = p_friend;
  if not found then raise exception 'Friend not found'; end if;
end $$;

create function public.set_upi(p_code text, p_friend uuid, p_upi text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.open_trip(p_code);
  update public.friends set upi = nullif(btrim(p_upi), '') where trip = p_code and id = p_friend;
  if not found then raise exception 'Friend not found'; end if;
end $$;

-- p_expense is empty for a new bill. p_shares: [{"friend": id, "amount": 34, "ticked": true}, ...]
create function public.save_expense(p_code text, p_phone_key text, p_expense uuid, p_what text, p_amount numeric,
  p_paid_by uuid, p_category text, p_mode text, p_shares jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare t public.trips; v_key text; v_id uuid := p_expense; v_sum numeric;
begin
  t := private.open_trip(p_code);
  v_key := private.scramble(p_phone_key);
  if p_amount is null or p_amount <> trunc(p_amount) then raise exception 'Whole rupees only'; end if;
  select sum((s->>'amount')::numeric) into v_sum from jsonb_array_elements(p_shares) s;
  if v_sum is distinct from p_amount then raise exception 'The shares must add up to the amount'; end if;
  if exists (select 1 from jsonb_array_elements(p_shares) s
             where (s->>'amount')::numeric <> trunc((s->>'amount')::numeric)) then raise exception 'Whole rupees only'; end if;

  if v_id is null then
    if (select count(*) from public.expenses where trip = p_code) >= 1000 then raise exception 'Too many expenses'; end if;
    insert into public.expenses (trip, what, amount, paid_by, category, mode, adder_key)
      values (p_code, btrim(p_what), p_amount, p_paid_by, p_category, p_mode, v_key) returning id into v_id;
  else
    update public.expenses set what = btrim(p_what), amount = p_amount, paid_by = p_paid_by, category = p_category, mode = p_mode
      where trip = p_code and id = v_id and (adder_key = v_key or t.creator_key = v_key);
    if not found then raise exception 'Only the person who added this bill, or the trip creator, can change it'; end if;
    delete from public.shares where expense = v_id;
  end if;

  insert into public.shares (trip, expense, friend, amount, ticked)
    select p_code, v_id, (s->>'friend')::uuid, (s->>'amount')::integer, (s->>'ticked')::boolean
    from jsonb_array_elements(p_shares) s;
  return v_id;
end $$;

create function public.delete_expense(p_code text, p_phone_key text, p_expense uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.trips; v_key text;
begin
  t := private.open_trip(p_code);
  v_key := private.scramble(p_phone_key);
  delete from public.expenses where trip = p_code and id = p_expense and (adder_key = v_key or t.creator_key = v_key);
  if not found then raise exception 'Only the person who added this bill, or the trip creator, can delete it'; end if;
end $$;

create function public.add_payment(p_code text, p_from uuid, p_to uuid, p_amount integer) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.open_trip(p_code);
  insert into public.payments (trip, from_friend, to_friend, amount) values (p_code, p_from, p_to, p_amount) returning id into v_id;
  return v_id;
end $$;

create function public.delete_payment(p_code text, p_payment uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.open_trip(p_code);
  delete from public.payments where trip = p_code and id = p_payment;
end $$;

create function public.delete_trip(p_code text, p_phone_key text) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.trips;
begin
  t := private.open_trip(p_code);
  if t.creator_key <> private.scramble(p_phone_key) then raise exception 'Only the trip creator can delete it'; end if;
  update public.trips set deleted_at = now() where code = p_code;
end $$;

create function public.restore_trip(p_code text, p_phone_key text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.trips set deleted_at = null
    where code = p_code and creator_key = private.scramble(p_phone_key)
    and deleted_at > now() - interval '30 days';
  if not found then raise exception 'Only the trip creator can restore it, within 30 days'; end if;
end $$;

-- Remove trips for good 30 days after deletion (runs every night).
create extension if not exists pg_cron;
select cron.schedule('purge-deleted-trips', '30 20 * * *',
  $$ delete from public.trips where deleted_at < now() - interval '30 days' $$);
