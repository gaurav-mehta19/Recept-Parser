# Receipt Parser — Quick Summary


Local setup (development)
- Copy `.env` from `.env.example` and edit the values:
	```bash
	cp .env.example .env
	# then edit .env to set GEMINI_API_KEY and PORT
	```

- Install dependencies and run both apps:
	```bash
	npm run setup    # installs root, server, client
	npm run dev      # runs server and client concurrently
	```
- Run backend tests:
	```bash
	cd server && npm test
	```

What it is
- Upload JPG/PNG receipts → `gemini-2.5-flash` extracts JSON → edit and save corrected JSON to local SQLite.

Key implemented features
- Editable receipt editor with line items and total.
- Persistent storage of raw + corrected JSON in `receipts.db`.
- Defensive server: 5MB upload limit, IP rate-limit (in-memory), LLM timeout + retry/backoff, strip markdown fences, strict JSON validation.
- Client fixes: preview URL cleanup and numeric validation in editor.
- Tests: server unit tests for parse and receipts (all pass).

Next steps (recommended)
- Replace in-memory limiter with Redis for production.
- Add GitHub Actions CI to run server tests and client build on PRs.
- Add server tests that mock LLM timeouts/retries.

For details and usage examples see the code under `server/` and `client/`.

**Screenshots**

Add the app screenshots to a `screenshots/` folder at the repo root and name them `receipt-editor.png` and `receipt-list.png`. Reference them as shown below — replace the filenames with your actual screenshots.

![Receipt editor view](screenshots/receipt-editor.png)

![Saved receipts list](screenshots/receipt-list.png)


# Q&A

## **1. What did you build?**

A full-stack application that extracts structured JSON from receipt images (merchant, date, line items, total) using an LLM-based vision model, allows users to edit/correct the parsed data, and stores both raw and corrected JSON in a local SQLite database.

---

## **2. What are the biggest tradeoffs you made, and why?**

- **Model choice:** Used `gemini-2.5-flash` for lower latency and reduced cost, accepting occasional accuracy issues. The UI exposes `lowConfidence` fields so users can review and correct mistakes.

- **Storage strategy:** Stored only parsed JSON (raw + corrected) instead of receipt images. This keeps the database smaller and simpler but removes source-image traceability.

- **Rate limiting:** Implemented an in-memory IP limiter for development simplicity. In production, Redis should replace it for distributed consistency and scalability.

---

## **3. Where did you use an LLM, and for what?**

The LLM is used in `server/src/routes/parse.ts` through `@google/generative-ai` with the `gemini-2.5-flash` model to extract structured JSON from uploaded receipt images.

The server also includes:
- Timeout handling
- Retry with exponential backoff
- Markdown fence stripping
- Strict JSON validation

Tests mock the LLM using Jest, and API endpoints are tested with `supertest`.

---

## **4. What would you do with another week? (Prioritized)**

1. Replace the in-memory limiter with a Redis-backed limiter plus monitoring/alerts.
2. Add per-field confidence scores so users only review likely incorrect fields.
3. Store original receipt images in object storage (e.g., S3) and add receipt search capabilities.

---

## **5. What's one thing you'd push back on?**

I would avoid storing receipt images by default.

Receipt images:
- Increase storage and infrastructure cost
- Add privacy/security responsibilities
- Require more complex upload/storage handling
- Complicate backups and retention policies

Instead, storing only structured JSON keeps the system simpler, cheaper, and easier to maintain. If image retention becomes necessary, object storage with signed URLs and limited retention policies would be the preferred approach.