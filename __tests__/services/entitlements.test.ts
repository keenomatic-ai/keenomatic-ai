import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  EntitlementTier,
  EntitlementStatus,
  ScopeType,
  UsageMetric,
} from "@/generated/prisma/enums";
import type { Scope } from "@/auth/scope";
import type { ResolvedEntitlement } from "@/auth/guards";

// ---------------------------------------------------------------------------
// Hoisted mocks
// ---------------------------------------------------------------------------

const { mockFindUnique, mockAggregate } = vi.hoisted(() => ({
  mockFindUnique: vi.fn(),
  mockAggregate: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    entitlement: { findUnique: mockFindUnique },
    usageLedger: { aggregate: mockAggregate },
  },
}));

import {
  assertActiveSubscription,
  assertWithinLimit,
  getLimit,
  requireProcessingAllowance,
  AppError,
} from "@/services/entitlements";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const userScope: Scope = { scopeType: ScopeType.USER, scopeId: "user-1" };

function makeEnt(overrides?: Partial<ResolvedEntitlement>): ResolvedEntitlement {
  return {
    tier: EntitlementTier.PRO,
    status: EntitlementStatus.ACTIVE,
    limits: { pdfsPerMonth: 50, pagesPerMonth: 500, maxPagesPerPdf: 25 },
    periodEnd: null,
    isActive: true,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("Entitlement Enforcement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("assertActiveSubscription", () => {
    it("should pass for active subscription", () => {
      expect(() => assertActiveSubscription(makeEnt())).not.toThrow();
    });

    it("should pass for trialing subscription", () => {
      expect(() =>
        assertActiveSubscription(makeEnt({ status: EntitlementStatus.TRIALING, isActive: true }))
      ).not.toThrow();
    });

    it("should throw for inactive subscription", () => {
      expect(() =>
        assertActiveSubscription(makeEnt({ isActive: false }))
      ).toThrow(AppError);
    });
  });

  describe("getLimit", () => {
    it("should return numeric limit when present", () => {
      expect(getLimit(makeEnt(), "pdfsPerMonth")).toBe(50);
    });

    it("should return null when key is absent", () => {
      expect(getLimit(makeEnt(), "nonExistentKey")).toBeNull();
    });

    it("should return null for boolean limits", () => {
      const ent = makeEnt({ limits: { someFlag: true } });
      expect(getLimit(ent, "someFlag")).toBeNull();
    });
  });

  describe("assertWithinLimit", () => {
    it("should pass when under limit", async () => {
      mockAggregate.mockResolvedValue({ _sum: { amount: 10 } });

      await expect(
        assertWithinLimit(userScope, makeEnt(), UsageMetric.PDFS_PROCESSED, 1)
      ).resolves.not.toThrow();
    });

    it("should throw when over limit", async () => {
      mockAggregate.mockResolvedValue({ _sum: { amount: 50 } });

      await expect(
        assertWithinLimit(userScope, makeEnt(), UsageMetric.PDFS_PROCESSED, 1)
      ).rejects.toThrow(AppError);
    });

    it("should throw when exactly at limit and adding more", async () => {
      mockAggregate.mockResolvedValue({ _sum: { amount: 49 } });

      await expect(
        assertWithinLimit(userScope, makeEnt(), UsageMetric.PDFS_PROCESSED, 2)
      ).rejects.toThrow("Usage limit exceeded");
    });

    it("should pass when exactly at limit - 1 and adding 1", async () => {
      mockAggregate.mockResolvedValue({ _sum: { amount: 49 } });

      await expect(
        assertWithinLimit(userScope, makeEnt(), UsageMetric.PDFS_PROCESSED, 1)
      ).resolves.not.toThrow();
    });

    it("should treat null limit as unlimited", async () => {
      const ent = makeEnt({ limits: {} });

      await expect(
        assertWithinLimit(userScope, ent, UsageMetric.PDFS_PROCESSED, 999)
      ).resolves.not.toThrow();

      expect(mockAggregate).not.toHaveBeenCalled();
    });
  });

  describe("requireProcessingAllowance", () => {
    it("should pass with active subscription and available capacity", async () => {
      mockFindUnique.mockResolvedValue({
        tier: EntitlementTier.PRO,
        status: EntitlementStatus.ACTIVE,
        limitsJson: { pdfsPerMonth: 50, pagesPerMonth: 500 },
        periodEnd: null,
      });
      mockAggregate.mockResolvedValue({ _sum: { amount: 5 } });

      const result = await requireProcessingAllowance(userScope, {
        pdfs: 1,
        pages: 10,
      });

      expect(result.ent.tier).toBe(EntitlementTier.PRO);
      expect(result.scope).toEqual(userScope);
    });

    it("should throw when PDF limit exceeded", async () => {
      mockFindUnique.mockResolvedValue({
        tier: EntitlementTier.FREE,
        status: EntitlementStatus.ACTIVE,
        limitsJson: { pdfsPerMonth: 5, pagesPerMonth: 50 },
        periodEnd: null,
      });
      mockAggregate.mockResolvedValue({ _sum: { amount: 5 } });

      await expect(
        requireProcessingAllowance(userScope, { pdfs: 1 })
      ).rejects.toThrow(AppError);
    });

    it("should block when at free tier limits", async () => {
      mockFindUnique.mockResolvedValue({
        tier: EntitlementTier.FREE,
        status: EntitlementStatus.ACTIVE,
        limitsJson: { pdfsPerMonth: 5 },
        periodEnd: null,
      });
      mockAggregate.mockResolvedValue({ _sum: { amount: 5 } });

      await expect(
        requireProcessingAllowance(userScope, { pdfs: 1 })
      ).rejects.toThrow("Usage limit exceeded");
    });
  });
});
