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
