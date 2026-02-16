// ---------------------------------------------------------------------------
// Tools domain types
// ---------------------------------------------------------------------------

export interface ToolDefinition {
  slug: string;
  name: string;
  description: string;
  requiredPlan: "FREE" | "PRO";
  category: string;
}

export interface ToolExecutionRequest {
  toolSlug: string;
  documentId: string;
  parameters?: Record<string, unknown>;
}

export interface ToolExecutionResult {
  id: string;
  toolSlug: string;
  documentId: string;
  status: "pending" | "running" | "completed" | "failed";
  result?: unknown;
  error?: string;
  createdAt: Date;
}
