import React, { useEffect, useState } from "react";
import { AlertTriangle, Clock, Search, X } from "lucide-react";
import type { OrderSearchResponse, SearchMode } from "../../orders/types.ts";

interface OrderLookupPanelProps {
  referenceDate: string;
  externalSearch?: { query: string; mode: SearchMode; nonce: number } | null;
  onSelectTicket?: (ticketId: string) => void;
}

const SEARCH_MODES: { value: SearchMode; label: string; placeholder: string }[] = [
  {
    value: "auto",
    label: "Auto",
    placeholder: "Search by phone (9876500011), order ID (DB10231), or AWB (DL883201)...",
  },
  {
    value: "phone",
    label: "Phone",
    placeholder: "Enter 10-digit customer phone, e.g. 9876500011",
  },
  {
    value: "order_id",
    label: "Order ID",
    placeholder: "Enter order ID, e.g. DB10231",
  },
  {
    value: "awb",
    label: "AWB",
    placeholder: "Enter courier AWB tracking number, e.g. DL883201",
  },
];

const QUICK_LOOKUPS: { label: string; query: string; mode: SearchMode }[] = [
  { label: "Phone: 9876500011 (Asha R)", query: "9876500011", mode: "phone" },
  { label: "Order ID: DB10231 (Delayed >7d)", query: "DB10231", mode: "order_id" },
  { label: "AWB: DL883355 (Returned)", query: "DL883355", mode: "awb" },
  { label: "AWB: BD772110 (Delivered)", query: "BD772110", mode: "awb" },
];

function getStatusColorClass(status: string): string {
  switch (status) {
    case "delivered":
      return "text-emerald-800 font-medium";
    case "shipped":
      return "text-amber-800 font-medium";
    case "returned":
      return "text-red-700 font-medium";
    default:
      return "text-stone-700 font-medium";
  }
}

