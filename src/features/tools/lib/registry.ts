import type { ToolDefinition } from "../types";

// ---------------------------------------------------------------------------
// Tool registry — define available tools here.
// Each tool maps to an AI pipeline step or a composite analysis.
// ---------------------------------------------------------------------------

export const TOOLS: ToolDefinition[] = [
  {
    slug: "extract",
    name: "Document Extraction",
    description: "Extract structured data, entities, and sections from a document",
    requiredPlan: "FREE",
    category: "Analysis",
  },
  {
    slug: "analyze",
    name: "Deep Analysis",
    description: "Get insights, risk flags, and action items from a document",
    requiredPlan: "PRO",
    category: "Analysis",
  },
  {
    slug: "summarize",
    name: "Smart Summary",
    description: "Generate a concise plain-language summary",
    requiredPlan: "FREE",
    category: "Summary",
  },
  {
    slug: "full-report",
    name: "Full Report",
    description: "Run extraction, analysis, and summary as a complete report",
    requiredPlan: "PRO",
    category: "Report",
  },
];

export function getToolBySlug(slug: string): ToolDefinition | undefined {
  return TOOLS.find((t) => t.slug === slug);
}

export function getToolsByCategory(): Record<string, ToolDefinition[]> {
  const grouped: Record<string, ToolDefinition[]> = {};
  for (const tool of TOOLS) {
    if (!grouped[tool.category]) {
      grouped[tool.category] = [];
    }
    grouped[tool.category].push(tool);
  }
  return grouped;
}
