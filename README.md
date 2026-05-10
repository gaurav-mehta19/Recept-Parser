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

---

Q&A (concise)

1. What did you build?

A full-stack app that extracts structured JSON from receipt images (merchant, date, line items, total) using an LLM-based vision model, provides an editor to correct the parsed data, and saves both raw and corrected JSON to a local SQLite database.

2. What are the biggest tradeoffs you made, and why?

- Model choice: `gemini-2.5-flash` for lower latency and cost at the expense of occasional accuracy errors; UI exposes `lowConfidence` so users can correct mistakes.
- Storage: store only parsed JSON (raw + corrected) and not images — simpler and smaller DB, but loses source-image traceability.
- Rate limiting: implemented an in-memory IP limiter for simplicity in dev; this should be replaced with Redis in production for distributed consistency.

3. Where did you use an LLM, and for what?

The LLM is called in `server/src/routes/parse.ts` using `@google/generative-ai` (model `gemini-2.5-flash`) to extract a strict JSON schema from an uploaded image; the server adds timeout/retry/backoff, strips markdown fences, and validates the parsed JSON. Tests mock the LLM with Jest and `supertest` is used for endpoint testing.

4. What would you do with another week? (prioritized)

1. Replace in-memory limiter with a Redis-backed limiter + metrics/alerts.
2. Add per-field confidence scores and surface them in the editor so users only review likely-wrong fields.
3. Optionally store original images (S3) and add search over receipts.

5. What's one thing I'd push back on?

Don't store receipt images by default. In simple terms: images are large, cost money to store and serve, create privacy/security obligations, and make the system more complex (uploads, storage, signed URLs, backups). Instead, store the parsed JSON by default; limit retention and use object storage with signed URLs.
