-- One storage place: GastroFood prep kitchen at the new premises.
-- The extra warehouse is archived. Historical documents keep their warehouse id.
-- Additive: no rows are deleted.

update public.erp_warehouses
set
  address = 'LK 1B-21, KDC Cồn Tân Lập, Phường Nha Trang, Tỉnh Khánh Hòa, Việt Nam',
  phone = coalesce(nullif(btrim(phone), ''), '+84 98 863 15 07')
where code = 'prep-kitchen';

update public.erp_locations
set address = 'LK 1B-21, KDC Cồn Tân Lập, Phường Nha Trang, Tỉnh Khánh Hòa, Việt Nam'
where code = 'online-kitchen';

-- Move any remaining warehouse prep-stock qty onto the kitchen, then keep stock in one place.
do $$
declare
  v_item text;
  v_warehouse numeric;
begin
  if to_regclass('public.erp_prep_stock_movements') is null then
    return;
  end if;
  for v_item, v_warehouse in
    select m.item_id, coalesce(round(sum(m.warehouse_delta)::numeric, 4), 0)
    from public.erp_prep_stock_movements m
    group by m.item_id
    having coalesce(round(sum(m.warehouse_delta)::numeric, 4), 0) > 0
  loop
    insert into public.erp_prep_stock_movements (
      item_id, move_type, qty, kitchen_delta, warehouse_delta, actor, note
    ) values (
      v_item, 'to_kitchen', v_warehouse, v_warehouse, -v_warehouse,
      'gastrofood-address-move', 'Warehouse closed; stock moved to GastroFood'
    );
  end loop;
end $$;

do $$
begin
  if to_regclass('public.erp_prep_stock_items') is not null then
    update public.erp_prep_stock_items
    set no_warehouse = true
    where no_warehouse is distinct from true;
  end if;
end $$;

-- Open supplier orders still pointed at the extra warehouse go to the prep kitchen.
update public.erp_supplier_orders o
set
  warehouse_id = prep.id,
  warehouse_name = prep.name
from public.erp_warehouses extra,
     public.erp_warehouses prep
where extra.code = 'warehouse'
  and prep.code = 'prep-kitchen'
  and o.warehouse_id = extra.id
  and o.status in ('draft', 'ordered', 'partial');

-- Refresh saved PDF address for open orders. Received orders keep the address they were placed with.
update public.erp_supplier_orders o
set pdf_snapshot = jsonb_set(
  jsonb_set(
    o.pdf_snapshot,
    '{warehouseAddress}',
    to_jsonb(prep.address),
    true
  ),
  '{warehouseName}',
  to_jsonb(prep.name),
  true
)
from public.erp_warehouses prep
where prep.code = 'prep-kitchen'
  and o.warehouse_id = prep.id
  and o.pdf_snapshot is not null
  and o.status in ('draft', 'ordered', 'partial');

update public.erp_warehouses
set archived_at = coalesce(archived_at, now())
where code = 'warehouse'
  and not exists (
    select 1 from public.erp_lots
    where warehouse_id = erp_warehouses.id and qty_left > 0
  );
