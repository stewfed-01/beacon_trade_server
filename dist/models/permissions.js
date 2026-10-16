"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.can = exports.PERMISSIONS = exports.ACTIONS = exports.AREAS = void 0;
/**
 * Role matrix from plan section 8.7. Check on the SERVER for every admin API
 * call, and reuse the same function to hide buttons in the admin UI.
 */
exports.AREAS = ["dashboard", "leads", "quotes", "products", "customers", "gallery_content", "users", "export"];
exports.ACTIONS = ["view", "create", "update", "delete", "update_stock", "add_note", "export"];
const FULL = ["view", "create", "update", "delete", "add_note"];
exports.PERMISSIONS = {
    admin: {
        dashboard: ["view"], leads: FULL, quotes: FULL,
        products: ["view", "create", "update", "delete", "update_stock"],
        customers: FULL, gallery_content: FULL, users: FULL, export: ["export"],
    },
    staff: {
        dashboard: ["view"], leads: FULL, quotes: FULL,
        products: ["view", "update_stock"], // stock status only
        customers: ["view", "create", "add_note"], // view and add notes
        // gallery_content, users, export: no access
    },
};
const can = (role, area, action) => !!role && !!exports.PERMISSIONS[role][area]?.includes(action);
exports.can = can;
