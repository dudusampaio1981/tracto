-- Tracto — schema do Supabase
-- Cole tudo isso em: Supabase → SQL Editor → New query → Run

-- 1. Tabela de grupos
create table if not exists groups (
  code text primary key,
  data jsonb not null,
  updated_at timestamp with time zone default now()
);

-- 2. Habilita RLS (Row Level Security)
alter table groups enable row level security;

-- 3. Policies — qualquer um com o código pode ler/escrever
-- Pra MVP entre amigos isso é OK. Pra produção pública, precisa de auth + policies mais apertadas.

drop policy if exists "anyone can read" on groups;
drop policy if exists "anyone can insert" on groups;
drop policy if exists "anyone can update" on groups;

create policy "anyone can read"
  on groups for select using (true);

create policy "anyone can insert"
  on groups for insert with check (true);

create policy "anyone can update"
  on groups for update using (true);

-- 4. Index pra performance em consultas por código (já é primary key, mas explícito)
create index if not exists idx_groups_updated on groups(updated_at desc);
