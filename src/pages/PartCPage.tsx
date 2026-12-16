import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Database, Search, X } from "lucide-react";
import type {
  EnrichedOpenTicket,
  EnrichedOrder,
  PartCDataValidationReport,
  SearchMode,
  SqliteIndexDiagnostics,
} from "../../orders/types.ts";
import { OpenTicketsWorkspace } from "../components/OpenTicketsWorkspace.tsx";
import { OrderLookupPanel } from "../components/OrderLookupPanel.tsx";

const DEFAULT_REF_DATE_INPUT = "2026-11-28";

interface PartCSummaryResponse {
  orderCount: number;
  ticketCount: number;
  validation: PartCDataValidationReport;
  sqlite: { supported: boolean; engine: string };
  indexDiagnostics: SqliteIndexDiagnostics;
  defaultReferenceDate: string;
}

interface OpenTicketsResponse {
  referenceDate: string;
  totalOpen: number;
  delayedLatestCount: number;
  multiTicketCustomerCount: number;
  flaggedCount: number;
  shipmentAgeNote: string;
  tickets: EnrichedOpenTicket[];
}

interface DelayedOrdersResponse {
  referenceDate: string;
  totalDelayed?: number;
  count: number;
  orders: EnrichedOrder[];
}

type PartCView = "all" | "search" | "tickets" | "delayed";

interface PartCPageProps {
  activeView?: PartCView;
  onViewChange?: (view: PartCView) => void;
}

