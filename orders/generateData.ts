import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_REFERENCE_DATE, SHIPMENT_AGE_APPROXIMATION_NOTE } from "./delayDetector.ts";
import type { OrderRecord, OrderStatus, SupportTicket } from "./types.ts";

export const DEFAULT_RANDOM_SEED = 20261126;
export const DEFAULT_EXTRA_ORDER_COUNT = 1000;
export const DEFAULT_EXTRA_TICKET_COUNT = 28;

export const ORDER_HEADERS = [
  "order_id",
  "customer_phone",
  "customer_name",
  "created_at",
  "status",
  "courier",
  "awb",
  "pincode",
  "items",
  "total",
] as const;

export const TICKET_HEADERS = [
  "ticket_id",
  "customer_phone",
  "created_at",
  "channel",
  "message",
  "status",
] as const;

/**
 * Exact 4 original starter orders preserved verbatim from Page 6 of the assignment PDF.
 */
export const ORIGINAL_ORDERS: readonly OrderRecord[] = [
  {
    order_id: "DB10231",
    customer_phone: "9876500011",
    customer_name: "Asha R",
    created_at: "2026-11-20T10:12:00",
    status: "shipped",
    courier: "Delhivery",
    awb: "DL883201",
    pincode: "560034",
    items: "Cold Brew 6-pack x1",
    total: 540,
  },
  {
    order_id: "DB10232",
    customer_phone: "9876500022",
    customer_name: "Rohit K",
    created_at: "2026-11-21T14:40:00",
    status: "delivered",
    courier: "BlueDart",
    awb: "BD772110",
    pincode: "400050",
    items: "Beans 250g x2",
    total: 798,
  },
  {
    order_id: "DB10233",
    customer_phone: "9876500011",
    customer_name: "Asha R",
    created_at: "2026-11-25T09:05:00",
    status: "packed",
    courier: "",
    awb: "",
    pincode: "560034",
    items: "Instant Coffee x3",
    total: 747,
  },
  {
    order_id: "DB10234",
    customer_phone: "9876500033",
    customer_name: "Meera S",
    created_at: "2026-11-18T18:22:00",
    status: "returned",
    courier: "Delhivery",
    awb: "DL883355",
    pincode: "110017",
    items: "Cold Brew 6-pack x1",
    total: 540,
  },
];

/**
 * Exact 2 original starter tickets preserved verbatim from Page 6 of the assignment PDF.
 */
export const ORIGINAL_TICKETS: readonly SupportTicket[] = [
  {
    ticket_id: "T501",
    customer_phone: "9876500011",
    created_at: "2026-11-26T11:00:00",
    channel: "whatsapp",
    message: "where is my order??",
    status: "open",
  },
  {
    ticket_id: "T502",
    customer_phone: "9876500033",
    created_at: "2026-11-26T12:30:00",
    channel: "email",
    message: "I never got my coffee, refund please",
    status: "open",
  },
];

/**
 * Mulberry32 deterministic PRNG so every run with the same seed creates identical CSV files.
 */
function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST_NAMES = [
  "Aarav", "Diya", "Kabir", "Ananya", "Siddharth", "Nisha", "Rohan", "Priya",
  "Arjun", "Kavya", "Vikram", "Sneha", "Dev", "Riya", "Pranav", "Tanvi",
  "Nikhil", "Pooja", "Karthik", "Shreya", "Aditya", "Neha", "Varun", "Isha",
  "Harsh", "Aditi", "Manish", "Ritika", "Suresh", "Lakshmi", "Deepak", "Bhavna",
];

const LAST_INITIALS = [
  "A", "B", "C", "D", "G", "J", "K", "L", "M", "N", "P", "R", "S", "T", "V",
];

const INDIAN_PINCODES = [
  "560034", "560001", "560102", // Bengaluru
  "400050", "400001", "400076", // Mumbai
  "110017", "110001", "110048", // New Delhi
  "500081", "500034",           // Hyderabad
  "600042", "600018",           // Chennai
  "411014", "411004",           // Pune
  "700019", "380015", "302018", "682020", "160017", // Kolkata, Ahmedabad, Jaipur, Kochi, Chandigarh
];

const PRODUCTS = [
  { name: "Cold Brew 6-pack", unitPrice: 540 },
  { name: "Hazelnut Cold Brew 6-pack", unitPrice: 590 },
  { name: "Beans 250g", unitPrice: 399 },
  { name: "Instant Coffee", unitPrice: 249 },
];

const COURIERS = [
  { name: "Delhivery", prefix: "DL" },
  { name: "BlueDart", prefix: "BD" },
  { name: "DTDC", prefix: "DT" },
  { name: "XpressBees", prefix: "XB" },
];

