-- Durable, per-user idempotency for wallet marketplace checkout.
-- The key is reserved before the order insert so concurrent retries cannot create duplicate orders.
create table if not exists public.marketplace_checkout_idempotency (
  user_id uuid not null references public.users(id) on delete cascade,
  idempotency_key text not null check (char_length(idempotency_key) between 16 and 128),
  status text not null default 'pending' check (status in ('pending','completed')),
  order_id uuid references public.orders(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, idempotency_key)
);

create index if not exists marketplace_checkout_idempotency_order_id_idx
  on public.marketplace_checkout_idempotency(order_id) where order_id is not null;

alter table public.marketplace_checkout_idempotency enable row level security;
grant select, insert, update on public.marketplace_checkout_idempotency to authenticated;

drop policy if exists marketplace_checkout_idempotency_select_own on public.marketplace_checkout_idempotency;
create policy marketplace_checkout_idempotency_select_own
  on public.marketplace_checkout_idempotency for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists marketplace_checkout_idempotency_insert_own on public.marketplace_checkout_idempotency;
create policy marketplace_checkout_idempotency_insert_own
  on public.marketplace_checkout_idempotency for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists marketplace_checkout_idempotency_update_own on public.marketplace_checkout_idempotency;
create policy marketplace_checkout_idempotency_update_own
  on public.marketplace_checkout_idempotency for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
