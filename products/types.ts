export interface ProductFaq {
  question: string;
  answer: string;
}

export interface ProductReview {
  id: string;
  author: string;
  city: string;
  rating: number;
  date: string;
  comment: string;
  fictional: true;
}

export interface ProductBenefit {
  title: string;
  description: string;
}

export interface ProductData {
  slug: string;
  brand: string;
  category: string;
  name: string;
  subtitle: string;
  priceInr: number;
  mrpInr: number;
  packSize: string;
  caffeineMg: number;
  roastProfile: string;
  tastingNotes: string;
  shelfLifeNote: string;
  imageUrl: string;
  imageAlt: string;
  benefits: ProductBenefit[];
  ingredients: string[];
  howToServe: string[];
  faqs: ProductFaq[];
  reviewsDisclaimer: string;
  reviews: ProductReview[];
}

export type OfferDiscountType = "percentage" | "bogo" | "flat";
export type OfferStatus = "upcoming" | "active" | "expired" | "disabled";

export interface PromotionalOffer {
  id: string;
  title: string;
  description: string;
  discountType: OfferDiscountType;
  couponCode: string;
  startDate: string;
  endDate: string;
  enabled: boolean;
}

export interface OfferConfig {
  timezone: string;
  dateBoundaryRule: string;
  activeOfferId: string;
  // Top-level fields mirror the active default offer for quick inspection
  id: string;
  title: string;
  description: string;
  discountType: OfferDiscountType;
  couponCode: string;
  startDate: string;
  endDate: string;
  enabled: boolean;
  offers: PromotionalOffer[];
}
