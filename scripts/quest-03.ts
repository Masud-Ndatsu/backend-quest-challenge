import "dotenv/config";
import fs from "fs/promises";
import path from "path";
import { TranslationServiceClient } from "@google-cloud/translate";

const translationClient = new TranslationServiceClient();

/**
 * Main application entry point.
 * Reads the input PDF, initiates the translation process, and saves the output.
 */
async function main() {
  const projectId = process.env.GOOGLE_PROJECT_ID;

  if (!projectId) {
    console.error(
      "Error: GOOGLE_PROJECT_ID or GOOGLE_CLOUD_PROJECT environment variable is required.",
    );
    return;
  }

  const pdfDir = path.join("pdfs");
  const mergedFile = "merged.pdf";
  const outputFile = "translated.pdf";
  const inputFilePath = path.join(pdfDir, mergedFile);
  const outputFilePath = path.join(pdfDir, outputFile);

  try {
    const fileContent = await fs.readFile(inputFilePath);

    const translatedContent = await translatePdfDocument(
      projectId,
      fileContent,
      "en",
    );

    if (translatedContent) {
      await fs.writeFile(outputFilePath, translatedContent);
      console.log(`Success! Translation saved to ${outputFilePath}`);
    } else {
      console.error("Translation returned no content.");
    }
  } catch (err) {
    console.error("Failed during translation process:", err);
  }
}

/**
 * Translates a PDF document using Google Cloud Translation API (Advanced).
 *
 * @param {string} projectId - The Google Cloud Project ID.
 * @param {Buffer} content - The raw PDF file content.
 * @param {string} targetLanguageCode - The ISO-639-1 code for the target language.
 * @param {string} [sourceLanguageCode] - Optional source language code (e.g., 'ko'). Defaults to auto-detection if omitted, but may be required for document translation depending on API version/config. We leave it undefined to let the API decide or default.
 * @returns {Promise<Buffer | null | undefined>} The translated PDF content as a Buffer, or null/undefined if empty.
 */
async function translatePdfDocument(
  projectId: string,
  content: Buffer,
  targetLanguageCode: string,
  sourceLanguageCode?: string,
): Promise<Buffer | null | undefined> {
  const location = "global";

  const request = {
    parent: `projects/${projectId}/locations/${location}`,
    documentInputConfig: {
      content: content,
      mimeType: "application/pdf",
    },
    targetLanguageCode: targetLanguageCode,
    ...(sourceLanguageCode && { sourceLanguageCode }),
  };

  const [response] = await translationClient.translateDocument(request);

  return response.documentTranslation?.byteStreamOutputs?.[0] as
    | Buffer
    | null
    | undefined;
}

main();
