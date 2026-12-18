# iPhone Price Finder

Next.js (App Router) + TypeScript + Tailwind. A Supervisor agent coordinates Search, Compare and Verification agents (Inngest Agent Kit, models via OpenRouter). Listings come from Serper (Google Shopping and Google Search) and are saved in MongoDB.

## Run locally
1. `cp .env.example .env.local` and fill in `MONGODB_URI`, `SERPER_API_KEY`, `OPENROUTER_API_KEY`.
2. `npm install`
3. Terminal 1: `npm run dev`
4. Terminal 2: `npm run inngest` (Inngest dev server at http://localhost:8288)
5. Open http://localhost:3000

## How it stays honest
- Tools hold all data. LLMs only choose which agent/tool runs next, so they can never write a product, price, image or URL.
- Prices keep their original currency. Ranking happens inside one currency, never across currencies.
- "Link reachable" means the page responded. Stock is only shown as in stock when the page's structured data says so.
- Google Shopping links are marked "Google Shopping link": the merchant page behind them is not checked.
- Some sites block automated checks (shown as "Check blocked by site").
- Google rarely exposes listing dates, so "Newest listing" only orders listings that have one.

## Deploy
Set the same env vars plus `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY`, then sync `https://your-domain/api/inngest` in the Inngest dashboard.
