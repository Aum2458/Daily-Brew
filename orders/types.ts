export type OrderStatus = "packed" | "shipped" | "delivered" | "returned";

export const VALID_ORDER_STATUSES: readonly OrderStatus[] = [
  "packed",
  "shipped",
  "delivered",
  "returned",
] as const;

export const VALID_TICKET_STATUSES = ["open", "closed"] as const;
export type TicketStatus = (typeof VALID_TICKET_STATUSES)[number];

export type SearchMode = "auto" | "phone" | "order_id" | "awb";

export interface OrderRecord {
  order_id: string;
  customer_phone: string;
  customer_name: string;
  created_at: string;
  status: OrderStatus;
  courier: string;
  awb: string;
  pincode: string;
  items: string;
  total: number;
}

export interface EnrichedOrder extends OrderRecord {
  ageDays: number;
  isDelayedShipment: boolean;
  isMatchedOrder: boolean;
}

export interface SupportTicket {
  ticket_id: string;
  customer_phone: string;
  created_at: string;
  channel: string;
  message: string;
  status: TicketStatus;
}

export interface TicketDraftRecord {
  ticket_id: string;
  draft_text: string;
  updated_at: string;
  deliveryState: "draft_only";
}

export interface EnrichedOpenTicket extends SupportTicket {
  customerName: string;
  openTicketCountForCustomer: number;
  hasMultipleOpenTickets: boolean;
  latestOrder: EnrichedOrder | null;
  hasDelayedLatestOrder: boolean;
  hasAnyDelayedOrder: boolean;
  totalOrdersForCustomer: number;
  suggestedReply: string;
  savedDraft: TicketDraftRecord | null;
  activeReplyText: string;
  deliveryState: "draft_only";
}

export interface OrderSearchResponse {
  query: string;
  requestedMode: SearchMode;
  detectedMode: Exclude<SearchMode, "auto">;
  referenceDate: string;
  found: boolean;
  matchedOrderId: string | null;
  customer: {
    customer_phone: string;
    customer_name: string;
    totalOrders: number;
    openTicketCount: number;
    hasMultipleOpenTickets: boolean;
    delayedOrderCount: number;
  } | null;
  orders: EnrichedOrder[];
  openTickets: SupportTicket[];
  shipmentAgeNote: string;
}

export interface SqliteIndexDiagnostics {
  engine: string;
  dbPath: string;
  orderCount: number;
  ticketCount: number;
  openTicketCount: number;
  indexes: { name: string; table: string; sql: string }[];
  queryPlans: {
    phoneLookup: string[];
    orderIdLookup: string[];
    awbLookup: string[];
  };
}

export type CsvValidationErrorCode =
  | "MISSING_FILE"
  | "INVALID_HEADERS"
  | "DUPLICATE_ID"
  | "MISSING_REQUIRED_FIELD"
  | "INVALID_STATUS"
  | "INVALID_TOTAL"
  | "MISSING_ORIGINAL_RECORD"
  | "LOW_ROW_COUNT";

export interface CsvValidationError {
  file: "orders.csv" | "tickets.csv";
  row?: number;
  code: CsvValidationErrorCode;
  message: string;
}

export interface PartCDataValidationReport {
  valid: boolean;
  referenceDate: string;
  orderCount: number;
  ticketCount: number;
  openTicketCount: number;
  statusCounts: Record<OrderStatus, number>;
  uniqueCustomerCount: number;
  customersWithMultipleOrders: number;
  customersWithMultipleOpenTickets: number;
  delayedShippedOrderCount: number;
  shipmentAgeNote: string;
  errors: CsvValidationError[];
}
