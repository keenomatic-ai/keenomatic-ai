import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AuthContext } from "@/auth/adapter";
import {
  IdentityProvider,
  EntitlementTier,
  EntitlementStatus,
  ScopeType,
} from "@/generated/prisma/enums";

// ---------------------------------------------------------------------------
// Mock Prisma — use vi.hoisted to avoid reference-before-init
// ---------------------------------------------------------------------------

const { mockFindUnique } = vi.hoisted(() => ({
  mockFindUnique: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    entitlement: {
      findUnique: mockFindUnique,
    },
  },
}));

// Import after mock setup
import {
  requireOrgContext,
  requireRole,
  requireEntitlement,
  hasMinimumTier,
  getEntitlement,
} from "@/auth/guards";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeActor(overrides?: Partial<AuthContext>): AuthContext {
  return {
    internalUserId: "user-1",
    email: "test@example.com",
    provider: IdentityProvider.CLERK,
    providerUserId: "clerk_1",
    ...overrides,
  };
}

describe("Auth Guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("requireOrgContext", () => {
    it("should pass if orgId is set", () => {
      const actor = makeActor({ orgId: "org-1" });
      expect(() => requireOrgContext(actor)).not.toThrow();
    });

    it("should throw if orgId is not set", () => {
      const actor = makeActor({ orgId: undefined });
      expect(() => requireOrgContext(actor)).toThrow(
        "Organization context required"
      );
    });
  });

  describe("requireRole", () => {
    it("should pass if actor has the required role", () => {
      const actor = makeActor({ orgId: "org-1", roles: ["ADMIN"] });
      expect(() => requireRole(actor, "ADMIN")).not.toThrow();
    });

    it("should pass if actor has a higher role than required", () => {
      const actor = makeActor({ orgId: "org-1", roles: ["OWNER"] });
      expect(() => requireRole(actor, "MEMBER")).not.toThrow();
    });

    it("should throw if actor role is below required", () => {
      const actor = makeActor({ orgId: "org-1", roles: ["MEMBER"] });
      expect(() => requireRole(actor, "ADMIN")).toThrow(
        "Insufficient role: requires ADMIN"
      );
    });

    it("should throw if no org context", () => {
      const actor = makeActor({ orgId: undefined, roles: undefined });
      expect(() => requireRole(actor, "MEMBER")).toThrow(
        "Organization context required"
      );
    });
  });

  describe("getEntitlement", () => {
    it("should return FREE entitlement when no DB record exists", async () => {
      mockFindUnique.mockResolvedValue(null);

      const ent = await getEntitlement(makeActor());

      expect(ent.tier).toBe(EntitlementTier.FREE);
      expect(ent.isActive).toBe(true);
      expect(mockFindUnique).toHaveBeenCalledWith({
        where: {
          scopeType_scopeId: {
            scopeType: ScopeType.USER,
            scopeId: "user-1",
          },
        },
      });
    });

    it("should scope to ORG when orgId is set", async () => {
      mockFindUnique.mockResolvedValue(null);

      await getEntitlement(makeActor({ orgId: "org-1" }));

      expect(mockFindUnique).toHaveBeenCalledWith({
        where: {
          scopeType_scopeId: {
            scopeType: ScopeType.ORG,
            scopeId: "org-1",
          },
        },
      });
    });

    it("should return PRO entitlement when active", async () => {
      mockFindUnique.mockResolvedValue({
        tier: EntitlementTier.PRO,
        status: EntitlementStatus.ACTIVE,
        limitsJson: { pdfsPerMonth: 100 },
        periodEnd: new Date("2026-03-01"),
      });

      const ent = await getEntitlement(makeActor());

      expect(ent.tier).toBe(EntitlementTier.PRO);
      expect(ent.isActive).toBe(true);
      expect(ent.limits.pdfsPerMonth).toBe(100);
    });

    it("should fall back to FREE when subscription is canceled", async () => {
      mockFindUnique.mockResolvedValue({
        tier: EntitlementTier.PRO,
        status: EntitlementStatus.CANCELED,
        limitsJson: { pdfsPerMonth: 100 },
        periodEnd: null,
      });

      const ent = await getEntitlement(makeActor());

      expect(ent.tier).toBe(EntitlementTier.FREE);
      expect(ent.isActive).toBe(true);
    });
  });

  describe("requireEntitlement", () => {
    it("should pass if actor meets minimum tier", async () => {
      mockFindUnique.mockResolvedValue({
        tier: EntitlementTier.PRO,
        status: EntitlementStatus.ACTIVE,
        limitsJson: {},
        periodEnd: null,
      });

      await expect(
        requireEntitlement(makeActor(), { minTier: EntitlementTier.PRO })
      ).resolves.not.toThrow();
    });

    it("should throw if actor is below minimum tier", async () => {
      mockFindUnique.mockResolvedValue(null);

      await expect(
        requireEntitlement(makeActor(), { minTier: EntitlementTier.PRO })
      ).rejects.toThrow("Upgrade required");
    });
  });

  describe("hasMinimumTier", () => {
    it("FREE >= FREE", () => {
      expect(hasMinimumTier(EntitlementTier.FREE, EntitlementTier.FREE)).toBe(true);
    });
    it("PRO >= FREE", () => {
      expect(hasMinimumTier(EntitlementTier.PRO, EntitlementTier.FREE)).toBe(true);
    });
    it("FREE < PRO", () => {
      expect(hasMinimumTier(EntitlementTier.FREE, EntitlementTier.PRO)).toBe(false);
    });
    it("PRO >= PRO", () => {
      expect(hasMinimumTier(EntitlementTier.PRO, EntitlementTier.PRO)).toBe(true);
    });
  });
});