export function PartCPage({ activeView: controlledView, onViewChange }: PartCPageProps = {}) {
  const [internalView, setInternalView] = useState<PartCView>(controlledView ?? "all");
  const activeView = controlledView ?? internalView;

  const selectView = (view: PartCView) => {
    setInternalView(view);
    onViewChange?.(view);
    if (view === "delayed") {
      setShowDelayedList(true);
    }
  };

  const [referenceDateInput, setReferenceDateInput] = useState(DEFAULT_REF_DATE_INPUT);
  const [summary, setSummary] = useState<PartCSummaryResponse | null>(null);
  const [ticketsData, setTicketsData] = useState<OpenTicketsResponse | null>(null);
  const [delayedData, setDelayedData] = useState<DelayedOrdersResponse | null>(null);
  const [delayedFilter, setDelayedFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedTicketId, setSelectedTicketId] = useState<string | null>("T501");
  const [externalSearch, setExternalSearch] = useState<{
    query: string;
    mode: SearchMode;
    nonce: number;
  } | null>(null);
  const [showDelayedList, setShowDelayedList] = useState(controlledView === "delayed");

  const filteredDelayedOrders = useMemo(() => {
    const orders = delayedData?.orders ?? [];
    const term = delayedFilter.trim().toLowerCase();
    if (!term) return orders;
    return orders.filter((order) =>
      `${order.order_id} ${order.customer_name} ${order.customer_phone} ${order.courier} ${order.awb}`
        .toLowerCase()
        .includes(term)
    );
  }, [delayedData, delayedFilter]);

  useEffect(() => {
    if (controlledView === "delayed") {
      setShowDelayedList(true);
    }
  }, [controlledView]);

  const referenceDateParam = `${referenceDateInput}T12:00:00`;

  const loadWorkspaceData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ referenceDate: referenceDateParam }).toString();
      const [summaryRes, ticketsRes, delayedRes] = await Promise.all([
        fetch(`/api/part-c/summary?${qs}`),
        fetch(`/api/part-c/tickets?${qs}`),
        fetch(`/api/part-c/delayed?${qs}`),
      ]);

      if (!summaryRes.ok || !ticketsRes.ok || !delayedRes.ok) {
        throw new Error("Failed to load Part C workspace data.");
      }

      const [summaryJson, ticketsJson, delayedJson] = await Promise.all([
        summaryRes.json() as Promise<PartCSummaryResponse>,
        ticketsRes.json() as Promise<OpenTicketsResponse>,
        delayedRes.json() as Promise<DelayedOrdersResponse>,
      ]);

      setSummary(summaryJson);
      setTicketsData(ticketsJson);
      setDelayedData(delayedJson);
    } catch {
      setError("Could not load Part C orders and support tickets.");
    } finally {
      setLoading(false);
    }
  }, [referenceDateParam]);

  useEffect(() => {
    void loadWorkspaceData();
  }, [loadWorkspaceData]);

  const handleInspectCustomerOrders = (phone: string) => {
    if (activeView === "tickets" || activeView === "delayed") {
      selectView("all");
    }
    setExternalSearch({ query: phone, mode: "phone", nonce: Date.now() });
    setTimeout(() => {
      const el = document.getElementById("order-lookup-section");
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  };

  const handleJumpToTicket = (ticketId: string) => {
    if (activeView === "search" || activeView === "delayed") {
      selectView("all");
    }
    setSelectedTicketId(ticketId);
    setTimeout(() => {
      const el = document.getElementById("open-tickets-section");
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Page Header & Configurable Reference Date */}
      <header className="space-y-4 border-b border-[#e5dccd] pb-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#9a5219]">
              Part C · Internal Support Operations
            </p>
            <h1
              className="text-2xl sm:text-3xl font-semibold text-[#132238]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Order Tracking &amp; Support Tool
            </h1>
            <p className="text-sm text-[#57493f] max-w-2xl">
              Indexed SQLite search over 1,004 customer orders and 30 support tickets (preserving original starter records{" "}
              <span className="font-mono">DB10231–DB10234</span> and{" "}
              <span className="font-mono">T501–T502</span>).
            </p>
          </div>

          {/* Reference Date Selector for Testing >7 Day Delay Flag */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs shrink-0">
            <label htmlFor="part-c-ref-date" className="text-[#57493f] whitespace-nowrap">
              Reference date (&gt;7d check):
            </label>
            <input
              id="part-c-ref-date"
              type="date"
              value={referenceDateInput}
              onChange={(e) => {
                if (e.target.value) setReferenceDateInput(e.target.value);
              }}
              className="px-2.5 py-1.5 font-mono text-xs bg-white border border-[#d6c7b2] rounded-md text-[#132238] focus:outline-none focus:border-[#9a5219]"
            />
            {referenceDateInput !== DEFAULT_REF_DATE_INPUT && (
              <button
                type="button"
                onClick={() => setReferenceDateInput(DEFAULT_REF_DATE_INPUT)}
                className="text-[#3b2314] hover:text-[#132238] underline underline-offset-4 whitespace-nowrap cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Interactive Focus View Tabs: All / Order Search / Open Tickets / Delayed Orders */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#f3ece0] rounded-lg w-fit">
          {(
            [
              { id: "all", label: "All Support Tools" },
              { id: "search", label: "Order Search" },
              { id: "tickets", label: `Open Tickets (${ticketsData?.totalOpen ?? 0})` },
              {
                id: "delayed",
                label: `Delayed Orders (${summary?.validation.delayedShippedOrderCount ?? 0})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => selectView(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                activeView === tab.id
                  ? "bg-white text-[#132238] shadow-xs"
                  : "text-[#6b5b4e] hover:text-[#132238]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {error && (
        <div className="p-4 rounded-xl border border-red-200 bg-red-50/70 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* 4-Column Operational Summary Strip */}
      {summary && ticketsData && (
        <section
          aria-label="Support operations overview"
          className="grid grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-1">
            <p className="text-xs text-stone-500">Indexed Orders (SQLite)</p>
            <p className="text-2xl font-mono tabular-nums font-semibold text-stone-900">
              {summary.indexDiagnostics.orderCount.toLocaleString()}
            </p>
            <p className="text-[11px] text-stone-500 tabular-nums">
              {summary.validation.uniqueCustomerCount} customers · {summary.validation.customersWithMultipleOrders} repeat
            </p>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-1">
            <p className="text-xs text-stone-500">Open Support Tickets</p>
            <p className="text-2xl font-mono tabular-nums font-semibold text-stone-900">
              {ticketsData.totalOpen}
            </p>
            <p className="text-[11px] text-stone-500 tabular-nums">
              {ticketsData.flaggedCount} flagged · {summary.ticketCount} total tickets
            </p>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-1">
            <p className="text-xs text-stone-500">Delayed Shipments (&gt;7d)</p>
            <p className="text-2xl font-mono tabular-nums font-semibold text-amber-800">
              {summary.validation.delayedShippedOrderCount}
            </p>
            <button
              type="button"
              onClick={() => setShowDelayedList((prev) => !prev)}
              className="text-[11px] text-amber-900 underline underline-offset-4 hover:text-stone-900 cursor-pointer"
            >
              {showDelayedList ? "Hide delayed shipments" : "Review delayed shipments"}
            </button>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-1">
            <p className="text-xs text-stone-500">Multi-Open-Ticket Customers</p>
            <p className="text-2xl font-mono tabular-nums font-semibold text-red-700">
              {ticketsData.multiTicketCustomerCount}
            </p>
            <p className="text-[11px] text-stone-500">
              Customers with &gt;1 open ticket
            </p>
          </div>
        </section>
      )}

      {/* Delayed Shipments Watchlist (Always visible on Delayed tab, toggleable on All tab) */}
      {(activeView === "delayed" || (activeView === "all" && showDelayedList)) && delayedData && (
        <section className="bg-white border border-[#e5dccd] rounded-xl overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-800 shrink-0" />
              <h2 className="text-sm font-semibold text-[#132238]">
                Delayed Shipments Watchlist ({delayedData.totalDelayed ?? delayedData.count} orders shipped &gt;7 days ago, still undelivered)
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:flex-none sm:w-64">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={delayedFilter}
                  onChange={(e) => setDelayedFilter(e.target.value)}
                  placeholder="Filter by order ID, name, phone, AWB..."
                  aria-label="Filter delayed shipments"
                  className="w-full pl-8 pr-7 py-1.5 text-xs bg-[#faf6ef]/60 border border-[#d6c7b2] rounded-md text-[#132238] placeholder:text-stone-400 focus:outline-none focus:border-[#9a5219]"
                />
                {delayedFilter && (
                  <button
                    type="button"
                    onClick={() => setDelayedFilter("")}
                    aria-label="Clear delayed orders filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <span className="text-xs text-stone-500 font-mono tabular-nums whitespace-nowrap">
                Showing {filteredDelayedOrders.length} of {delayedData.orders.length}
              </span>

              {activeView === "all" && (
                <button
                  type="button"
                  onClick={() => setShowDelayedList(false)}
                  className="text-xs text-stone-500 hover:text-stone-900 whitespace-nowrap cursor-pointer"
                >
                  Close
                </button>
              )}
            </div>
          </div>

          {delayedData.orders.length === 0 ? (
            <p className="p-6 text-xs text-stone-500">
              No shipped orders exceed 7 days relative to {referenceDateInput}.
            </p>
          ) : filteredDelayedOrders.length === 0 ? (
            <div className="p-6 text-xs text-stone-500 flex flex-wrap items-center justify-between gap-2">
              <span>No delayed orders match &ldquo;{delayedFilter.trim()}&rdquo;.</span>
              <button
                type="button"
                onClick={() => setDelayedFilter("")}
                className="text-[#3b2314] underline underline-offset-4 hover:text-[#132238] cursor-pointer"
              >
                Clear filter
              </button>
            </div>
          ) : (
            <div
              className={`overflow-x-auto overflow-y-auto ${
                activeView === "delayed" ? "max-h-[540px]" : "max-h-72"
              }`}
            >
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-50 text-stone-500 border-b border-stone-200 sticky top-0">
                  <tr>
                    <th className="py-2.5 px-5 font-medium">Order ID</th>
                    <th className="py-2.5 px-4 font-medium">Customer</th>
                    <th className="py-2.5 px-4 font-medium">Phone</th>
                    <th className="py-2.5 px-4 font-medium">Created</th>
                    <th className="py-2.5 px-4 font-medium">Age</th>
                    <th className="py-2.5 px-4 font-medium">Courier / AWB</th>
                    <th className="py-2.5 px-5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredDelayedOrders.map((order) => (
                    <tr key={order.order_id} className="hover:bg-stone-50/70">
                      <td className="py-2.5 px-5 font-mono text-stone-900">{order.order_id}</td>
                      <td className="py-2.5 px-4 text-stone-800">{order.customer_name}</td>
                      <td className="py-2.5 px-4 font-mono text-stone-600">{order.customer_phone}</td>
                      <td className="py-2.5 px-4 font-mono text-stone-500">
                        {order.created_at.slice(0, 10)}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-amber-800 font-medium">
                        {order.ageDays.toFixed(1)}d
                      </td>
                      <td className="py-2.5 px-4 font-mono text-stone-600">
                        {order.courier} · {order.awb}
                      </td>
                      <td className="py-2.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => handleInspectCustomerOrders(order.customer_phone)}
                          className="text-[#3b2314] underline underline-offset-4 hover:text-[#132238] whitespace-nowrap cursor-pointer"
                        >
                          Inspect customer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Primary Section 1: Customer & Order Lookup */}
      {(activeView === "all" || activeView === "search") && (
        <OrderLookupPanel
          referenceDate={referenceDateParam}
          externalSearch={externalSearch}
          onSelectTicket={handleJumpToTicket}
        />
      )}

      {/* Primary Section 2: Open Support Tickets & Editable Reply Drafts */}
      {(activeView === "all" || activeView === "tickets") && (
        <OpenTicketsWorkspace
          tickets={ticketsData?.tickets ?? []}
          loading={loading}
          selectedTicketId={selectedTicketId}
          onSelectTicketId={setSelectedTicketId}
          onInspectCustomerOrders={handleInspectCustomerOrders}
          onTicketsUpdated={() => {
            void loadWorkspaceData();
          }}
        />
      )}

      {/* Architecture, SQLite Index Proof & Shipment Age Approximation Note */}
      {summary && (
        <section className="bg-white border border-stone-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-stone-100">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-stone-700 shrink-0" />
              <h2 className="text-sm font-semibold text-stone-900">
                SQLite Indexing, Data Validation &amp; 100,000-Order Scaling
              </h2>
            </div>
            <div className="flex items-center gap-2 text-xs">
              {summary.validation.valid ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
              )}
              <span className="text-stone-600">
                {summary.validation.valid
                  ? "CSV integrity verified · synced to SQLite"
                  : `${summary.validation.errors.length} CSV validation issue(s)`}
              </span>
              <span className="text-stone-300" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-stone-500">{summary.indexDiagnostics.engine}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            <div className="space-y-2.5">
              <h3 className="font-semibold text-stone-900">
                Verified SQLite Query Plans (Parameterized Queries)
              </h3>
              <dl className="space-y-2 font-mono text-[11px] text-stone-700">
                <div>
                  <dt className="font-sans text-stone-500">Phone lookup (newest first):</dt>
                  <dd className="mt-0.5 text-stone-800">
                    {summary.indexDiagnostics.queryPlans.phoneLookup.join(" → ")}
                  </dd>
                </div>
                <div>
                  <dt className="font-sans text-stone-500">Order ID lookup:</dt>
                  <dd className="mt-0.5 text-stone-800">
                    {summary.indexDiagnostics.queryPlans.orderIdLookup.join(" → ")}
                  </dd>
                </div>
                <div>
                  <dt className="font-sans text-stone-500">AWB tracking lookup:</dt>
                  <dd className="mt-0.5 text-stone-800">
                    {summary.indexDiagnostics.queryPlans.awbLookup.join(" → ")}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="space-y-2.5 text-stone-600 leading-relaxed">
              <h3 className="font-semibold text-stone-900">
                How Searching Scales to 100,000 (1 Lakh) Orders
              </h3>
              <p>
                Scanning a CSV line-by-line is <span className="font-mono text-stone-800">O(N)</span>{" "}
                and slows down linearly as rows grow. Here, orders are indexed in SQLite using B-tree
                indexes on <span className="font-mono text-stone-800">order_id</span> (primary key),{" "}
                <span className="font-mono text-stone-800">awb</span>, and a composite index on{" "}
                <span className="font-mono text-stone-800">(customer_phone, created_at DESC)</span>.
              </p>
              <p>
                With 100,000 orders, each B-tree lookup takes{" "}
                <span className="font-mono text-stone-800">O(log N)</span> (~17 comparisons, under
                1 ms), and the composite index returns a customer&apos;s orders already sorted newest
                first with no extra sort step.
              </p>
            </div>
          </div>

          <p className="text-xs text-stone-500 pt-3 border-t border-stone-100">
            {summary.validation.shipmentAgeNote}
          </p>
        </section>
      )}
    </main>
  );
}
