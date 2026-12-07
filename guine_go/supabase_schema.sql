-- Guiné-Go v1.0 — Esquema PostgreSQL para Supabase (Paragens, Veículos, Viagens, Validações, Lixo e Histórico)
-- Perfis estritos: ADMIN_MASTER e GESTOR_PARAGEM (sem área de passageiros ou pagamentos).

create table if not exists public.cities (
  name text primary key,
  lat double precision not null,
  lng double precision not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.cities (name, lat, lng, is_active) values
  ('Bissau', 11.8636, -15.5843, true),
  ('Gabú', 12.2800, -14.2222, true),
  ('Bafatá', 12.1658, -14.6617, true)
on conflict (name) do nothing;

create table if not exists public.platform_settings (
  id int primary key default 1,
  brand_name text not null default 'Guiné-Go',
  contact_phone text not null default '+245 955 000 000',
  contact_email text not null default 'admin@guine-go.gw',
  notify_new_paragem boolean not null default true,
  notify_validation boolean not null default true,
  notify_voyages boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('ADMIN_MASTER', 'GESTOR_PARAGEM')),
  full_name text not null,
  phone text,
  email text,
  status text not null default 'ACTIVE',
  created_at timestamptz not null default now()
);

create table if not exists public.paragens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  nome text not null,
  cidade_origem text not null references public.cities(name),
  cidade_destino text not null references public.cities(name),
  responsavel_nome text not null,
  telefone text not null,
  foto_url text,
  horario_abertura text not null default '06:00',
  horario_fecho text not null default '20:00',
  observacoes text,
  status text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED', 'BLOCKED')),
  status_motivo text,
  trashed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.vehicules (
  id uuid primary key default gen_random_uuid(),
  paragem_id uuid not null references public.paragens(id) on delete cascade,
  matricula text not null,
  marca text not null,
  modelo text not null,
  tipo text not null,
  capacidade int not null check (capacidade > 0),
  foto_url text,
  estado text not null default 'Ativo',
  created_at timestamptz not null default now()
);

create table if not exists public.voyages (
  id uuid primary key default gen_random_uuid(),
  paragem_id uuid not null references public.paragens(id) on delete cascade,
  vehicle_id uuid not null references public.vehicules(id) on delete cascade,
  cidade_destino text not null,
  data_partida date not null,
  hora_partida text not null,
  capacidade_total int not null,
  lugares_disponiveis int not null,
  observacoes text,
  estado text not null default 'Programada',
  created_at timestamptz not null default now()
);

create table if not exists public.validations (
  id uuid primary key default gen_random_uuid(),
  paragem_id uuid not null references public.paragens(id) on delete cascade,
  numero_contactado text not null,
  resultado text not null,
  confirmado_por text not null,
  observacoes text,
  created_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references public.profiles(id) on delete set null,
  acao text not null,
  entidade text not null,
  entidade_id text,
  descricao text not null,
  created_at timestamptz not null default now()
);

-- Ativar RLS
alter table public.profiles enable row level security;
alter table public.paragens enable row level security;
alter table public.vehicules enable row level security;
alter table public.voyages enable row level security;
alter table public.validations enable row level security;
alter table public.activity_logs enable row level security;
alter table public.cities enable row level security;
alter table public.platform_settings enable row level security;

-- Helper: verificar se o utilizador autenticado é Administrador Master
create or replace function public.is_admin_master()
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'ADMIN_MASTER'
  );
$$;

-- Políticas de acesso
create policy "Cidades legíveis publicamente" on public.cities for select using (true);
create policy "Apenas Master gere cidades" on public.cities for all using (public.is_admin_master());

create policy "Apenas Master acede definições" on public.platform_settings for all using (public.is_admin_master());

create policy "Perfil próprio ou Master" on public.profiles
  for select using (id = auth.uid() or public.is_admin_master());
create policy "Atualizar perfil próprio ou Master" on public.profiles
  for update using (id = auth.uid() or public.is_admin_master());

create policy "Paragem própria ou Master" on public.paragens
  for select using (user_id = auth.uid() or public.is_admin_master());
create policy "Gestor regista própria paragem" on public.paragens
  for insert with check (user_id = auth.uid() or public.is_admin_master());
create policy "Master gere paragens e lixo" on public.paragens
  for all using (public.is_admin_master());

create policy "Veículos da própria paragem ou Master" on public.vehicules
  for all using (
    public.is_admin_master() or exists (
      select 1 from public.paragens p where p.id = paragem_id and p.user_id = auth.uid() and p.status = 'APPROVED'
    )
  );

create policy "Viagens da própria paragem ou Master" on public.voyages
  for all using (
    public.is_admin_master() or exists (
      select 1 from public.paragens p where p.id = paragem_id and p.user_id = auth.uid() and p.status = 'APPROVED'
    )
  );

create policy "Apenas Master gere validações" on public.validations
  for all using (public.is_admin_master());

create policy "Apenas Master gere e apaga histórico" on public.activity_logs
  for all using (public.is_admin_master());
