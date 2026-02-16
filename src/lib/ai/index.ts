// ---------------------------------------------------------------------------
// AI module public API
//
// Import from "@/lib/ai" — never reach into submodules directly.
//
// To swap LLM providers:  edit  models.ts  (one file, no pipeline changes)
// To change output shapes: edit  schemas.ts (pure Zod, no LangChain deps)
// To change logic:         edit  pipeline.ts
// ---------------------------------------------------------------------------

// Models (for advanced usage / direct model access)
export { models, getModel, type ModelRole } from "./models";

// Schemas + types (pure data, no provider deps)
export {
  documentExtractionSchema,
  documentAnalysisSchema,
  type DocumentExtraction,
  type DocumentAnalysis,
} from "./schemas";

// Pipeline functions
export {
  extractDocument,
  analyzeDocument,
  summarizeDocument,
  processDocument,
  type ProcessingResult,
} from "./pipeline";
