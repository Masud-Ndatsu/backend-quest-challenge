
import * as fs from "fs";
import * as path from "path";
import { PDFDocument } from "pdf-lib";

/**
 * Reads PDF files from the specified directory and returns their filenames.
 * Returns an empty array if the directory doesn't exist or has no PDF files.
 * 
 * @param {string} pdfDir - The directory path to search for PDFs.
 * @returns {Promise<string[]>} A promise that resolves to an array of PDF filenames.
 */
async function readPdfFiles(pdfDir: string): Promise<string[]> {
  if (!fs.existsSync(pdfDir)) {
    console.error(`Directory not found: ${pdfDir}`);
    return [];
  }

  const files = await fs.promises.readdir(pdfDir);
  const pdfFiles = files.filter(file => file.toLowerCase().endsWith('.pdf'));

  if (pdfFiles.length === 0) {
    console.log("No PDF files found in", pdfDir);
    return [];
  }

  return pdfFiles;
}

/**
 * Merges multiple PDF files into a single PDF.
 * Takes an array of PDF filenames from `pdfDir` and writes the merged result to `outputFile`.
 * 
 * @param {string} pdfDir - The directory containing the source PDF files.
 * @param {string[]} filenames - Array of PDF filenames to merge.
 * @param {string} [outputFile="merged.pdf"] - The name of the output merged PDF file.
 * @returns {Promise<void>}
 */
async function mergePdfFiles(
  pdfDir: string,
  filenames: string[],
  outputFile: string = "merged.pdf",
): Promise<void> {
  if (filenames.length === 0) {
    console.log("No PDF files to merge");
    return;
  }

  try {
    const mergedPdf = await PDFDocument.create();

    for (const filename of filenames) {
      const pdfPath = path.join(pdfDir, filename);
      const pdfBytes = await fs.promises.readFile(pdfPath);
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const pages = await mergedPdf.copyPages(pdfDoc, pdfDoc.getPageIndices());
      pages.forEach((page) => mergedPdf.addPage(page));
    }

    const mergedBytes = await mergedPdf.save();
    const outputPath = path.join(pdfDir, outputFile);
    await fs.promises.writeFile(outputPath, mergedBytes);
    console.log(`Merged ${filenames.length} PDF(s) into ${outputPath}`);
  } catch (err: any) {
    console.error("Failed to merge PDFs:", err.message || err);
  }
}

/**
 * Main application entry point.
 * Reads PDFs from 'pdfs' directory and merges them.
 */
async function main() {
  console.log("Running quest 02 - PDF Merger");
  const pdfDir = path.join("pdfs");

  // Create pdfs directory if it doesn't exist for testing purposes or warn
  if (!fs.existsSync(pdfDir)) {
    console.log(`Directory ${pdfDir} does not exist. Please run quest-01 to download PDFs first.`);
    return;
  }

  const files = await readPdfFiles(pdfDir);

  if (files.length > 0) {
    console.log(`Found ${files.length} PDF(s) in ${pdfDir}:`);
    for (const file of files) {
      console.log("- " + file);
    }
    await mergePdfFiles(pdfDir, files);
  }
}

main();
