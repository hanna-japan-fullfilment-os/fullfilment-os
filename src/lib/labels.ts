import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { WarehouseFacility } from "./types";

const POINTS_PER_INCH = 72;

export interface ShippingLabelInput {
  trackingNumber: string;
  carrier: string;
  serviceLevel: string;
  recipientName: string;
  addressLines: string[];
  weightG: number;
  isMocked: boolean;
  facility: WarehouseFacility;
  /**
   * Module 20: multi-box shipments need one physical label PER box,
   * not one for the whole shipment — "Box 2 of 3" tells a warehouse
   * worker which physical box this specific label belongs on.
   * Undefined/1-of-1 renders no box indicator at all, matching the
   * original single-box label's appearance exactly.
   */
  boxNumber?: number;
  boxCount?: number;
}

/**
 * A 4"x6" shipping label — the standard thermal-printer size. Layout is
 * plain and information-dense on purpose: this is meant to be scanned
 * by a human at a glance, not decorative. When `isMocked` is true (no
 * real Japan Post API configured), a clear red banner is stamped across
 * it so nobody confuses a test label with a real, postable one.
 */
export async function generateShippingLabel(input: ShippingLabelInput): Promise<Uint8Array> {
  const width = 4 * POINTS_PER_INCH;
  const height = 6 * POINTS_PER_INCH;

  const doc = await PDFDocument.create();
  const page = doc.addPage([width, height]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.CourierBold);

  let y = height - 24;
  const left = 16;
  const black = rgb(0.09, 0.11, 0.15);
  const gray = rgb(0.42, 0.45, 0.5);

  page.drawText("HANNA JAPAN WAREHOUSE", { x: left, y, size: 12, font: bold, color: black });
  y -= 20;
  page.drawLine({ start: { x: left, y }, end: { x: width - left, y }, thickness: 1, color: gray });
  y -= 18;

  page.drawText("FROM", { x: left, y, size: 7, font: bold, color: gray });
  y -= 11;
  for (const line of [
    input.facility.name,
    input.facility.address_line1,
    ...(input.facility.address_line2 ? [input.facility.address_line2] : []),
    `${input.facility.city} ${input.facility.postal_code}`,
    input.facility.country,
  ]) {
    page.drawText(line, { x: left, y, size: 8, font, color: black });
    y -= 11;
  }

  y -= 10;
  page.drawText("TO", { x: left, y, size: 7, font: bold, color: gray });
  y -= 13;
  page.drawText(input.recipientName, { x: left, y, size: 11, font: bold, color: black });
  y -= 14;
  for (const line of input.addressLines) {
    page.drawText(line, { x: left, y, size: 10, font, color: black });
    y -= 13;
  }

  y -= 12;
  page.drawLine({ start: { x: left, y }, end: { x: width - left, y }, thickness: 1, color: gray });
  y -= 18;

  page.drawText(`${input.carrier.replace(/_/g, " ")} — ${input.serviceLevel}`, {
    x: left,
    y,
    size: 10,
    font: bold,
    color: black,
  });
  y -= 14;
  const weightLabel =
    input.boxCount && input.boxCount > 1
      ? `Box weight: ${(input.weightG / 1000).toFixed(2)} kg`
      : `Weight: ${(input.weightG / 1000).toFixed(2)} kg`;
  page.drawText(weightLabel, { x: left, y, size: 9, font, color: black });

  if (input.boxCount && input.boxCount > 1 && input.boxNumber) {
    y -= 16;
    page.drawText(`BOX ${input.boxNumber} OF ${input.boxCount}`, {
      x: left,
      y,
      size: 12,
      font: bold,
      color: black,
    });
  }

  y -= 30;
  page.drawText("TRACKING", { x: left, y, size: 7, font: bold, color: gray });
  y -= 20;
  page.drawText(input.trackingNumber, { x: left, y, size: 18, font: mono, color: black });

  if (input.isMocked) {
    page.drawRectangle({
      x: 0,
      y: height / 2 - 20,
      width,
      height: 40,
      color: rgb(0.75, 0.28, 0.15),
      opacity: 0.15,
    });
    page.drawText("TEST LABEL — NOT FOR SHIPPING", {
      x: 30,
      y: height / 2 - 8,
      size: 14,
      font: bold,
      color: rgb(0.75, 0.28, 0.15),
    });
  }

  page.drawText(`Generated ${new Date().toISOString()}`, {
    x: left,
    y: 12,
    size: 6,
    font,
    color: gray,
  });

  return doc.save();
}

export interface PackingSlipLineItem {
  description: string | null;
  merchant: string | null;
  weight_g: number;
  value_jpy: number;
}

export interface PackingSlipInput {
  trackingNumber: string;
  recipientName: string;
  lineItems: PackingSlipLineItem[];
  totalValueJpy: number;
  weightG: number;
}

/**
 * A standard letter-size packing slip listing what's actually in the
 * box — meant to go inside the package, not on the outside. Separate
 * from the label because that's how real fulfillment operations print
 * them: two different pieces of paper for two different purposes.
 */
export async function generatePackingSlip(input: PackingSlipInput): Promise<Uint8Array> {
  const width = 8.5 * POINTS_PER_INCH;
  const height = 11 * POINTS_PER_INCH;

  const doc = await PDFDocument.create();
  const page = doc.addPage([width, height]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);

  let y = height - 60;
  const left = 54;
  const black = rgb(0.09, 0.11, 0.15);
  const gray = rgb(0.42, 0.45, 0.5);

  page.drawText("Hanna Japan — Packing Slip", { x: left, y, size: 18, font: bold, color: black });
  y -= 28;
  page.drawText(`Ship to: ${input.recipientName}`, { x: left, y, size: 11, font, color: black });
  y -= 16;
  page.drawText(`Tracking: ${input.trackingNumber}`, { x: left, y, size: 11, font: mono, color: black });
  y -= 30;

  page.drawLine({ start: { x: left, y }, end: { x: width - left, y }, thickness: 1, color: gray });
  y -= 16;

  page.drawText("Item", { x: left, y, size: 9, font: bold, color: gray });
  page.drawText("Weight", { x: width - left - 160, y, size: 9, font: bold, color: gray });
  page.drawText("Value", { x: width - left - 70, y, size: 9, font: bold, color: gray });
  y -= 14;

  for (const item of input.lineItems) {
    const label = item.description || item.merchant || "—";
    page.drawText(label.slice(0, 60), { x: left, y, size: 10, font, color: black });
    page.drawText(`${(item.weight_g / 1000).toFixed(2)} kg`, {
      x: width - left - 160,
      y,
      size: 10,
      font,
      color: black,
    });
    page.drawText(`¥${item.value_jpy.toLocaleString()}`, {
      x: width - left - 70,
      y,
      size: 10,
      font,
      color: black,
    });
    y -= 16;
  }

  y -= 10;
  page.drawLine({ start: { x: left, y }, end: { x: width - left, y }, thickness: 1, color: gray });
  y -= 18;

  page.drawText(`Total weight: ${(input.weightG / 1000).toFixed(2)} kg`, {
    x: left,
    y,
    size: 10,
    font: bold,
    color: black,
  });
  y -= 16;
  page.drawText(`Total declared value: ¥${input.totalValueJpy.toLocaleString()}`, {
    x: left,
    y,
    size: 10,
    font: bold,
    color: black,
  });

  return doc.save();
}
