# Backend Quest

A collection of four automated backend scripts built with Node.js and TypeScript, covering PDF scraping, merging, translation, and AI-powered web crawling.

---

## Prerequisites

- **Node.js** v18+
- **npm** v9+
- **Linux** (scripts are designed and tested on Linux)

---

## Setup

**1. Clone / navigate to the project**

```bash
cd /home/mas-ud/Downloads/backend-quest
```

**2. Install dependencies**

```bash
npm install
```

**3. Configure environment variables**

Create a `.env` file in the project root:

```env
OPENAI_API_KEY=your_openai_api_key_here
```

> Quest 03 also requires Google Cloud credentials set up via `gcloud auth application-default login`.

---

## Scripts

### Quest 01 — PDF Scraper

Launches a headless Puppeteer browser, crawls a target page, finds all PDF links, and downloads them to the `pdfs/` folder.

```bash
npm run quest:01
```

**Output:** PDF files saved to `pdfs/`

---

### Quest 02 — PDF Merger

Reads all PDFs from the `pdfs/` directory and merges them into a single `pdfs/merged.pdf`.

> Run Quest 01 first to populate the `pdfs/` folder.

```bash
npm run quest:02
```

**Output:** `pdfs/merged.pdf`

---

### Quest 03 — PDF Translator

Translates `pdfs/merged.pdf` to English using the Google Cloud Translation API and saves the result as `pdfs/translated.pdf`.

> Run Quest 02 first to generate `merged.pdf`.

```bash
npm run quest:03
```

**Output:** `pdfs/translated.pdf`

---

### Quest 04 — AI Web Crawler

Scrapes a target website, converts its HTML to clean Markdown, and sends it to GPT-4.1 to extract structured opportunity data (scholarships, grants, fellowships, etc.). Results are saved as a timestamped JSON file.

```bash
npm run quest:04
```

**Output:** `data/opportunities-<timestamp>.json`

To change the target URL, edit `scripts/quest-04.ts`:

```ts
const url = "https://www.scholars4dev.com/"; // ← change this
```

---

### Run All Quests

```bash
npm run quest:all
```

---

## Automation (Cron)

Quest 04 can be run automatically on a schedule using the provided shell script.

**Step 1 — Make the script executable** (required for cron to invoke it):

```bash
chmod +x scripts/run-quest-04.sh
```

> If you skip this, you can still run it manually with `bash scripts/run-quest-04.sh`,
> but cron will silently fail with a `Permission denied` error.

**Step 2 — Run it once** to register the cron job automatically:

```bash
bash scripts/run-quest-04.sh
```

The script will:
1. Create the `data/` directory if missing
2. Load `.env` variables
3. Install `node_modules` if missing
4. Register a cron job (runs every minute by default — edit `CRON_JOB` in the script to change the schedule)
5. Run the scraper and log output

**Logs** are appended to `data/cron.log`.

**To view the registered cron job:**

```bash
crontab -l
```

**To remove the cron job:**

```bash
crontab -e
```

---

## Project Structure

```
backend-quest/
├── scripts/
│   ├── quest-01.ts          # PDF scraper (Puppeteer)
│   ├── quest-02.ts          # PDF merger
│   ├── quest-03.ts          # PDF translator (Google Cloud)
│   ├── quest-04.ts          # AI web crawler (OpenAI)
│   ├── utils.ts             # Shared HTTP client, Markdown converter, OpenAI client
│   └── run-quest-04.sh      # Automated cron runner for quest-04
├── data/                    # JSON output + cron logs (auto-created)
├── pdfs/                    # Downloaded and merged PDFs
├── .env                     # Environment variables (not committed)
└── package.json
```

---

## Error Handling

- HTTP requests retry up to **3 times** with exponential back-off (1s → 2s → 4s)
- Only server errors (5xx) and network failures trigger retries — 4xx errors are not retried
- Requests time out after **15 seconds**
- JSON parse failures from the AI fall back to an empty array gracefully
- All cron run errors are captured in `data/cron.log`
