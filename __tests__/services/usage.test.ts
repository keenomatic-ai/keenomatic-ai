import { describe, it, expect, vi, beforeEach } from "vitest";
import { UsageMetric, ScopeType } from "@/generated/prisma/enums";
import type { Scope } from "@/auth/scope";

// ---------------------------------------------------------------------------
// Hoisted mocks
// ---------------------------------------------------------------------------

const { mockCreate, mockAggregate } = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockAggregate: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    usageLedger: {
      create: mockCreate,
      aggregate: mockAggregate,
    },
  },
}));

import { recordUsage, getUsageInWindow } from "@/services/usage";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const userScope: Scope = { scopeType: ScopeType.USER, scopeId: "user-1" };

describe("Usage Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("recordUsage", () => {
    it("should write a ledger row", async () => {
      mockCreate.mockResolvedValue({});

      await recordUsage(
        userScope,
        UsageMetric.PDFS_PROCESSED,
        1,
        { type: "document", id: "doc-1" }
      );

      expect(mockCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          scopeType: "USER",
          scopeId: "user-1",
          metric: UsageMetric.PDFS_PROCESSED,
          amount: 1,
          refType: "document",
          refId: "doc-1",
        }),
      });
    });

    it("should reject amount <= 0", async () => {
      await expect(
        recordUsage(userScope, UsageMetric.PDFS_PROCESSED, 0)
      ).rejects.toThrow("Invalid usage amount");

      await expect(
        recordUsage(userScope, UsageMetric.PDFS_PROCESSED, -1)
      ).rejects.toThrow("Invalid usage amount");
    });

    it("should reject non-integer amounts", async () => {
      await expect(
        recordUsage(userScope, UsageMetric.PDFS_PROCESSED, 1.5)
      ).rejects.toThrow("Invalid usage amount");
    });
  });

  describe("getUsageInWindow", () => {
    it("should aggregate usage for month window", async () => {
      mockAggregate.mockResolvedValue({ _sum: { amount: 42 } });

      const now = new Date("2026-02-15T14:30:00Z");
      const result = await getUsageInWindow(
        userScope,
        UsageMetric.PDFS_PROCESSED,
        "month",
        now
      );

      expect(result).toBe(42);
      expect(mockAggregate).toHaveBeenCalledWith({
        where: expect.objectContaining({
          scopeType: "USER",
          scopeId: "user-1",
          metric: UsageMetric.PDFS_PROCESSED,
          occurredAt: { gte: new Date("2026-02-01T00:00:00.000Z") },
        }),
        _sum: { amount: true },
      });
    });

    it("should aggregate usage for day window", async () => {
      mockAggregate.mockResolvedValue({ _sum: { amount: 7 } });

      const now = new Date("2026-02-15T14:30:00Z");
      const result = await getUsageInWindow(
        userScope,
        UsageMetric.PDFS_PROCESSED,
        "day",
        now
      );

      expect(result).toBe(7);
      expect(mockAggregate).toHaveBeenCalledWith({
        where: expect.objectContaining({
          occurredAt: { gte: new Date("2026-02-15T00:00:00.000Z") },
        }),
        _sum: { amount: true },
      });
    });

    it("should return 0 when no usage exists", async () => {
      mockAggregate.mockResolvedValue({ _sum: { amount: null } });

      const result = await getUsageInWindow(
        userScope,
        UsageMetric.PDFS_PROCESSED,
        "month"
      );

      expect(result).toBe(0);
    });
  });
});
