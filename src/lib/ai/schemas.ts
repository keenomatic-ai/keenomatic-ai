import { z } from "zod";

// ---------------------------------------------------------------------------
// Zod schemas for structured AI outputs.
// Pure data definitions — no LangChain or provider dependencies.
// Edit these to change what the AI produces; the pipeline adapts automatically.
// ---------------------------------------------------------------------------

export const documentExtractionSchema = z.object({
  title: z.string().describe("Document title or best guess"),
  summary: z.string().describe("Brief summary of the document content"),
  keyEntities: z
    .array(
      z.object({
        name: z.string(),
        type: z.string().describe("e.g. person, company, date, amount"),
        value: z.string().optional(),
      })
    )
    .describe("Key entities extracted from the document"),
  sections: z
    .array(
      z.object({
        heading: z.string(),
        content: z.string(),
      })
    )
    .describe("Document sections with headings and content"),
  metadata: z.object({
    pageCount: z.number().optional(),
    language: z.string().optional(),
    documentType: z
      .string()
      .describe("e.g. invoice, contract, report, letter"),
  }),
});

export type DocumentExtraction = z.infer<typeof documentExtractionSchema>;

export const documentAnalysisSchema = z.object({
  insights: z
    .array(
      z.object({
        category: z.string(),
        finding: z.string(),
        confidence: z.number().min(0).max(1),
      })
    )
    .describe("Key insights from the document"),
  riskFlags: z
    .array(
      z.object({
        severity: z.enum(["low", "medium", "high"]),
        description: z.string(),
      })
    )
    .describe("Any risk flags or items requiring attention"),
  actionItems: z
    .array(z.string())
    .describe("Recommended next steps or action items"),
});

export type DocumentAnalysis = z.infer<typeof documentAnalysisSchema>;
