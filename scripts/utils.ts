import "dotenv/config";
import axios, { AxiosError } from "axios";
import axiosRetry from "axios-retry";
import TurndownService from "turndown";
import OpenAI from "openai";

/**
 * Shared HTTP client with a 15-second timeout.
 * Retries up to 3 times on network errors or 5xx responses,
 * using exponential back-off (1s → 2s → 4s).
 */
export const client = axios.create({
  timeout: 15_000,
});

/**
 * Configures the client to retry up to 3 times on network errors or 5xx responses,
 * using exponential back-off (1s → 2s → 4s).
 */
axiosRetry(client, {
  retries: 3,
  retryDelay: (count) => axiosRetry.exponentialDelay(count),
  retryCondition: (err: AxiosError) => {
    if (axiosRetry.isNetworkError(err)) return true;
    const status = err.response?.status ?? 0;
    return status >= 500;
  },
  onRetry: (count, err) => {
    console.warn(`⚠️  Retry ${count}: ${err.message}`);
  },
});

/**
 * HTML tags stripped before Markdown conversion.
 * These elements add noise for LLMs without contributing meaningful content.
 */
const NOISE_TAGS: TurndownService.Filter[] = [
  "script",
  "style",
  "noscript",
  "iframe",
  "img",
  "canvas",
  "video",
  "audio",
  "head",
  "nav",
  "footer",
  "header",
  "link",
  "meta",
];

const turndownService = new TurndownService();
NOISE_TAGS.forEach((tag) => turndownService.remove(tag));

/**
 * Converts an HTML string to clean Markdown,
 * stripping all noise tags defined in `NOISE_TAGS`.
 *
 * @param html - Raw HTML string to convert.
 * @returns Markdown representation of the HTML content.
 */
export function convertHtmlToMarkdown(html: string): string {
  return turndownService.turndown(html);
}

/**
 * Shared OpenAI client. Reads `OPENAI_API_KEY` from the environment automatically.
 */
export const openai = new OpenAI({});
