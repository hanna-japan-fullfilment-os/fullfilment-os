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
  created_at: string;
}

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
  | "SHIPPED";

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
  is_plant_product: boolean;
  is_animal_product: boolean;
  contains_magnet: boolean;
  is_dangerous_goods: boolean;
  dangerous_goods_class: string | null;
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
  created_at: string;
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
