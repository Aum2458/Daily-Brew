import type { EnrichedOrder, SupportTicket } from "./types.ts";

/**
 * Generates an editable, status-specific suggested reply for support agents.
 * Covers all four order statuses: packed, shipped, delivered, and returned,
 * plus an extra delay apology when a shipped order is older than 7 days.
 *
 * Important: This returns draft text only. It never sends messages automatically.
 */
export function buildSuggestedReply(
  ticket: Pick<SupportTicket, "ticket_id" | "customer_phone" | "channel">,
  latestOrder: EnrichedOrder | null
): string {
  if (!latestOrder) {
    return (
      `Hi there, thanks for reaching out to Daily Brew Support regarding ticket ${ticket.ticket_id}. ` +
      `We could not locate an order linked to phone number ${ticket.customer_phone}. ` +
      `Could you please share your Order ID (for example, DB10231) or the phone number used at checkout so we can check right away?`
    );
  }

  const greetingName = latestOrder.customer_name || "there";
  const orderRef = `${latestOrder.order_id} (${latestOrder.items})`;
  const courierText = latestOrder.courier || "our courier partner";
  const awbText = latestOrder.awb ? `AWB ${latestOrder.awb}` : "tracking details";

  switch (latestOrder.status) {
    case "packed":
      return (
        `Hi ${greetingName}, thanks for contacting Daily Brew! ` +
        `Your latest order ${orderRef} is currently packed at our warehouse and awaiting courier pickup. ` +
        `Orders ship within 1–2 business days and typically deliver in 3–7 business days depending on pincode (${latestOrder.pincode}). ` +
        `We will share your courier and tracking AWB as soon as it is dispatched.`
      );

    case "shipped":
      if (latestOrder.isDelayedShipment) {
        return (
          `Hi ${greetingName}, we are really sorry for the delay with your order ${orderRef}. ` +
          `It was shipped via ${courierText} (${awbText}) and has been in transit for over 7 days (${Math.floor(latestOrder.ageDays)} days since order creation). ` +
          `We are escalating this shipment with ${courierText} on priority for delivery to pincode ${latestOrder.pincode} and will update you shortly with the latest scan or next steps.`
        );
      }
      return (
        `Hi ${greetingName}, thanks for checking in with Daily Brew! ` +
        `Your latest order ${orderRef} has been shipped via ${courierText} with ${awbText} to pincode ${latestOrder.pincode}. ` +
        `Delivery usually takes 3–7 business days depending on your location. Please let us know if you need any help tracking it.`
      );

    case "delivered":
      return (
        `Hi ${greetingName}, thanks for reaching out to Daily Brew! ` +
        `Our records show your latest order ${orderRef} was marked delivered via ${courierText} (${awbText}) to pincode ${latestOrder.pincode}. ` +
        `If you have not received the package, please check with family members, neighbours, or building security first, and reply here if it is still missing so our team can raise a delivery dispute with ${courierText}.`
      );

    case "returned":
      return (
        `Hi ${greetingName}, we checked your latest order ${orderRef} and see that the shipment via ${courierText} (${awbText}) was returned to origin (RTO). ` +
        `We apologize for the inconvenience. Would you prefer a replacement shipment to pincode ${latestOrder.pincode} (please confirm your address) or a refund of ₹${latestOrder.total} to your original payment method?`
      );
  }
}
