# Session 01 – Project Analysis and Architecture

**Tool:** Google AI Studio Build mode (Gemini 4 Neon)  
**Record type:** Curated session log compiled from the actual conversation history supplied by the project owner. It is not an unedited platform export.

## User prompt – Initial assignment analysis

> Hi Gemini, I am working on an Associate Software Engineer take-home assignment. I have attached the original assignment PDF. Please read all seven pages carefully. I want to complete all three parts: Part A – Product Page and Offer Banner; Part B – Brew Buddy AI (mandatory); Part C – Order Tracking Tool. Explain the development process in simple English. I am using Google AI Studio Build mode, so use React, TypeScript and Node.js for the web application. Use Gemini API for the AI chatbot, JSON for product and knowledge-base information, CSV for sample order data, and Firebase Firestore for persistent storage if supported. First analyse my PDF. Explain all three parts, every required feature, original sample data, original starter code, testing requirements, performance comparison requirements, documentation and submission requirements. Create a complete requirement checklist. Do not start building the application yet. Show the project architecture and development sequence. Preserve the original Python baseline code from the assignment as a reference and explain how its behaviour will be retained in the TypeScript implementation. Do not invent missing requirements or company policies. Wait for my approval before starting development.

## Gemini response – PDF availability issue

Gemini initially reported that the PDF had not come through and requested that it be reattached. The PDF was then supplied to the conversation.

## User follow-up prompt – Full analysis

> Please read all seven pages of the PDF carefully. I want to complete all three parts: Part A – Product Page Template and Offer Banner; Part B – Brew Buddy AI (mandatory); Part C – Order Tracking Tool. First understand the original assignment before creating code. Explain in simple English what the company expects, the exact requirements of each part, the supplied data and starter code, suitable technologies, what to build first, testing, GitHub contents and the five-minute video. Create a checklist with requirement, part, implementation, file, test, priority and status. Do not invent missing requirements. Do not code yet. Wait for approval.

## Gemini response – Assignment analysis

Gemini reported that it had read all seven pages and explained:

- Part A: a reusable JSON-driven product page for Daily Brew Classic Cold Brew (200 ml × 6 pack), ₹540 price and ₹600 MRP; three benefits, ingredients, serving instructions, four FAQs and reviews; a second Hazelnut product using the same template; a date-controlled offer banner; and a 375px mobile layout.
- Part B: preserve five original KB entries, add 10–15 more, run the full-KB baseline, create 15 questions and expected answers, implement at least one cost-saving technique, and compare input/output tokens, estimated cost, latency and answer quality.
- Part C: preserve four original order rows and two original ticket rows, generate approximately 1,000 orders, search by phone/order ID/AWB, show newest-first customer orders, suggest editable replies for four statuses, and flag delayed shipments and customers with multiple open tickets.
- Submission: GitHub repository, a five-minute screen recording and genuine AI session logs, plus README, AI notes and an AI-tool instruction file.

Gemini also recommended a React/TypeScript frontend and Node.js backend for AI Studio Build mode while preserving the Python starter code as a reference and documenting a behaviour-equivalent TypeScript baseline.

## User decision

The project owner chose to complete all three parts (A, B and C), even though the assignment only requires Part B plus either Part A or Part C.
