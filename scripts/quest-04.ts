import "dotenv/config";
import * as cheerio from "cheerio";
import fs from "fs/promises";
import path from "path";
import { client, convertHtmlToMarkdown, openai } from "./utils";

/**
 * Represents a single opportunity extracted from a listing page.
 */
interface Opportunity {
  details_url: string;
  title: string;
  organization: string | null;
  date_posted: string | null;
  short_description: string | null;
  deadline: string | null;
}

/**
 * The full JSON structure returned by the AI extraction model.
 */
interface ExtractedResponse {
  source: string | null;
  total_opportunities: number;
  opportunity_listings: Opportunity[];
}

/**
 * Fetches the page at `url` and converts its body HTML to clean Markdown,
 * stripping noise elements (scripts, styles, nav, etc.) so the model
 * receives signal-rich text.
 *
 * @param url - The URL of the page to scrape.
 * @returns The page body as a Markdown string.
 */
export async function extractPageContent(url: string): Promise<string> {
  const response = await client.get(url);
  const html: string = response.data;
  const $ = cheerio.load(html);
  const bodyHtml = $("body").html() ?? "";
  return convertHtmlToMarkdown(bodyHtml);
}

/**
 * Builds the system prompt used to instruct the AI model.
 * The prompt enforces deterministic, verbatim extraction — no inference or fabrication.
 *
 * @param md - The Markdown content of the page to extract from.
 * @returns A formatted prompt string ready to pass as model instructions.
 */
export const extractOpportunityMetadataPrompt = (md: string) => {
  return `
You are a deterministic data extraction engine.

TASK:
Extract ONLY explicitly visible information from the listing page markdown.
Do NOT infer, guess, normalize, enrich, or fabricate.

STRICT RULES:
1. Extract only data that is clearly visible in the markdown.
2. If a field is missing or unclear, return null.
3. Do NOT rewrite, summarize, or improve wording.
4. If multiple opportunities are present, extract ALL of them.
5. Dates must be formatted as YYYY-MM-DD if explicitly stated. If no full date is present, return null.
6. details_url must be captured exactly as shown (relative or absolute).

FIELDS TO EXTRACT:
- details_url
- title (exact visible text)
- organization (exact visible text)
- date_posted (YYYY-MM-DD or null)
- short_description (exact visible snippet or null)
- deadline (YYYY-MM-DD or null)

SOURCE MARKDOWN:
<SourceMarkdown>
${md}
</SourceMarkdown>

RESPONSE:
Return valid JSON ONLY. No commentary.

{
  "source": "string (domain or source name if visible, otherwise null)",
  "total_opportunities": number,
  "opportunity_listings": [
    {
      "details_url": "string",
      "title": "string",
      "organization": "string",
      "date_posted": "YYYY-MM-DD or null",
      "short_description": "string or null",
      "deadline": "YYYY-MM-DD or null"
    }
  ]
}
`;
};

/**
 * Sends the scraped Markdown content to the AI model and parses the response
 * into a structured list of opportunities.
 * Falls back to an empty array if the model response cannot be parsed.
 *
 * @param text - Markdown text of the scraped page.
 * @returns A promise that resolves to an array of `Opportunity` objects.
 */
async function extractOpportunitiesData(text: string): Promise<Opportunity[]> {
  const prompt = extractOpportunityMetadataPrompt(text);
  const response = await openai.responses.create({
    model: "gpt-4.1",
    instructions: prompt,
    input: text,
  });

  const raw = response.output_text?.trim() ?? "[]";

  try {
    const parsed = JSON.parse(raw) as ExtractedResponse;
    return parsed.opportunity_listings ?? [];
  } catch {
    console.warn("⚠️  Could not parse AI response as JSON. Raw output:", raw);
    return [];
  }
}

/**
 * Persists an array of opportunities to a timestamped JSON file in the `data/` directory.
 * Creates the directory if it does not already exist.
 *
 * @param opportunities - The array of opportunities to save.
 * @returns The absolute path of the saved file.
 */
async function saveOpportunities(
  opportunities: Opportunity[],
): Promise<string> {
  const dataDir = path.resolve("data");
  await fs.mkdir(dataDir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const filename = `opportunities-${timestamp}.json`;
  const filePath = path.join(dataDir, filename);

  await fs.writeFile(filePath, JSON.stringify(opportunities, null, 2), "utf-8");
  return filePath;
}

/**
 * Entry point. Scrapes the target URL, extracts opportunities using AI,
 * and persists the results to disk.
 */
async function main() {
  const url = "https://www.scholars4dev.com/";

  if (!url) {
    console.error("❌  No URL provided. Set the `url` variable in main().");
    process.exit(1);
  }

  try {
    console.time("total time");
    console.log(`🌐  Scraping: ${url}`);
    const pageContent = await extractPageContent(url);

    console.log("🤖  Extracting opportunities with AI…");
    const opportunities = await extractOpportunitiesData(pageContent);

    if (opportunities.length === 0) {
      console.log("ℹ️  No opportunities found on this page.");
      return;
    }

    console.log(`✅  Found ${opportunities.length} opportunity/ies.`);

    const savedPath = await saveOpportunities(opportunities);
    console.timeEnd("total time");
    console.log(`💾  Saved to: ${savedPath}`);

    console.log(
      "\n📋  Preview:",
      JSON.stringify(opportunities.slice(0, 3), null, 2),
    );
  } catch (error) {
    console.error("❌  Failed:", error);
    process.exit(1);
  }
}

main();
