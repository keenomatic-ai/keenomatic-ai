import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { models } from "./models";
import {
  documentExtractionSchema,
  documentAnalysisSchema,
  type DocumentExtraction,
  type DocumentAnalysis,
} from "./schemas";

// ---------------------------------------------------------------------------
// Document processing pipeline.
// Uses LangChain models via the models registry — provider-agnostic.
// ---------------------------------------------------------------------------

/**
 * Extract structured data from raw document text.
 * Uses withStructuredOutput to get Zod-validated JSON from the LLM.
 */
export async function extractDocument(
  text: string
): Promise<DocumentExtraction> {
  const model = models.extraction.withStructuredOutput(
    documentExtractionSchema
  );

  const result = await model.invoke([
    new SystemMessage(
      "You are a document analysis expert. Extract structured information from the provided document text. Be thorough and accurate."
    ),
    new HumanMessage(text),
  ]);

  return result as DocumentExtraction;
}

/**
 * Analyze a document extraction for insights, risks, and action items.
 */
export async function analyzeDocument(
  extraction: DocumentExtraction
): Promise<DocumentAnalysis> {
  const model = models.analysis.withStructuredOutput(documentAnalysisSchema);

  const result = await model.invoke([
    new SystemMessage(
      "You are a document analysis expert. Analyze the following document extraction and provide insights, risk flags, and recommended action items."
    ),
    new HumanMessage(JSON.stringify(extraction, null, 2)),
  ]);

  return result as DocumentAnalysis;
}

/**
 * Generate a plain-language summary of a document.
 */
export async function summarizeDocument(text: string): Promise<string> {
  const result = await models.summary.invoke([
    new SystemMessage(
      "Summarize the following document in 2-3 concise paragraphs. Focus on the most important information."
    ),
    new HumanMessage(text),
  ]);

  return result.content as string;
}

// ---------------------------------------------------------------------------
// Full pipeline orchestrator
// ---------------------------------------------------------------------------

export interface ProcessingResult {
  extraction: DocumentExtraction;
  analysis: DocumentAnalysis;
  summary: string;
}

/**
 * Full document processing pipeline: extract -> (analyze + summarize in parallel).
 * Call this after retrieving the raw text from a PDF upload.
 */
export async function processDocument(
  rawText: string
): Promise<ProcessingResult> {
  // Step 1: extraction must complete first (analysis depends on it)
  const extraction = await extractDocument(rawText);

  // Step 2: analysis and summary can run in parallel
  const [analysis, summary] = await Promise.all([
    analyzeDocument(extraction),
    summarizeDocument(rawText),
  ]);

  return { extraction, analysis, summary };
}
