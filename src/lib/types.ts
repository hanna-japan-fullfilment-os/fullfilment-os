export type UserRole = "CUSTOMER" | "WAREHOUSE" | "ADMIN";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  country: string | null;
  language: string | null;
  address_line1: string | null;
  address_line2: string | null;
  building_apartment: string | null;
  city: string | null;
  state_province: string | null;
  postal_code: string | null;
  company: string | null;
  cpf: string | null;
  tax_id: string | null;
  tax_id_type: "CNPJ" | "VAT" | "EORI" | "NATIONAL_ID" | "OTHER" | null;
  role: UserRole;
  membership_tier: MembershipTier;
  membership_started_at: string | null;
  loyalty_points_balance: number;
  preferred_shipping_priority: ShippingPriorityPreference;
  wallet_auto_approval_limit_jpy: number | null;
  skin_type: string | null;
  hair_type: string | null;
  known_allergens: string[] | null;
  avoid_fragrance: boolean;
  beauty_notes: string | null;
  created_at: string;
}

export type MembershipTier = "FREE" | "PLUS" | "CONCIERGE";
export type ShippingPriorityPreference = "CHEAPEST" | "SAFEST" | "FASTEST";

export interface WarehouseFacility {
  id: string;
  name: string;
  company: string | null;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  address_line1: string;
  address_line2: string | null;
  city: string;
  postal_code: string;
  country: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export type WarehouseAccountStatus = "ACTIVE" | "DISABLED";

export interface WarehouseAccount {
  id: string;
  user_id: string;
  warehouse_code: string;
  status: WarehouseAccountStatus;
  created_at: string;
}

export type PackageStatus =
  | "EXPECTED"
  | "ARRIVED"
  | "INSPECTION"
  | "STORED"
  | "CONSOLIDATING"
  | "READY_TO_SHIP"
  | "SHIPPED"
  | "PICKED_UP_LOCALLY"
  | "OUT_FOR_SERVICE";

export interface Package {
  id: string;
  customer_id: string;
  tracking_number: string | null;
  merchant: string | null;
  description: string | null;
  status: PackageStatus;
  weight_g: number | null;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
  photo_url: string | null;
  notes: string | null;
  expected_arrival_date: string | null;
  received_date: string | null;
  received_by: string | null;
  product_id: string | null;
  source: "CUSTOMER_ADDED" | "STAFF_MANUAL" | "SHOPIFY" | "WHATSAPP" | "TIKTOK";
  shopify_order_id: string | null;
  shopify_line_item_id: string | null;
  carrier_name: string | null;
  shelf_location: string | null;
  inspection_photo_url: string | null;
  was_opened: boolean;
  was_repacked: boolean;
  retail_box_removed: boolean;
  bubble_wrap_added: boolean;
  storage_fee_jpy: number;
  personal_shopping_request_id: string | null;
  declared_value_jpy: number | null;
  inspection_result: "PENDING" | "PASSED" | "FAILED" | "NEEDS_REVIEW" | null;
  inspection_notes: string | null;
  storage_free_until: string | null;
  requested_inspection_tier: "FREE" | "DETAILED" | "PREMIUM_VIDEO" | null;
  store_visit_request_id: string | null;
  warehouse_location: string | null;
  identification_uncertain: boolean;
  created_at: string;
}

export interface CustomerSearchResult {
  id: string;
  full_name: string;
  email: string;
  warehouse_code: string | null;
}

export type ReceivingAction = "REGISTERED" | "RECEIVED" | "UPDATED" | "NOTIFIED" | "NOTIFY_FAILED";

export interface ReceivingEvent {
  id: string;
  package_id: string;
  staff_id: string;
  action: ReceivingAction;
  notes: string | null;
  created_at: string;
}

export type ConsolidationStatus = "REQUESTED" | "PACKING" | "PACKED" | "CANCELLED";

export interface ConsolidationJob {
  id: string;
  customer_id: string;
  status: ConsolidationStatus;
  created_at: string;
  packed_at: string | null;
  box_id: string | null;
  actual_weight_kg: number | null;
  reused_packaging_material: boolean;
}

export interface Box {
  id: string;
  name: string;
  length_cm: number;
  width_cm: number;
  height_cm: number;
  max_weight_kg: number;
  cost_jpy: number;
  active: boolean;
  created_at: string;
}

export interface Product {
  id: string;
  name: string;
  category: string | null;
  hs_code: string | null;
  customs_description: string | null;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
  weight_g: number | null;
  fragile: boolean;
  country_of_origin: string | null;
  declared_value_jpy_default: number | null;
  shopify_product_id: string | null;
  shopify_variant_id: string | null;
  sku: string | null;
  barcode: string | null;
  brand: string | null;
  contains_battery: boolean;
  battery_type: string | null;
  is_food: boolean;
  is_cosmetic: boolean;
  is_liquid: boolean;
  is_aerosol: boolean;
  is_alcohol: boolean;
  is_perfume: boolean;
  product_purpose: string | null;
  skin_type_suitability: string[] | null;
  hair_type_suitability: string[] | null;
  ingredients: string[] | null;
  allergens: string[] | null;
  expiration_info: string | null;
  is_refillable: boolean;
  is_plant_product: boolean;
  is_animal_product: boolean;
  contains_magnet: boolean;
  is_dangerous_goods: boolean;
  dangerous_goods_class: string | null;
  is_medication: boolean;
  is_supplement: boolean;
  is_flammable: boolean;
  requires_special_documentation: boolean;
  special_documentation_notes: string | null;
  is_temperature_sensitive: boolean;
  is_perishable: boolean;
  is_high_counterfeit_risk_category: boolean;
  created_at: string;
}

export interface ProductAlias {
  id: string;
  product_id: string;
  alias_text: string;
  created_by: string | null;
  created_at: string;
}

export type ShippingCarrier = "JAPAN_POST_EMS" | "JAPAN_POST_SURFACE" | "DHL" | "FEDEX";

export interface ShippingRate {
  id: string;
  carrier: ShippingCarrier;
  destination_country: string;
  weight_min_g: number;
  weight_max_g: number;
  price_jpy: number;
  estimated_days_min: number;
  estimated_days_max: number;
  created_at: string;
}

export type ShipmentStatus = "PENDING_PAYMENT" | "PAID" | "LABEL_CREATED" | "SHIPPED" | "DELIVERED";

export type CustomsPurpose =
  | "SALE_OF_GOODS"
  | "GIFT"
  | "SAMPLE"
  | "RETURNED_GOODS"
  | "COMMERCIAL"
  | "DOCUMENTS"
  | "PERSONAL_EFFECTS";

export interface Shipment {
  id: string;
  customer_id: string;
  consolidation_job_id: string;
  carrier: ShippingCarrier;
  service_level: string;
  price_jpy: number;
  status: ShipmentStatus;
  payment_id: string | null;
  declared_value_jpy: number;
  weight_g: number;
  box_id: string | null;
  tracking_number: string | null;
  label_url: string | null;
  packing_slip_url: string | null;
  japan_post_shipment_id: string | null;
  api_status: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  insurance_amount_jpy: number | null;
  signature_required: boolean;
  currency: string;
  customs_purpose: CustomsPurpose;
  empty_box_weight_g: number | null;
  dimensional_weight_g: number | null;
  box_count: number;
  tracking_events: TrackingEvent[];
  last_tracking_check_at: string | null;
  final_evidence_photo_urls: string[] | null;
  created_at: string;
}

export interface JobBox {
  id: string;
  job_id: string;
  box_id: string;
  sequence: number;
  actual_weight_kg: number;
  created_at: string;
}

export interface ShipmentBox {
  id: string;
  shipment_id: string;
  box_id: string;
  sequence: number;
  actual_weight_kg: number;
  dimensional_weight_g: number | null;
  tracking_number: string | null;
  created_at: string;
}

export interface TrackingEvent {
  status: string;
  description: string;
  location: string | null;
  occurred_at: string;
}

export type PrintDocumentType = "LABEL" | "PACKING_SLIP";
export type PrintJobStatus = "PENDING" | "PRINTED" | "FAILED";

export interface PrintJob {
  id: string;
  shipment_id: string;
  document_type: PrintDocumentType;
  document_path: string;
  status: PrintJobStatus;
  created_by: string | null;
  created_at: string;
  printed_at: string | null;
}

export type CustomsFormType = "CN22" | "CN23";

export interface CustomsLineItem {
  package_id: string;
  merchant: string | null;
  description: string | null;
  hs_code: string | null;
  quantity: number;
  unit_value_jpy: number;
  value_jpy: number;
  weight_g: number;
  country_of_origin: string | null;
  needs_review: boolean;
  prohibited: boolean;
  prohibited_reason: string | null;
}

export interface CustomsDeclaration {
  id: string;
  shipment_id: string;
  form_type: CustomsFormType;
  total_value_jpy: number;
  line_items: CustomsLineItem[];
  needs_manual_review: boolean;
  has_prohibited_items: boolean;
  generated_by: string | null;
  generated_at: string;
}

export interface CustomsFormThreshold {
  id: string;
  destination_country: string;
  cn23_threshold_jpy: number;
  created_at: string;
}

export interface ProhibitedItem {
  id: string;
  destination_country: string;
  item_pattern: string;
  reason: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type ShoppingRequestStatus =
  | "REQUESTED"
  | "QUOTED"
  | "APPROVED"
  | "REJECTED"
  | "EXPIRED"
  | "PURCHASING"
  | "PURCHASED"
  | "CANCELLED";

export type PurchaseMode =
  | "BUY_FOR_ME"
  | "FIND_FOR_ME"
  | "NEGOTIATE_FOR_ME"
  | "BID_FOR_ME"
  | "VISIT_STORE_FOR_ME"
  | "RESERVE_FOR_ME";

export interface PersonalShoppingRequest {
  id: string;
  customer_id: string;
  product_url: string | null;
  screenshot_url: string | null;
  description: string;
  size: string | null;
  color: string | null;
  model: string | null;
  budget_jpy: number | null;
  preferred_deadline: string | null;
  purchase_mode: PurchaseMode;
  mode_details: Record<string, unknown>;
  status: ShoppingRequestStatus;
  created_at: string;
  updated_at: string;
}

export interface Quotation {
  id: string;
  request_id: string;
  product_price_jpy: number;
  domestic_shipping_jpy: number;
  service_fee_jpy: number;
  estimated_intl_shipping_jpy: number;
  estimated_import_tax_brl: number;
  exchange_rate_used: number;
  estimated_total_brl: number;
  expected_purchase_date: string | null;
  expected_delivery_date: string | null;
  expires_at: string;
  approved_at: string | null;
  payment_reference: string | null;
  created_by: string | null;
  created_at: string;
  quotation_type: "ESTIMATED" | "PROTECTED";
  protection_premium_jpy: number | null;
  guaranteed_component_labels: string[] | null;
  variable_component_labels: string[] | null;
  estimated_total_brl_low: number | null;
  estimated_total_brl_high: number | null;
}
