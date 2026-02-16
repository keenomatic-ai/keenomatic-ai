import { describe, it, expect, vi, beforeEach } from "vitest";

const mockInvoke = vi.fn().mockResolvedValue({ content: "mock summary" });
const mockStructuredInvoke = vi.fn().mockResolvedValue({
  title: "Test",
  summary: "Test summary",
  keyEntities: [],
  sections: [],
  metadata: { documentType: "report" },
});

vi.mock("@langchain/openai", () => {
  return {
    ChatOpenAI: class MockChatOpenAI {
      invoke = mockInvoke;
      withStructuredOutput() {
        return { invoke: mockStructuredInvoke };
      }
    },
  };
});

describe("AI Module Structure", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("models.ts — provider configuration", () => {
    it("should export models for all pipeline roles", async () => {
      const { models } = await import("@/lib/ai/models");
      expect(models).toHaveProperty("extraction");
      expect(models).toHaveProperty("analysis");
      expect(models).toHaveProperty("summary");
    });

    it("should export getModel helper", async () => {
      const { getModel } = await import("@/lib/ai/models");
      expect(typeof getModel).toBe("function");
      const model = getModel("extraction");
      expect(model).toBeDefined();
    });
  });

  describe("schemas.ts — output schemas (no provider deps)", () => {
    it("should export documentExtractionSchema", async () => {
      const { documentExtractionSchema } = await import("@/lib/ai/schemas");
      expect(documentExtractionSchema).toBeDefined();
    });

    it("should export documentAnalysisSchema", async () => {
      const { documentAnalysisSchema } = await import("@/lib/ai/schemas");
      expect(documentAnalysisSchema).toBeDefined();
    });

    it("should validate correct extraction shape", async () => {
      const { documentExtractionSchema } = await import("@/lib/ai/schemas");
      const valid = {
        title: "Test Doc",
        summary: "A test",
        keyEntities: [{ name: "Acme", type: "company" }],
        sections: [{ heading: "Intro", content: "Hello" }],
        metadata: { documentType: "report" },
      };
      const result = documentExtractionSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });

    it("should reject invalid extraction shape", async () => {
      const { documentExtractionSchema } = await import("@/lib/ai/schemas");
      const invalid = { title: 123 };
      const result = documentExtractionSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it("should validate correct analysis shape", async () => {
      const { documentAnalysisSchema } = await import("@/lib/ai/schemas");
      const valid = {
        insights: [
          { category: "financial", finding: "Revenue up", confidence: 0.9 },
        ],
        riskFlags: [{ severity: "low" as const, description: "Minor issue" }],
        actionItems: ["Review quarterly report"],
      };
      const result = documentAnalysisSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });
  });

  describe("pipeline.ts — processing functions", () => {
    it("should export extractDocument", async () => {
      const { extractDocument } = await import("@/lib/ai/pipeline");
      expect(typeof extractDocument).toBe("function");
    });

    it("should export analyzeDocument", async () => {
      const { analyzeDocument } = await import("@/lib/ai/pipeline");
      expect(typeof analyzeDocument).toBe("function");
    });

    it("should export summarizeDocument", async () => {
      const { summarizeDocument } = await import("@/lib/ai/pipeline");
      expect(typeof summarizeDocument).toBe("function");
    });

    it("should export processDocument orchestrator", async () => {
      const { processDocument } = await import("@/lib/ai/pipeline");
      expect(typeof processDocument).toBe("function");
    });
  });

  describe("index.ts — public barrel export", () => {
    it("should re-export all public API from @/lib/ai", async () => {
      const ai = await import("@/lib/ai");
      // Models
      expect(ai.models).toBeDefined();
      expect(ai.getModel).toBeDefined();
      // Schemas
      expect(ai.documentExtractionSchema).toBeDefined();
      expect(ai.documentAnalysisSchema).toBeDefined();
      // Pipeline
      expect(ai.extractDocument).toBeDefined();
      expect(ai.analyzeDocument).toBeDefined();
      expect(ai.summarizeDocument).toBeDefined();
      expect(ai.processDocument).toBeDefined();
    });
  });
});
