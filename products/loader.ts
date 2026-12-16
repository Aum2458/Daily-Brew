import fs from "node:fs";
import path from "node:path";
import type { OfferConfig, ProductData } from "./types.ts";

export {
  DEFAULT_OFFER_TIMEZONE,
  formatDateInTimeZone,
  getDiscountPercent,
  getOfferStatus,
  isOfferActiveOnDate,
  OFFER_DATE_BOUNDARY_RULE,
  resolveConfiguredOffer,
} from "./offerUtils.ts";

export const DEFAULT_PRODUCTS_DIR = path.resolve(process.cwd(), "products");

/**
 * Loads all product JSON files from /products (excluding offer.json).
 * Classic Cold Brew is ordered first so it appears as the default product.
 */
export function loadAllProducts(productsDir: string = DEFAULT_PRODUCTS_DIR): ProductData[] {
  if (!fs.existsSync(productsDir)) {
    return [];
  }

  const files = fs
    .readdirSync(productsDir)
    .filter((file) => file.endsWith(".json") && file !== "offer.json")
    .sort();

  const products = files.map((file) => {
    const raw = fs.readFileSync(path.join(productsDir, file), "utf-8");
    return JSON.parse(raw) as ProductData;
  });

  return products.sort((a, b) => {
    if (a.slug === "classic-cold-brew") return -1;
    if (b.slug === "classic-cold-brew") return 1;
    return a.slug.localeCompare(b.slug);
  });
}

export function loadProductBySlug(
  slug: string,
  productsDir: string = DEFAULT_PRODUCTS_DIR
): ProductData | null {
  const products = loadAllProducts(productsDir);
  return products.find((p) => p.slug === slug) ?? null;
}

export function loadOfferConfig(productsDir: string = DEFAULT_PRODUCTS_DIR): OfferConfig | null {
  const offerPath = path.join(productsDir, "offer.json");
  if (!fs.existsSync(offerPath)) {
    return null;
  }
  return JSON.parse(fs.readFileSync(offerPath, "utf-8")) as OfferConfig;
}

export interface ProductValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateProductJson(product: ProductData): ProductValidationResult {
  const errors: string[] = [];

  if (!product.slug?.trim()) errors.push("Missing product slug.");
  if (!product.name?.trim()) errors.push("Missing product name.");
  if (!Number.isFinite(product.priceInr) || product.priceInr <= 0) {
    errors.push("priceInr must be a positive number.");
  }
  if (!Number.isFinite(product.mrpInr) || product.mrpInr < product.priceInr) {
    errors.push("mrpInr must be greater than or equal to priceInr.");
  }
  if (!Array.isArray(product.benefits) || product.benefits.length !== 3) {
    errors.push(`Expected exactly 3 benefits, found ${product.benefits?.length ?? 0}.`);
  }
  if (!Array.isArray(product.ingredients) || product.ingredients.length === 0) {
    errors.push("Product must include at least 1 ingredient.");
  }
  if (!Array.isArray(product.howToServe) || product.howToServe.length === 0) {
    errors.push("Product must include howToServe instructions.");
  }
  if (!Array.isArray(product.faqs) || product.faqs.length !== 4) {
    errors.push(`Expected exactly 4 FAQs, found ${product.faqs?.length ?? 0}.`);
  }
  if (!product.reviewsDisclaimer?.trim()) {
    errors.push("Product must include a reviewsDisclaimer marking sample reviews as fictional.");
  }
  if (!Array.isArray(product.reviews) || product.reviews.length === 0) {
    errors.push("Product must include sample reviews.");
  } else if (product.reviews.some((r) => r.fictional !== true)) {
    errors.push("Every sample review must be marked fictional: true.");
  }

  return { valid: errors.length === 0, errors };
}
