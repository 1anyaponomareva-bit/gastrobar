export type StaffInventoryRow = {
  index: number;
  category: string;
  name: string;
  neededUnit: string;
  leftUnit: string;
  current: number;
  needed: number;
  hasCurrent: boolean;
  hasNeeded: boolean;
};

export type StaffStockRow = {
  id: string;
  name: string;
  restaurant: number;
  warehouse: number;
  hasRestaurant: boolean;
  hasWarehouse: boolean;
  noWarehouse: boolean;
  unit: string;
  /** Pre-formatted qty (packs + loose). When set, PDF uses this instead of `${qty} ${unit}`. */
  restaurantLabel?: string;
  warehouseLabel?: string;
  /** Day-earlier baseline qty for the dedicated Yesterday column. */
  previousLabel?: string;
  /** Marked date/time of the baseline report (Vietnam wall clock). */
  previousDate?: string;
  filled: boolean;
  lowInHouse: boolean;
  lowWarehouse: boolean;
  task: string | null;
};
