"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PHONE_KINDS = exports.ADDRESS_TYPES = exports.AUDIT_ACTIONS = exports.SEALANT_USES = exports.SEALANT_LOCATIONS = exports.SEALANT_SURFACES = exports.EVENT_TYPES = exports.BANNER_PLACEMENTS = exports.FAQ_CATEGORIES = exports.DOWNLOAD_KINDS = exports.PROJECT_KINDS = exports.REPAIR_TYPES = exports.BUILDING_TYPES = exports.REPAIR_STATUSES = exports.PAYMENT_STATUSES = exports.QUOTE_CHANNELS = exports.QUOTE_STATUSES = exports.LEAD_STATUSES = exports.LEAD_SOURCES = exports.DEALER_PROOF_STATUSES = exports.UNITS = exports.PRICING_MODES = exports.PRODUCT_STATUSES = exports.STOCK_STATUSES = exports.CUSTOMER_TYPES = exports.USER_ROLES = void 0;
/**
 * Single source of truth for every fixed list in the system.
 * Import these in the admin panel (dropdowns) and the public site (filters).
 */
exports.USER_ROLES = ["admin", "staff"];
/** Who is asking: matches the six visitor types in plan section 1.1. */
exports.CUSTOMER_TYPES = [
    "facade_contractor", "window_fabricator", "builder", "architect", "interior_contractor", "retail", "other",
];
exports.STOCK_STATUSES = ["in_stock", "low_stock", "out_of_stock", "on_request"];
exports.PRODUCT_STATUSES = ["draft", "published", "archived"];
/** Plan section 11: "Prices public on the website, or quote only" is still open. */
exports.PRICING_MODES = ["quote_only", "public"];
exports.UNITS = [
    "pcs", "box", "carton", "roll", "cartridge", "sausage", "tube", "set", "sheet", "kg", "metre", "bag",
];
exports.DEALER_PROOF_STATUSES = ["none", "pending", "verified"];
/** Section 8.5: every lead lands in one inbox, whatever the source. */
exports.LEAD_SOURCES = [
    "quote_form", "whatsapp", "download", "repair_request", "contact_form", "phone_call", "walk_in",
];
exports.LEAD_STATUSES = ["new", "contacted", "quoted", "won", "lost", "spam"];
/** Diagram 7: Received → Quoted → Confirmed → Delivered. */
exports.QUOTE_STATUSES = ["received", "quoted", "confirmed", "delivered", "cancelled"];
exports.QUOTE_CHANNELS = ["website_form", "whatsapp", "manual"];
exports.PAYMENT_STATUSES = ["unpaid", "partial", "paid"];
/** Section 5.6: enquiry → inspection → estimate → work → handover. */
exports.REPAIR_STATUSES = [
    "new", "inspection_scheduled", "inspected", "estimate_sent", "in_progress", "completed", "cancelled",
];
exports.BUILDING_TYPES = ["residential", "commercial"];
exports.REPAIR_TYPES = ["external", "internal", "structural"];
exports.PROJECT_KINDS = ["supply", "repair"];
exports.DOWNLOAD_KINDS = ["datasheet", "catalogue", "brochure", "certificate", "other"];
exports.FAQ_CATEGORIES = ["orders", "delivery", "pricing", "genuine", "repairs", "payments", "general"];
exports.BANNER_PLACEMENTS = ["home_hero", "top_bar", "popup", "category_page"];
exports.EVENT_TYPES = [
    "search", "product_view", "add_to_quote", "remove_from_quote",
    "quote_submit", "whatsapp_click", "call_click", "download",
];
/** The three questions of the "Which sealant do I need?" helper (section 5.5). */
exports.SEALANT_SURFACES = ["glass", "aluminium", "concrete_masonry", "stone_marble", "acp", "steel", "wood", "plastic_pvc"];
exports.SEALANT_LOCATIONS = ["exterior", "interior", "wet_area", "high_rise_facade"];
exports.SEALANT_USES = ["structural_bonding", "weatherproofing", "expansion_joint", "general_sealing", "fire_rated", "mirror_mounting"];
exports.AUDIT_ACTIONS = ["create", "update", "delete", "status_change", "login", "logout", "export", "upload"];
exports.ADDRESS_TYPES = ["office", "branch", "warehouse", "showroom"];
exports.PHONE_KINDS = ["mobile", "landline", "whatsapp"];
