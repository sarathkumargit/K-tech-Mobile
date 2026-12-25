-- =============================================================================
-- K-Tech update (December 2026) — run this ONCE in Supabase → SQL Editor:
-- paste the whole file, then click Run. Safe to run again.
--
-- It adds:
--   1. Admin order fixes: cancel any customer's order, delete orders
--      (fixes "Could not find the function public.admin_delete_order").
--   2. Admin user controls: block / unblock and delete customer accounts.
--   3. The new shop categories (tea, vehicles, computers, services, audio,
--      education).
-- The same code is already in schema.sql for new installs.
-- =============================================================================

-- ---------- 1. Orders ----------
-- =============================================================================
-- Admin order fixes: cancel any customer's order, and delete orders.
--
-- Run this ONCE in Supabase → SQL Editor (paste it all, then Run). Safe to
-- re-run. The same code is already in schema.sql for new installs.
--
-- Fixes: admins got "You don't have permission to do that" when cancelling a
-- customer's order, and there was no way to delete an order.
-- =============================================================================

-- Cancels an order. Its items go back in stock (handle_order_status_change).
--  * customers: only their own order, and only while it is still pending
--  * admins: any order that hasn't been delivered yet (from the admin pages,
--    or from their own order list)
create or replace function public.cancel_my_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_admin() then
    update public.orders
    set status = 'cancelled'
    where id = p_order_id
      and status not in ('cancelled', 'delivered');

    if not found then
      raise exception 'This order is already cancelled or delivered, or it no longer exists.'
        using errcode = '22023';
    end if;
    return;
  end if;

  update public.orders
  set status = 'cancelled'
  where id = p_order_id
    and user_id = auth.uid()
    and status = 'pending';

  if not found then
    raise exception 'Only your own pending orders can be cancelled.' using errcode = '42501';
  end if;
end;
$$;

-- Admins only: removes an order and its items for good. If the items are still
-- in the shop (not cancelled, shipped or delivered), they go back in stock
-- first, so deleting never loses stock.
create or replace function public.admin_delete_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
begin
  if not public.is_admin() then
    raise exception 'Only admins can delete orders.' using errcode = '42501';
  end if;

  select status into v_status from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'This order no longer exists.' using errcode = 'P0002';
  end if;

  if v_status not in ('cancelled', 'shipped', 'delivered') then
    update public.products p
    set stock_quantity = p.stock_quantity + i.quantity
    from (
      select product_id, sum(quantity)::integer as quantity
      from public.order_items
      where order_id = p_order_id and product_id is not null
      group by product_id
    ) i
    where p.id = i.product_id;
  end if;

  delete from public.orders where id = p_order_id;  -- order_items go with it
end;
$$;

revoke execute on function public.cancel_my_order(uuid), public.admin_delete_order(uuid) from public, anon;
grant execute on function public.cancel_my_order(uuid), public.admin_delete_order(uuid) to authenticated;

-- Tell the API about the new function straight away.
notify pgrst, 'reload schema';


-- ---------- 2. Users ----------
-- Admins can block a customer (they can't sign in, and are signed out) or
-- delete the account for good. Admins themselves can't be blocked or deleted
-- here: remove their admin access first.
alter table public.profiles add column if not exists is_blocked boolean not null default false;

create or replace function public.admin_set_user_blocked(p_user_id uuid, p_blocked boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can block users.' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'You can''t block your own account.' using errcode = '22023';
  end if;
  if exists (select 1 from public.admin_users where user_id = p_user_id) then
    raise exception 'This user is an admin. Remove their admin access first.' using errcode = '22023';
  end if;

  update public.profiles set is_blocked = p_blocked where id = p_user_id;
  if not found then
    raise exception 'This user no longer exists.' using errcode = 'P0002';
  end if;

  -- Supabase Auth refuses sign-in for banned users; ending their sessions
  -- signs them out (their current page stops working within the hour).
  update auth.users
  set banned_until = case when p_blocked then 'infinity'::timestamptz else null end
  where id = p_user_id;
  if p_blocked then
    delete from auth.sessions where user_id = p_user_id;
  end if;
end;
$$;

-- Deletes the account and its profile and cart. Their orders and repair
-- requests stay (without the account) so the shop's records are kept.
create or replace function public.admin_delete_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can delete users.' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'You can''t delete your own account here.' using errcode = '22023';
  end if;
  if exists (select 1 from public.admin_users where user_id = p_user_id) then
    raise exception 'This user is an admin. Remove their admin access first.' using errcode = '22023';
  end if;

  delete from auth.users where id = p_user_id;
  if not found then
    raise exception 'This user no longer exists.' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function
  public.admin_set_user_blocked(uuid, boolean),
  public.admin_delete_user(uuid)
from public, anon;
grant execute on function
  public.admin_set_user_blocked(uuid, boolean),
  public.admin_delete_user(uuid)
to authenticated;


-- ---------- 3. Categories ----------
-- =============================================================================
-- New shop categories: Tea, Vehicles, Computers, Services, Audio, Education.
--
-- Run this ONCE in Supabase → SQL Editor (paste it all, then Run). Safe to
-- re-run: categories that already exist (same slug) are left as they are.
-- Afterwards you can rename, reorder, hide or delete them in Admin → Categories.
-- The phone home screen shows each one with its own icon automatically.
-- =============================================================================
insert into public.categories (name, slug, sort_order) values
  ('Tea',        'tea',        60),
  ('Vehicles',   'vehicles',   70),
  ('Computers',  'computers',  80),
  ('Services',   'services',   90),
  ('Audio',      'audio',      100),
  ('Education',  'education',  110)
on conflict (slug) do nothing;


-- Make the API see the new functions straight away.
notify pgrst, 'reload schema';
