/**
 * Single source of truth for every fixed list in the system.
 * Import these in the admin panel (dropdowns) and the public site (filters).
 */
export const USER_ROLES = ["admin", "staff"] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** Who is asking: matches the six visitor types in plan section 1.1. */
export const CUSTOMER_TYPES = [
  "facade_contractor", "window_fabricator", "builder", "architect", "interior_contractor", "retail", "other",
] as const;
export type CustomerType = (typeof CUSTOMER_TYPES)[number];

export const STOCK_STATUSES = ["in_stock", "low_stock", "out_of_stock", "on_request"] as const;
export type StockStatus = (typeof STOCK_STATUSES)[number];

export const PRODUCT_STATUSES = ["draft", "published", "archived"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

/** Plan section 11: "Prices public on the website, or quote only" is still open. */
export const PRICING_MODES = ["quote_only", "public"] as const;
export type PricingMode = (typeof PRICING_MODES)[number];

export const UNITS = [
  "pcs", "box", "carton", "roll", "cartridge", "sausage", "tube", "set", "sheet", "kg", "metre", "bag",
] as const;
export type Unit = (typeof UNITS)[number];

export const DEALER_PROOF_STATUSES = ["none", "pending", "verified"] as const;
export type DealerProofStatus = (typeof DEALER_PROOF_STATUSES)[number];

/** Section 8.5: every lead lands in one inbox, whatever the source. */
export const LEAD_SOURCES = [
  "quote_form", "whatsapp", "download", "repair_request", "contact_form", "phone_call", "walk_in",
] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const LEAD_STATUSES = ["new", "contacted", "quoted", "won", "lost", "spam"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

/** Diagram 7: Received → Quoted → Confirmed → Delivered. */
export const QUOTE_STATUSES = ["received", "quoted", "confirmed", "delivered", "cancelled"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export const QUOTE_CHANNELS = ["website_form", "whatsapp", "manual"] as const;
export type QuoteChannel = (typeof QUOTE_CHANNELS)[number];

export const PAYMENT_STATUSES = ["unpaid", "partial", "paid"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** Section 5.6: enquiry → inspection → estimate → work → handover. */
export const REPAIR_STATUSES = [
  "new", "inspection_scheduled", "inspected", "estimate_sent", "in_progress", "completed", "cancelled",
] as const;
export type RepairStatus = (typeof REPAIR_STATUSES)[number];

export const BUILDING_TYPES = ["residential", "commercial"] as const;
export type BuildingType = (typeof BUILDING_TYPES)[number];

export const REPAIR_TYPES = ["external", "internal", "structural"] as const;
export type RepairType = (typeof REPAIR_TYPES)[number];

export const PROJECT_KINDS = ["supply", "repair"] as const;
export type ProjectKind = (typeof PROJECT_KINDS)[number];

export const DOWNLOAD_KINDS = ["datasheet", "catalogue", "brochure", "certificate", "other"] as const;
export type DownloadKind = (typeof DOWNLOAD_KINDS)[number];

export const FAQ_CATEGORIES = ["orders", "delivery", "pricing", "genuine", "repairs", "payments", "general"] as const;
export type FaqCategory = (typeof FAQ_CATEGORIES)[number];

export const BANNER_PLACEMENTS = ["home_hero", "top_bar", "popup", "category_page"] as const;
export type BannerPlacement = (typeof BANNER_PLACEMENTS)[number];

export const EVENT_TYPES = [
  "search", "product_view", "add_to_quote", "remove_from_quote",
  "quote_submit", "whatsapp_click", "call_click", "download",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

/** The three questions of the "Which sealant do I need?" helper (section 5.5). */
export const SEALANT_SURFACES = ["glass", "aluminium", "concrete_masonry", "stone_marble", "acp", "steel", "wood", "plastic_pvc"] as const;
export const SEALANT_LOCATIONS = ["exterior", "interior", "wet_area", "high_rise_facade"] as const;
export const SEALANT_USES = ["structural_bonding", "weatherproofing", "expansion_joint", "general_sealing", "fire_rated", "mirror_mounting"] as const;
export type SealantSurface = (typeof SEALANT_SURFACES)[number];
export type SealantLocation = (typeof SEALANT_LOCATIONS)[number];
export type SealantUse = (typeof SEALANT_USES)[number];

export const AUDIT_ACTIONS = ["create", "update", "delete", "status_change", "login", "logout", "export", "upload"] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const ADDRESS_TYPES = ["office", "branch", "warehouse", "showroom"] as const;
export const PHONE_KINDS = ["mobile", "landline", "whatsapp"] as const;
