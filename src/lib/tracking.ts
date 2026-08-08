import type { ShippingCarrier } from "./types";

/**
 * Public tracking page URLs for each carrier. These are real,
 * publicly-documented tracking page formats — no API key needed, they
 * just work the same way a customer typing their tracking number into
 * the carrier's own website would.
 */
export function getTrackingUrl(carrier: ShippingCarrier, trackingNumber: string): string {
  switch (carrier) {
    case "JAPAN_POST_EMS":
    case "JAPAN_POST_SURFACE":
      return `https://trackings.post.japanpost.jp/services/srv/search/?requestNo=${encodeURIComponent(trackingNumber)}`;
    case "DHL":
      return `https://www.dhl.com/en/express/tracking.html?AWB=${encodeURIComponent(trackingNumber)}`;
    case "FEDEX":
      return `https://www.fedex.com/fedextrack/?trknbr=${encodeURIComponent(trackingNumber)}`;
    default:
      return "#";
  }
}

/**
 * For INCOMING packages, the carrier could be almost anything a
 * Japanese merchant chooses to ship with — Yamato, Sagawa, Japan Post
 * domestic mail, and others, not just the 4 international outbound
 * carriers modeled above. Rather than hardcode every possible carrier's
 * own tracking site, this uses a multi-carrier tracking aggregator that
 * auto-detects the carrier from the tracking number format.
 */
export function getGenericTrackingUrl(trackingNumber: string): string {
  return `https://t.17track.net/en#nums=${encodeURIComponent(trackingNumber)}`;
}
