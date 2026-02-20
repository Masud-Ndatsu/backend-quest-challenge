import puppeteer, { Browser } from "puppeteer";
import * as fs from "fs";
import * as path from "path";
import { URL } from "url";
import { client } from "./utils";
import pLimit from "p-limit";

/**
 * Extracts absolute PDF URLs from multiple HTML pages concurrently.
 *
 * - Uses p-limit to control concurrency.
 * - Iterates through `pageUrls`.
 * - Fetches each page.
 * - Parses all anchor tags and selects links that point to PDFs.
 * - Resolves relative URLs against the current `pageUrl` and returns a de-duplicated list.
 *
 * @param {Browser} browser - The Puppeteer browser instance.
 * @param {string[]} pageUrls - The URLs of the pages to scrape.
 * @param {number} [concurrency=10] - Maximum number of concurrent page scrapes. Defaults to 10.
 * @returns {Promise<string[]>} A promise that resolves to an array of unique absolute PDF URLs.
 */
async function extractPdfFiles(
  browser: Browser,
  pageUrls: string[],
  concurrency: number = 10,
): Promise<string[]> {
  const limit = pLimit(concurrency);
  const allHrefs: string[] = [];

  const tasks = pageUrls.map((pageUrl) =>
    limit(async () => {
      console.log(`Scraping ${pageUrl}...`);
      const page = await browser.newPage();
      try {
        await page.setUserAgent("Mozilla/5.0 (compatible)");
        await page.goto(pageUrl, { waitUntil: "networkidle2", timeout: 30000 });

        const hrefs: string[] = await page.$$eval("a[href]", (els) =>
          els.map((e) => (e as HTMLAnchorElement).href),
        );
        return hrefs;
      } catch (error) {
        console.error(`Failed to scrape ${pageUrl}:`, error);
        return [];
      } finally {
        await page.close();
      }
    }),
  );

  const results = await Promise.all(tasks);
  results.forEach((hrefs) => allHrefs.push(...hrefs));

  const found = new Set<string>();

  await Promise.all(
    allHrefs.map(async (href) => {
      if (!href) return;
      if (/\.pdf(\b|\?|$)/i.test(href)) found.add(href);
    }),
  );

  return Array.from(found);
}

/**
 * Downloads each PDF URL to `outDir` with concurrency control using p-limit.
 *
 * - Creates `outDir` if missing.
 * - Streams the response to disk.
 * - Uses axios-retry for robust downloading.
 * - Limits concurrent downloads using p-limit.
 *
 * @param {string[]} pdfUrls - Array of PDF URLs to download.
 * @param {string} [outDir="pdfs"] - The output directory to save PDFs. Defaults to "pdfs".
 * @param {number} [concurrency=5] - Maximum number of concurrent downloads. Defaults to 5.
 * @returns {Promise<void>}
 */
async function downloadPdfFiles(
  pdfUrls: string[],
  outDir: string = "pdfs",
  concurrency: number = 10,
): Promise<void> {
  fs.mkdirSync(outDir, { recursive: true });
  const limit = pLimit(concurrency);

  const tasks = pdfUrls.map((url) =>
    limit(async () => {
      try {
        console.log(`Downloading ${url}...`);

        const response = await client.get(url, {
          responseType: "arraybuffer",
        });

        const pdfBuffer = response.data;

        const filename =
          path.basename(new URL(url).pathname).split("?")[0] || "file.pdf";
        const outPath = path.join(outDir, filename);
        await fs.promises.writeFile(outPath, Buffer.from(pdfBuffer));
        console.log(`Saved: ${outPath}`);
      } catch (err: any) {
        console.error(`Failed to download ${url}:`, err.message || err);
      }
    }),
  );

  await Promise.all(tasks);
}

/**
 * Main application entry point.
 * Scrapes specific URLs for PDFs and downloads them.
 */
async function main() {
  const pageUrls = [
    "https://openstax.org/details/books/principles-financial-accounting?Student%20resources",
  ];
  console.time("Total execution time");
  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox"],
  });
  try {
    const pdfUrls = await extractPdfFiles(browser, pageUrls);
    if (pdfUrls.length === 0) {
      console.log("No PDF links found.");
      return;
    }
    console.log(`Found ${pdfUrls.length} PDF(s). Downloading...`);
    await downloadPdfFiles(pdfUrls);
    console.log("PDF files downloaded successfully.");
    console.timeEnd("Total execution time");
  } catch (error) {
    console.error("An error occurred:", error);
  } finally {
    await browser.close();
  }
}

main();
