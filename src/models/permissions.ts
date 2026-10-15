import { UserRole } from "./_shared/enums";

/**
 * Role matrix from plan section 8.7. Check on the SERVER for every admin API
 * call, and reuse the same function to hide buttons in the admin UI.
 */
export const AREAS = ["dashboard", "leads", "quotes", "products", "customers", "gallery_content", "users", "export"] as const;
export const ACTIONS = ["view", "create", "update", "delete", "update_stock", "add_note", "export"] as const;
export type Area = (typeof AREAS)[number];
export type Action = (typeof ACTIONS)[number];

const FULL: readonly Action[] = ["view", "create", "update", "delete", "add_note"];

export const PERMISSIONS: Record<UserRole, Partial<Record<Area, readonly Action[]>>> = {
  admin: {
    dashboard: ["view"], leads: FULL, quotes: FULL,
    products: ["view", "create", "update", "delete", "update_stock"],
    customers: FULL, gallery_content: FULL, users: FULL, export: ["export"],
  },
  staff: {
    dashboard: ["view"], leads: FULL, quotes: FULL,
    products: ["view", "update_stock"],      // stock status only
    customers: ["view", "create", "add_note"], // view and add notes
    // gallery_content, users, export: no access
  },
};

export const can = (role: UserRole | undefined, area: Area, action: Action): boolean =>
  !!role && !!PERMISSIONS[role][area]?.includes(action);
