# Session 04 – Part C Order Data and Tracking Tool

**Tool:** Google AI Studio Build mode (Gemini 4 Neon)  
**Record type:** Curated session log compiled from the actual conversation history supplied by the project owner. It is not an unedited platform export.

## User prompt – Generate order and ticket data

> Start Part C. Read the original `orders.csv` and `tickets.csv` examples in the assignment. Preserve all four original order records and both original tickets. Create a reproducible TypeScript generator for approximately 1,000 additional fictional orders using the required fields: order ID, customer phone, customer name, created date, status, courier, AWB, pincode, items and total. Include all four statuses, repeat customers, multiple open tickets and old shipped orders for delay testing. Use a fixed seed and configurable reference date. Validate headers, IDs, required fields, statuses and row counts. The supplied data has no `shipped_at` column, so document any use of `created_at` as a proxy.

## Gemini response – Data generation

Gemini reported preserving the four original starter orders and two original tickets, generating 1,000 additional fictional orders (1,004 total), and creating 28 additional fictional support tickets (30 total). It reported a fixed seed, repeat customers, multiple-open-ticket cases and old shipped orders for testing.

Gemini explicitly documented that the supplied format has no separate `shipped_at` field. The implementation uses `created_at` as an approximation for shipment age, with a configurable reference date defaulting to `2026-11-28T12:00:00` in the reported implementation.

## User prompt – Order tracking tool

> Build the complete Part C tool using the actual order and ticket data. Search by customer phone, order ID and AWB; show all matching customer orders newest first; display open support tickets and the customer's latest order; generate editable suggested replies for packed, shipped, delivered and returned statuses; flag orders shipped more than seven days ago and not delivered; flag customers with more than one open ticket. Use SQLite if reliable in the Node.js runtime, parameterized database operations and indexes. Explain scaling to 100,000 orders and create tests for every feature.

## Gemini response – Order tracking implementation

Gemini reported:
- A seeded order/ticket generator and CSV validator.
- SQLite indexed storage and suggested reply templates.
- Parameterized search and ticket APIs.
- An interactive Order Tracking and Support Tickets interface.
- Draft-only suggested replies, with no false claim that messages were sent.
- An explanation of database indexes and 100,000-order scaling in the project documentation.

A later remediation session reported that the delayed-orders endpoint was changed from a fixed 50-row cap to returning all 66 delayed shipments by default, with optional search and limit parameters.

## Important limitation to retain in documentation

The original order data does not contain a separate shipment timestamp. Any delay calculation that uses `created_at` is an explicitly documented approximation, not an actual shipped timestamp.