export function OrderLookupPanel({
  referenceDate,
  externalSearch,
  onSelectTicket,
}: OrderLookupPanelProps) {
  const [query, setQuery] = useState("9876500011");
  const [mode, setMode] = useState<SearchMode>("auto");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OrderSearchResponse | null>(null);

  const runSearch = async (targetQuery: string, targetMode: SearchMode, refDate: string) => {
    const cleaned = targetQuery.trim();
    if (!cleaned) {
      setError("Enter a customer phone number, order ID, or AWB to search.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        q: cleaned,
        mode: targetMode,
        referenceDate: refDate,
      });
      const res = await fetch(`/api/part-c/search?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Search failed.");
        setResult(null);
      } else {
        setResult(json as OrderSearchResponse);
      }
    } catch {
      setError("Could not reach the order search service.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  // Run initial lookup for Asha R (starter customer with 2 orders including delayed DB10231)
  useEffect(() => {
    void runSearch(query, mode, referenceDate);
    // Re-run whenever referenceDate changes if a search was already displayed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [referenceDate]);

  // Respond when user clicks "Inspect all orders" from a ticket or delayed-orders table
  useEffect(() => {
    if (!externalSearch) return;
    setQuery(externalSearch.query);
    setMode(externalSearch.mode);
    void runSearch(externalSearch.query, externalSearch.mode, referenceDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalSearch?.nonce]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(query, mode, referenceDate);
  };

  const activeModeMeta =
    SEARCH_MODES.find((m) => m.value === mode) ?? SEARCH_MODES[0];

  return (
    <section
      id="order-lookup-section"
      className="bg-white border border-stone-200 rounded-xl overflow-hidden"
    >
      <div className="p-5 sm:p-6 border-b border-stone-100 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-stone-900">
              Customer &amp; Order Lookup
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Look up by phone number, order ID, or AWB to view all of that customer&apos;s orders, newest first.
            </p>
          </div>

          {/* Interactive Search Mode Segmented Control */}
          <div
            className="inline-flex items-center gap-1 p-1 bg-stone-100 rounded-lg self-start"
            role="group"
            aria-label="Search field"
          >
            {SEARCH_MODES.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setMode(item.value)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === item.value
                    ? "bg-white text-stone-900 shadow-xs"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Search Form */}
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={activeModeMeta.placeholder}
              aria-label="Search orders by phone, order ID, or AWB"
              className="w-full pl-10 pr-9 py-2.5 text-sm font-mono bg-stone-50 border border-stone-200 rounded-lg text-stone-900 placeholder:text-stone-400 placeholder:font-sans focus:outline-none focus:bg-white focus:border-stone-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setResult(null);
                  setError(null);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 text-sm font-medium bg-stone-900 text-white rounded-lg hover:bg-stone-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? "Searching..." : "Search Orders"}
          </button>
        </form>

        {/* Quick example lookups */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-stone-500">
          <span>Quick examples:</span>
          {QUICK_LOOKUPS.map((ex) => (
            <button
              key={ex.query}
              type="button"
              onClick={() => {
                setQuery(ex.query);
                setMode(ex.mode);
                void runSearch(ex.query, ex.mode, referenceDate);
              }}
              className="text-stone-700 hover:text-stone-950 underline underline-offset-4 decoration-stone-300 hover:decoration-stone-600 transition-colors whitespace-nowrap cursor-pointer"
            >
              {ex.label}
            </button>
          ))}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="px-6 py-4 text-sm text-red-700 bg-red-50/60 border-b border-red-100">
          {error}
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !result && (
        <div className="p-6 space-y-3">
          <div className="h-5 w-48 bg-stone-100 rounded animate-pulse" />
          <div className="h-10 w-full bg-stone-100 rounded animate-pulse" />
          <div className="h-10 w-full bg-stone-100 rounded animate-pulse" />
        </div>
      )}

      {/* Empty / Not Found State */}
      {!loading && result && !result.found && (
        <div className="px-6 py-10 text-center space-y-1.5">
          <p className="text-sm font-medium text-stone-900">
            No matching customer or order found for{" "}
            <span className="font-mono">{result.query}</span>
          </p>
          <p className="text-xs text-stone-500">
            Checked indexed SQLite column ({result.detectedMode}). Try a 10-digit phone number, Order ID (DB...), or courier AWB.
          </p>
        </div>
      )}

      {/* Matched Customer & Newest-First Orders */}
      {result && result.found && result.customer && (
        <div>
          {/* Customer Profile & Flag Summary Bar */}
          <div className="px-5 sm:px-6 py-4 bg-stone-50/70 border-b border-stone-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="text-base font-semibold text-stone-900">
                  {result.customer.customer_name}
                </span>
                <span className="text-stone-300" aria-hidden="true">
                  ·
                </span>
                <span className="text-sm font-mono tabular-nums text-stone-700">
                  {result.customer.customer_phone}
                </span>
                <span className="text-stone-300" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs text-stone-600 tabular-nums">
                  {result.customer.totalOrders} order{result.customer.totalOrders === 1 ? "" : "s"} (newest first)
                </span>
                {result.matchedOrderId && (
                  <>
                    <span className="text-stone-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-stone-600">
                      Matched via <span className="font-mono text-stone-900">{result.matchedOrderId}</span>
                    </span>
                  </>
                )}
              </div>

              {/* Explicit Flags Row */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                {result.customer.hasMultipleOpenTickets ? (
                  <span className="inline-flex items-center gap-1.5 text-red-700 font-medium">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    Flag: {result.customer.openTicketCount} open support tickets
                  </span>
                ) : (
                  <span className="text-stone-500 tabular-nums">
                    {result.customer.openTicketCount} open ticket
                    {result.customer.openTicketCount === 1 ? "" : "s"}
                  </span>
                )}

                {result.customer.delayedOrderCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 text-amber-800 font-medium">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    Flag: {result.customer.delayedOrderCount} delayed shipment
                    {result.customer.delayedOrderCount === 1 ? "" : "s"} (&gt;7 days, undelivered)
                  </span>
                )}
              </div>
            </div>

            {result.openTickets.length > 0 && onSelectTicket && (
              <div className="flex flex-wrap items-center gap-3 text-xs shrink-0">
                {result.openTickets.map((t) => (
                  <button
                    key={t.ticket_id}
                    type="button"
                    onClick={() => onSelectTicket(t.ticket_id)}
                    className="px-3 py-1.5 border border-stone-300 bg-white rounded-md text-stone-800 hover:bg-stone-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open Ticket {t.ticket_id}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Customer Orders Table (Newest First) */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white text-xs text-stone-500 border-b border-stone-200">
                <tr>
                  <th className="py-2.5 px-5 font-medium whitespace-nowrap">Order ID</th>
                  <th className="py-2.5 px-4 font-medium whitespace-nowrap">Created (Age)</th>
                  <th className="py-2.5 px-4 font-medium whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-4 font-medium whitespace-nowrap">Courier / AWB</th>
                  <th className="py-2.5 px-4 font-medium">Items</th>
                  <th className="py-2.5 px-4 font-medium whitespace-nowrap">Pincode</th>
                  <th className="py-2.5 px-4 font-medium text-right whitespace-nowrap">Total</th>
                  <th className="py-2.5 px-5 font-medium whitespace-nowrap">Delay Flag</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-xs">
                {result.orders.map((order, idx) => (
                  <tr
                    key={order.order_id}
                    className={
                      order.isDelayedShipment
                        ? "bg-amber-50/40 hover:bg-amber-50/70"
                        : order.isMatchedOrder
                          ? "bg-stone-50 hover:bg-stone-100/70"
                          : "hover:bg-stone-50/70"
                    }
                  >
                    <td className="py-3 px-5 font-mono tabular-nums text-stone-900 whitespace-nowrap">
                      <span>{order.order_id}</span>
                      {idx === 0 && (
                        <span className="ml-2 font-sans text-[11px] text-stone-500">Latest</span>
                      )}
                      {order.isMatchedOrder && (
                        <span className="ml-2 font-sans text-[11px] text-stone-900 underline underline-offset-2">
                          Match
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-stone-600 whitespace-nowrap">
                      <div>{order.created_at.replace("T", " ")}</div>
                      <div className="text-[11px] text-stone-400">
                        {order.ageDays >= 0 ? `${order.ageDays.toFixed(1)}d ago` : "Future ref"}
                      </div>
                    </td>
                    <td className={`py-3 px-4 capitalize whitespace-nowrap ${getStatusColorClass(order.status)}`}>
                      {order.status}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-stone-600 whitespace-nowrap">
                      {order.courier ? `${order.courier} · ${order.awb}` : "Awaiting dispatch"}
                    </td>
                    <td className="py-3 px-4 text-stone-800 max-w-xs truncate" title={order.items}>
                      {order.items}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-stone-600 whitespace-nowrap">
                      {order.pincode}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-stone-900 whitespace-nowrap">
                      ₹{order.total}
                    </td>
                    <td className="py-3 px-5 whitespace-nowrap">
                      {order.isDelayedShipment ? (
                        <span className="inline-flex items-center gap-1.5 text-amber-800 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          Shipped &gt;7d ({Math.floor(order.ageDays)}d)
                        </span>
                      ) : (
                        <span className="text-stone-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
