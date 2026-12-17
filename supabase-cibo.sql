-- NEON Cibo: alimenti e diario alimentare, con account personale.
-- Esegui tutto in Supabase > SQL Editor > New query. Si puo rieseguire senza danni
-- e non contiene comandi "drop", quindi non compare l'avviso di operazioni distruttive.

-- Alimenti salvati: valori nutrizionali per 100 g.
create table if not exists public.cibo_alimenti (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null check (char_length(name) between 1 and 80),
  kcal numeric(7,2) not null check (kcal >= 0 and kcal <= 1000),
  carb numeric(6,2) not null check (carb >= 0 and carb <= 100),
  prot numeric(6,2) not null check (prot >= 0 and prot <= 100),
  fat  numeric(6,2) not null check (fat  >= 0 and fat  <= 100),
  created_at timestamptz not null default now(),
  primary key (user_id, id),
  -- in 100 g di alimento i macronutrienti non possono superare 100 g in totale
  check (carb + prot + fat <= 100.5)
);

-- Diario: ogni riga e un alimento mangiato in un giorno.
-- I valori per 100 g sono copiati dall'alimento al momento dell'inserimento,
-- cosi i giorni passati non cambiano se in seguito modifichi o elimini l'alimento.
-- I totali non sono salvati: si calcolano sempre da grammi x valori per 100 g.
create table if not exists public.cibo_registro (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  day date not null,
  meal text not null default 'spuntino' check (meal in ('colazione', 'pranzo', 'spuntino', 'cena')),
  food_id text,
  name text not null check (char_length(name) between 1 and 80),
  grams numeric(7,2) not null check (grams > 0 and grams <= 10000),
  kcal_100 numeric(7,2) not null check (kcal_100 >= 0 and kcal_100 <= 1000),
  carb_100 numeric(6,2) not null check (carb_100 >= 0 and carb_100 <= 100),
  prot_100 numeric(6,2) not null check (prot_100 >= 0 and prot_100 <= 100),
  fat_100  numeric(6,2) not null check (fat_100  >= 0 and fat_100  <= 100),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists cibo_registro_day_idx on public.cibo_registro (user_id, day);
create index if not exists cibo_registro_food_idx on public.cibo_registro (user_id, food_id);

alter table public.cibo_alimenti enable row level security;
alter table public.cibo_registro enable row level security;

-- Ogni account legge e modifica esclusivamente le proprie righe.
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'cibo_alimenti' and policyname = 'Users manage own foods') then
    create policy "Users manage own foods" on public.cibo_alimenti
      for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'cibo_registro' and policyname = 'Users manage own diary') then
    create policy "Users manage own diary" on public.cibo_registro
      for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;

-- Aggiornamenti in tempo reale tra i dispositivi.
do $$ begin
  alter publication supabase_realtime add table public.cibo_alimenti;
exception when duplicate_object then null;
when undefined_object then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.cibo_registro;
exception when duplicate_object then null;
when undefined_object then null;
end $$;
