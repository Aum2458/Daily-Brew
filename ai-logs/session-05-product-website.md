# Session 05 – Part A Product Website and Offer Banner

**Tool:** Google AI Studio Build mode (Gemini 4 Neon)  
**Record type:** Curated session log compiled from the actual conversation history supplied by the project owner. It is not an unedited platform export.

## User prompt – Product page

> Complete Part A. Build a reusable React product page template. Product 1 is Daily Brew Classic Cold Brew, 200 ml × 6 pack, price ₹540 and MRP ₹600. Include three benefits, ingredients, serving instructions, four FAQs and a reviews block. Product 2 is Daily Brew Hazelnut Cold Brew. Create two separate JSON files and use one shared template. Make it professional and responsive at 375px. Do not present fictional sample reviews as real reviews.

## Gemini response – Product page work

Gemini reported generating product photography and creating product JSON files, a product loader and offer-date helper logic. The first progress report showed some product template and automated test tasks as not yet started.

## User prompt – Offer banner

> Implement a separate offer configuration JSON file supporting “Buy 2 get 1 free” and “Flat 15% off with code BREW15”. Include title, description, discount type, coupon code, start date and end date. The banner must show only during the valid period and hide before or after the date range. State the timezone and date-boundary rule. Do not hardcode offer dates into the component. Test upcoming, active and expired states.

## Gemini response – Offer and storefront integration

Gemini reported creating the product configuration and date logic, then connecting Parts A, B and C in one Daily Brew application. The requested pages included a home dashboard, product listing and details, offer banner, Brew Buddy chat, order search, support tickets, delayed orders and evaluation results.

The reported design direction was deep navy, coffee brown, cream and caramel, with responsive desktop and mobile layouts. Gemini later reported using an IST date-controlled offer banner and a shared JSON-driven template for Classic and Hazelnut Cold Brew.

## Follow-up prompt – Combined application

> Connect all three parts into one complete Daily Brew web application. Part A must load product information from JSON; Part B must call the actual improved Brew Buddy backend; Part C must use actual order and ticket data. Show real evaluation metrics, avoid fake dashboard statistics and non-functional buttons, add loading, empty and error states, preserve the existing architecture, and test the pages.

## Note for final review

The reported implementation supports the two demonstration offers and labels sample reviews as fictional. A manual visual check at 375px width was still identified as a submission task in later audit messages.
