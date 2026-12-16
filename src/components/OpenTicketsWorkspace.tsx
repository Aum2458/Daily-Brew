import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, Clock, Copy, RotateCcw, Save } from "lucide-react";
import type { EnrichedOpenTicket, OrderStatus } from "../../orders/types.ts";

type TicketFlagFilter = "all" | "flagged" | "delayed" | "multi_ticket";
type StatusFilter = "all" | OrderStatus;

interface OpenTicketsWorkspaceProps {
  tickets: EnrichedOpenTicket[];
  loading: boolean;
  selectedTicketId: string | null;
  onSelectTicketId: (ticketId: string) => void;
  onInspectCustomerOrders: (phone: string) => void;
  onTicketsUpdated: () => void;
}

function getStatusTextClass(status: OrderStatus | undefined): string {
  switch (status) {
    case "delivered":
      return "text-emerald-800 font-medium";
    case "shipped":
      return "text-amber-800 font-medium";
    case "returned":
      return "text-red-700 font-medium";
    case "packed":
      return "text-stone-800 font-medium";
    default:
      return "text-stone-500";
  }
}

export function OpenTicketsWorkspace({
  tickets,
  loading,
  selectedTicketId,
  onSelectTicketId,
  onInspectCustomerOrders,
  onTicketsUpdated,
}: OpenTicketsWorkspaceProps) {
  const [flagFilter, setFlagFilter] = useState<TicketFlagFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  // Local editable draft text keyed by ticket_id
  const [draftEdits, setDraftEdits] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [copiedTicketId, setCopiedTicketId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const filteredTickets = useMemo(() => {
    return tickets.filter((ticket) => {
      if (flagFilter === "flagged") {
        if (!ticket.hasDelayedLatestOrder && !ticket.hasAnyDelayedOrder && !ticket.hasMultipleOpenTickets) {
          return false;
        }
      } else if (flagFilter === "delayed") {
        if (!ticket.hasDelayedLatestOrder && !ticket.hasAnyDelayedOrder) return false;
      } else if (flagFilter === "multi_ticket") {
        if (!ticket.hasMultipleOpenTickets) return false;
      }

      if (statusFilter !== "all") {
        if (ticket.latestOrder?.status !== statusFilter) return false;
      }
      return true;
    });
  }, [tickets, flagFilter, statusFilter]);

  const activeTicket = useMemo(() => {
    if (selectedTicketId) {
      const exact = tickets.find((t) => t.ticket_id === selectedTicketId);
      if (exact) return exact;
    }
    return filteredTickets[0] ?? tickets[0] ?? null;
  }, [tickets, filteredTickets, selectedTicketId]);

  useEffect(() => {
    if (!selectedTicketId && filteredTickets.length > 0) {
      onSelectTicketId(filteredTickets[0].ticket_id);
    }
  }, [filteredTickets, selectedTicketId, onSelectTicketId]);

  // Clear temporary save feedback when switching tickets
  useEffect(() => {
    setFeedback(null);
  }, [activeTicket?.ticket_id]);

  const currentReplyText = activeTicket
    ? (draftEdits[activeTicket.ticket_id] ?? activeTicket.activeReplyText)
    : "";

  const isDirty = activeTicket
    ? currentReplyText !== activeTicket.activeReplyText
    : false;

  const handleSaveDraft = async () => {
    if (!activeTicket) return;
    if (!currentReplyText.trim()) {
      setFeedback({ type: "error", text: "Reply draft cannot be empty." });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/part-c/tickets/${encodeURIComponent(activeTicket.ticket_id)}/draft`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draftText: currentReplyText }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: json.error ?? "Failed to save draft." });
      } else {
        setDraftEdits((prev) => {
          const next = { ...prev };
          delete next[activeTicket.ticket_id];
          return next;
        });
        setFeedback({
          type: "ok",
          text: "Draft saved in SQLite (not sent to customer). Copy it into WhatsApp or email when ready.",
        });
        onTicketsUpdated();
      }
    } catch {
      setFeedback({ type: "error", text: "Could not reach server to save draft." });
    } finally {
      setSaving(false);
    }
  };

  const handleResetToSuggested = async () => {
    if (!activeTicket) return;
    setSaving(true);
    setFeedback(null);
    try {
      if (activeTicket.savedDraft) {
        await fetch(`/api/part-c/tickets/${encodeURIComponent(activeTicket.ticket_id)}/draft`, {
          method: "DELETE",
        });
      }
      setDraftEdits((prev) => {
        const next = { ...prev };
        delete next[activeTicket.ticket_id];
        return next;
      });
      setFeedback({ type: "ok", text: "Reverted to the status-based suggested template." });
      onTicketsUpdated();
    } catch {
      setFeedback({ type: "error", text: "Could not reset saved draft." });
    } finally {
      setSaving(false);
    }
  };

  const handleCopyReply = async () => {
    if (!activeTicket || !currentReplyText) return;
    try {
      await navigator.clipboard.writeText(currentReplyText);
      setCopiedTicketId(activeTicket.ticket_id);
      setTimeout(() => setCopiedTicketId(null), 1800);
    } catch {
      setFeedback({
        type: "error",
        text: "Clipboard access was blocked. Select the text inside the editor to copy it manually.",
      });
    }
  };

  const flaggedCount = tickets.filter(
    (t) => t.hasDelayedLatestOrder || t.hasAnyDelayedOrder || t.hasMultipleOpenTickets
  ).length;
  const delayedCount = tickets.filter(
    (t) => t.hasDelayedLatestOrder || t.hasAnyDelayedOrder
  ).length;
  const multiTicketCount = tickets.filter((t) => t.hasMultipleOpenTickets).length;

  return (
    <section
      id="open-tickets-section"
      className="bg-white border border-stone-200 rounded-xl overflow-hidden"
    >
      {/* Workspace Header & Filters */}
      <div className="p-5 sm:p-6 border-b border-stone-200 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-stone-900">
              Open Support Tickets &amp; Suggested Replies
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Each open ticket is paired with the customer&apos;s latest order, current status, active flags, and an editable reply draft.
            </p>
          </div>

          {/* Interactive Flag Filters */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-stone-100 rounded-lg self-start">
            {(
              [
                { id: "all", label: `All Open (${tickets.length})` },
                { id: "flagged", label: `Flagged (${flaggedCount})` },
                { id: "delayed", label: `Delayed >7d (${delayedCount})` },
                { id: "multi_ticket", label: `Multi-Ticket (${multiTicketCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFlagFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  flagFilter === tab.id
                    ? "bg-white text-stone-900 shadow-xs"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Latest Order Status Filter */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-stone-500">Latest order status:</span>
          {(["all", "packed", "shipped", "delivered", "returned"] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-2.5 py-1 rounded-md capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === status
                  ? "bg-stone-900 text-white font-medium"
                  : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
              }`}
            >
              {status === "all" ? "All statuses" : status}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split View */}
      {loading && tickets.length === 0 ? (
        <div className="p-6 space-y-3">
          <div className="h-14 bg-stone-100 rounded animate-pulse" />
          <div className="h-14 bg-stone-100 rounded animate-pulse" />
          <div className="h-14 bg-stone-100 rounded animate-pulse" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-stone-200">
          {/* Left Column: Open Ticket Queue */}
          <div className="lg:col-span-5 max-h-[680px] overflow-y-auto divide-y divide-stone-100">
            {filteredTickets.length === 0 ? (
              <div className="p-8 text-center text-xs text-stone-500 space-y-2">
                <p>No open tickets match the selected filters.</p>
                <button
                  type="button"
                  onClick={() => {
                    setFlagFilter("all");
                    setStatusFilter("all");
                  }}
                  className="text-stone-900 underline underline-offset-4 cursor-pointer"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              filteredTickets.map((ticket) => {
                const isSelected = activeTicket?.ticket_id === ticket.ticket_id;
                return (
                  <button
                    key={ticket.ticket_id}
                    type="button"
                    onClick={() => onSelectTicketId(ticket.ticket_id)}
                    className={`w-full text-left px-5 py-4 transition-colors block cursor-pointer ${
                      isSelected ? "bg-stone-100/90" : "hover:bg-stone-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono font-semibold text-stone-900 shrink-0">
                          {ticket.ticket_id}
                        </span>
                        <span className="text-stone-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-medium text-stone-800 truncate">
                          {ticket.customerName}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-stone-500 shrink-0">
                        {ticket.created_at.slice(0, 10)}
                      </span>
                    </div>

                    <p className="text-xs text-stone-600 mt-1.5 line-clamp-2">
                      &ldquo;{ticket.message}&rdquo;
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-stone-500">
                      <span className="capitalize">{ticket.channel}</span>
                      <span aria-hidden="true">·</span>
                      {ticket.latestOrder ? (
                        <span>
                          Latest:{" "}
                          <span className="font-mono text-stone-700">
                            {ticket.latestOrder.order_id}
                          </span>{" "}
                          (
                          <span className={`capitalize ${getStatusTextClass(ticket.latestOrder.status)}`}>
                            {ticket.latestOrder.status}
                          </span>
                          )
                        </span>
                      ) : (
                        <span>No order on file</span>
                      )}
                      {ticket.savedDraft && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-stone-800 font-medium">Draft saved</span>
                        </>
                      )}
                    </div>

                    {/* Explicit Flag Lines */}
                    {(ticket.hasDelayedLatestOrder ||
                      ticket.hasAnyDelayedOrder ||
                      ticket.hasMultipleOpenTickets) && (
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                        {ticket.hasMultipleOpenTickets && (
                          <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            {ticket.openTicketCountForCustomer} open tickets
                          </span>
                        )}
                        {(ticket.hasDelayedLatestOrder || ticket.hasAnyDelayedOrder) && (
                          <span className="inline-flex items-center gap-1 text-amber-800 font-medium">
                            <Clock className="w-3 h-3 shrink-0" />
                            {ticket.hasDelayedLatestOrder
                              ? `Delayed latest order (${Math.floor(ticket.latestOrder?.ageDays ?? 0)}d)`
                              : "Customer has delayed shipment (>7d)"}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Right Column: Ticket Detail + Latest Order + Editable Suggested Reply */}
          <div className="lg:col-span-7 p-5 sm:p-6 space-y-6">
            {!activeTicket ? (
              <div className="py-16 text-center text-sm text-stone-500">
                Select an open ticket from the queue to review the customer&apos;s latest order and edit the suggested reply.
              </div>
            ) : (
              <>
                {/* Ticket Header & Customer Message */}
                <div className="space-y-3 pb-5 border-b border-stone-100">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500">
                      <span className="font-mono text-sm font-semibold text-stone-900">
                        {activeTicket.ticket_id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-sm font-medium text-stone-900">
                        {activeTicket.customerName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-stone-700">
                        {activeTicket.customer_phone}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{activeTicket.channel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {activeTicket.created_at.replace("T", " ")}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onInspectCustomerOrders(activeTicket.customer_phone)}
                      className="text-xs font-medium text-stone-900 underline underline-offset-4 decoration-stone-300 hover:decoration-stone-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Inspect all orders ({activeTicket.totalOrdersForCustomer})
                    </button>
                  </div>

                  {/* Active Flags Warning Strip */}
                  {(activeTicket.hasMultipleOpenTickets ||
                    activeTicket.hasDelayedLatestOrder ||
                    activeTicket.hasAnyDelayedOrder) && (
                    <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 space-y-1 text-xs">
                      {activeTicket.hasMultipleOpenTickets && (
                        <div className="flex items-center gap-2 text-red-800 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Multiple open tickets: this customer currently has{" "}
                            <span className="font-mono tabular-nums">
                              {activeTicket.openTicketCountForCustomer}
                            </span>{" "}
                            open tickets. Review before replying so messages stay consistent.
                          </span>
                        </div>
                      )}
                      {activeTicket.hasDelayedLatestOrder && activeTicket.latestOrder && (
                        <div className="flex items-center gap-2 text-amber-900 font-medium">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Delayed shipment: latest order{" "}
                            <span className="font-mono">{activeTicket.latestOrder.order_id}</span> has
                            been in <span className="font-mono">shipped</span> status for{" "}
                            <span className="font-mono tabular-nums">
                              {activeTicket.latestOrder.ageDays.toFixed(1)} days
                            </span>{" "}
                            (&gt;7 days, undelivered).
                          </span>
                        </div>
                      )}
                      {!activeTicket.hasDelayedLatestOrder && activeTicket.hasAnyDelayedOrder && (
                        <div className="flex items-center gap-2 text-amber-900 font-medium">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Earlier shipment delay: another order for this customer is still in{" "}
                            <span className="font-mono">shipped</span> status past 7 days. Click
                            &ldquo;Inspect all orders&rdquo; to check it.
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="pt-1">
                    <p className="text-xs text-stone-500 mb-1">Customer message</p>
                    <p className="text-sm text-stone-900 leading-relaxed">
                      &ldquo;{activeTicket.message}&rdquo;
                    </p>
                  </div>
                </div>

                {/* Customer's Latest Order Context */}
                <div className="space-y-3 pb-5 border-b border-stone-100">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-stone-900">
                      Customer&apos;s Latest Order
                    </h3>
                    {activeTicket.latestOrder && (
                      <span
                        className={`text-xs capitalize ${getStatusTextClass(activeTicket.latestOrder.status)}`}
                      >
                        Current status: {activeTicket.latestOrder.status}
                      </span>
                    )}
                  </div>

                  {!activeTicket.latestOrder ? (
                    <p className="text-xs text-stone-500">
                      No order found for phone number{" "}
                      <span className="font-mono">{activeTicket.customer_phone}</span>.
                    </p>
                  ) : (
                    <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-xs">
                      <div>
                        <dt className="text-stone-500">Order ID</dt>
                        <dd className="font-mono tabular-nums text-stone-900 mt-0.5">
                          {activeTicket.latestOrder.order_id}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-stone-500">Created (Age)</dt>
                        <dd className="font-mono tabular-nums text-stone-900 mt-0.5">
                          {activeTicket.latestOrder.created_at.slice(0, 10)} (
                          {activeTicket.latestOrder.ageDays.toFixed(1)}d)
                        </dd>
                      </div>
                      <div>
                        <dt className="text-stone-500">Order Total</dt>
                        <dd className="font-mono tabular-nums text-stone-900 mt-0.5">
                          ₹{activeTicket.latestOrder.total}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-stone-500">Courier / AWB</dt>
                        <dd className="font-mono tabular-nums text-stone-900 mt-0.5">
                          {activeTicket.latestOrder.courier
                            ? `${activeTicket.latestOrder.courier} · ${activeTicket.latestOrder.awb}`
                            : "Not yet assigned"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-stone-500">Pincode</dt>
                        <dd className="font-mono tabular-nums text-stone-900 mt-0.5">
                          {activeTicket.latestOrder.pincode}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-stone-500">Items</dt>
                        <dd className="text-stone-900 mt-0.5">
                          {activeTicket.latestOrder.items}
                        </dd>
                      </div>
                    </dl>
                  )}
                </div>

                {/* Suggested & Editable Reply Composer */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="ticket-reply-editor"
                      className="text-sm font-semibold text-stone-900"
                    >
                      Suggested Customer Reply (Editable Draft)
                    </label>
                    <span className="text-xs text-stone-500">
                      {isDirty
                        ? "Unsaved edits · Draft only (not sent)"
                        : activeTicket.savedDraft
                          ? "Saved draft in SQLite · Not sent"
                          : `Template for "${activeTicket.latestOrder?.status ?? "no order"}" · Not sent`}
                    </span>
                  </div>

                  <textarea
                    id="ticket-reply-editor"
                    rows={6}
                    value={currentReplyText}
                    onChange={(e) =>
                      setDraftEdits((prev) => ({
                        ...prev,
                        [activeTicket.ticket_id]: e.target.value,
                      }))
                    }
                    className="w-full p-3.5 text-sm leading-relaxed text-stone-900 bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:bg-white focus:border-stone-400"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={saving || !currentReplyText.trim()}
                        onClick={handleSaveDraft}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-stone-900 text-white rounded-lg hover:bg-stone-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        {saving ? "Saving..." : "Save Draft"}
                      </button>

                      <button
                        type="button"
                        onClick={handleCopyReply}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-stone-300 bg-white text-stone-800 rounded-lg hover:bg-stone-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {copiedTicketId === activeTicket.ticket_id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-700" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy Reply
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={saving || (!activeTicket.savedDraft && !isDirty)}
                        onClick={handleResetToSuggested}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-600 hover:text-stone-900 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset Template
                      </button>
                    </div>

                    <span className="text-[11px] font-mono tabular-nums text-stone-400">
                      {currentReplyText.length} / 2000 chars
                    </span>
                  </div>

                  {feedback && (
                    <p
                      className={`text-xs ${
                        feedback.type === "error" ? "text-red-700" : "text-emerald-800"
                      }`}
                    >
                      {feedback.text}
                    </p>
                  )}

                  <p className="text-xs text-stone-500 pt-1">
                    Draft only: this tool does not send WhatsApp messages or emails automatically. Save your edited draft or copy it into your support channel to reply to the customer.
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