const TICKET_MESSAGES_BY_STATUS: Record<OrderStatus, string[]> = {
  packed: [
    "Hi, my order still shows packed. When will it ship?",
    "Order placed 2 days ago, any dispatch update please?",
  ],
  shipped: [
    "Where is my order? Tracking hasn't moved since last week.",
    "Still waiting for my cold brew delivery, please check AWB.",
    "Order shipped days ago and still not delivered!",
  ],
  delivered: [
    "Tracking says delivered but I didn't receive the parcel at my gate.",
    "Order marked delivered — please confirm who signed for it.",
  ],
  returned: [
    "My parcel was returned to origin without a call, refund or reship please.",
    "Order got returned, when will I get my refund?",
  ],
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatLocalIso(date: Date): string {
  return (
    `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}` +
    `T${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}:${pad2(date.getUTCSeconds())}`
  );
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function ordersToCsv(orders: readonly OrderRecord[]): string {
  const header = ORDER_HEADERS.join(",");
  const rows = orders.map((o) =>
    [
      o.order_id,
      o.customer_phone,
      o.customer_name,
      o.created_at,
      o.status,
      o.courier,
      o.awb,
      o.pincode,
      `"${o.items.replace(/"/g, '""')}"`,
      o.total,
    ].join(",")
  );
  return [header, ...rows, ""].join("\n");
}

export function ticketsToCsv(tickets: readonly SupportTicket[]): string {
  const header = TICKET_HEADERS.join(",");
  const rows = tickets.map((t) =>
    [
      t.ticket_id,
      t.customer_phone,
      t.created_at,
      t.channel,
      `"${t.message.replace(/"/g, '""')}"`,
      t.status,
    ].join(",")
  );
  return [header, ...rows, ""].join("\n");
}

export interface GeneratedDataset {
  orders: OrderRecord[];
  tickets: SupportTicket[];
  ordersCsv: string;
  ticketsCsv: string;
  seed: number;
  referenceDate: string;
  shipmentAgeNote: string;
}

/**
 * Generates a reproducible fictional dataset starting from the 4 original orders
 * and 2 original tickets, adding ~1,000 realistic orders and ~28 realistic tickets.
 */
export function generatePartCDataset(options?: {
  seed?: number;
  extraOrders?: number;
  extraTickets?: number;
  referenceDate?: string;
}): GeneratedDataset {
  const seed = options?.seed ?? DEFAULT_RANDOM_SEED;
  const extraOrders = options?.extraOrders ?? DEFAULT_EXTRA_ORDER_COUNT;
  const extraTickets = options?.extraTickets ?? DEFAULT_EXTRA_TICKET_COUNT;
  const referenceDate = options?.referenceDate ?? DEFAULT_REFERENCE_DATE;

  const rand = createSeededRandom(seed);
  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
  const randInt = (min: number, max: number): number =>
    min + Math.floor(rand() * (max - min + 1));

  const refMs = new Date(`${referenceDate}Z`).getTime();

  // Build pool of ~340 fictional Indian customers so many customers have multiple orders
  const customerPool: { phone: string; name: string; pincode: string }[] = [
    { phone: "9876500011", name: "Asha R", pincode: "560034" },
    { phone: "9876500022", name: "Rohit K", pincode: "400050" },
    { phone: "9876500033", name: "Meera S", pincode: "110017" },
  ];

  const usedPhones = new Set<string>(customerPool.map((c) => c.phone));
  for (let i = 0; i < 340; i++) {
    let phone = "";
    do {
      // Clearly fictional synthetic phone range 987651xxxx - 987659xxxx
      phone = `98765${String(10000 + randInt(0, 89999))}`;
    } while (usedPhones.has(phone));
    usedPhones.add(phone);

    const name = `${pick(FIRST_NAMES)} ${pick(LAST_INITIALS)}`;
    const pincode = pick(INDIAN_PINCODES);
    customerPool.push({ phone, name, pincode });
  }

  const orders: OrderRecord[] = [...ORIGINAL_ORDERS];
  const usedAwbs = new Set<string>(ORIGINAL_ORDERS.map((o) => o.awb).filter(Boolean));
  const awbCounters: Record<string, number> = { DL: 890001, BD: 780001, DT: 660001, XB: 550001 };

  const nextAwb = (prefix: string): string => {
    let candidate = "";
    do {
      candidate = `${prefix}${awbCounters[prefix]++}`;
    } while (usedAwbs.has(candidate));
    usedAwbs.add(candidate);
    return candidate;
  };

  for (let i = 0; i < extraOrders; i++) {
    const orderId = `DB${10235 + i}`;
    const customer = pick(customerPool);

    // Status mix: 18% packed, 28% shipped (with ~25% of shipped >7 days old), 44% delivered, 10% returned
    const roll = rand();
    let status: OrderStatus;
    let daysAgo: number;

    if (roll < 0.18) {
      status = "packed";
      daysAgo = randInt(0, 3);
    } else if (roll < 0.46) {
      status = "shipped";
      // Guarantee a realistic subset of old shipped orders (8-16 days old) for delay-flag testing
      const isOldDelayed = rand() < 0.25;
      daysAgo = isOldDelayed ? randInt(8, 16) : randInt(1, 6);
    } else if (roll < 0.90) {
      status = "delivered";
      daysAgo = randInt(2, 35);
    } else {
      status = "returned";
      daysAgo = randInt(5, 30);
    }

    const offsetMs =
      daysAgo * 24 * 60 * 60 * 1000 +
      randInt(1, 20) * 60 * 60 * 1000 +
      randInt(0, 59) * 60 * 1000;
    const createdAt = formatLocalIso(new Date(refMs - offsetMs));

    const product = pick(PRODUCTS);
    const qty = randInt(1, 3);
    const items = `${product.name} x${qty}`;
    const total = product.unitPrice * qty;

    let courier = "";
    let awb = "";
    if (status !== "packed") {
      const selectedCourier = pick(COURIERS);
      courier = selectedCourier.name;
      awb = nextAwb(selectedCourier.prefix);
    }

    orders.push({
      order_id: orderId,
      customer_phone: customer.phone,
      customer_name: customer.name,
      created_at: createdAt,
      status,
      courier,
      awb,
      pincode: customer.pincode,
      items,
      total,
    });
  }

  // Generate additional realistic support tickets linked to real customers from `orders`
  const tickets: SupportTicket[] = [...ORIGINAL_TICKETS];

  // Collect customers with delayed shipped orders & other statuses to make tickets realistic
  const delayedOrders = orders.filter((o) => {
    if (o.status !== "shipped") return false;
    const ageDays = (refMs - new Date(`${o.created_at}Z`).getTime()) / (1000 * 60 * 60 * 24);
    return ageDays > 7;
  });

  const nonStarterCustomersByStatus = (status: OrderStatus): OrderRecord[] =>
    orders.filter((o) => o.status === status && !["9876500011", "9876500033"].includes(o.customer_phone));

  // Ensure Asha R (9876500011) + 4 additional customers clearly have >1 open ticket
  const multiTicketPhones: { phone: string; status: OrderStatus }[] = [
    { phone: "9876500011", status: "shipped" }, // Second open ticket for Asha R (already has T501)
  ];

  const delayedPool = delayedOrders.filter((o) => o.customer_phone !== "9876500011");
  for (let i = 0; i < Math.min(4, delayedPool.length); i++) {
    multiTicketPhones.push({ phone: delayedPool[i].customer_phone, status: "shipped" });
  }

  let ticketNum = 503;
  const pushTicket = (
    phone: string,
    orderStatus: OrderStatus,
    ticketStatus: "open" | "closed",
    hoursAgo: number
  ) => {
    const channel = rand() < 0.55 ? "whatsapp" : "email";
    const message = pick(TICKET_MESSAGES_BY_STATUS[orderStatus]);
    const createdAt = formatLocalIso(new Date(refMs - hoursAgo * 60 * 60 * 1000));
    tickets.push({
      ticket_id: `T${ticketNum++}`,
      customer_phone: phone,
      created_at: createdAt,
      channel,
      message,
      status: ticketStatus,
    });
  };

  // Add second open ticket for Asha R + pairs of open tickets for 4 delayed-order customers
  pushTicket("9876500011", "packed", "open", 6);
  for (let i = 1; i < multiTicketPhones.length; i++) {
    pushTicket(multiTicketPhones[i].phone, "shipped", "open", 24 + i * 3);
    pushTicket(multiTicketPhones[i].phone, "shipped", "open", 4 + i);
  }

  // Fill remaining tickets across packed, shipped, delivered, and returned orders
  const remaining = Math.max(0, extraTickets - (tickets.length - ORIGINAL_TICKETS.length));
  const packedList = nonStarterCustomersByStatus("packed");
  const shippedList = nonStarterCustomersByStatus("shipped");
  const deliveredList = nonStarterCustomersByStatus("delivered");
  const returnedList = nonStarterCustomersByStatus("returned");
  const buckets = [packedList, shippedList, deliveredList, returnedList];

  for (let i = 0; i < remaining; i++) {
    const bucket = buckets[i % buckets.length];
    const order = bucket.length > 0 ? pick(bucket) : pick(orders);
    const ticketStatus: "open" | "closed" = i < Math.ceil(remaining * 0.72) ? "open" : "closed";
    pushTicket(order.customer_phone, order.status, ticketStatus, randInt(2, 96));
  }

  return {
    orders,
    tickets,
    ordersCsv: ordersToCsv(orders),
    ticketsCsv: ticketsToCsv(tickets),
    seed,
    referenceDate,
    shipmentAgeNote: SHIPMENT_AGE_APPROXIMATION_NOTE,
  };
}

export function writePartCDataset(
  dataDir: string = path.resolve(process.cwd(), "data"),
  options?: { seed?: number; extraOrders?: number; extraTickets?: number; referenceDate?: string }
): GeneratedDataset {
  const dataset = generatePartCDataset(options);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  fs.writeFileSync(path.join(dataDir, "orders.csv"), dataset.ordersCsv, "utf-8");
  fs.writeFileSync(path.join(dataDir, "tickets.csv"), dataset.ticketsCsv, "utf-8");
  return dataset;
}

// Run when invoked directly via `npm run generate:orders`
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const dataset = writePartCDataset();
  console.log(
    `Generated ${dataset.orders.length} orders and ${dataset.tickets.length} tickets ` +
      `(seed=${dataset.seed}, referenceDate=${dataset.referenceDate}).`
  );
  console.log(dataset.shipmentAgeNote);
}
