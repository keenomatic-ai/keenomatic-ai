import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AuthContext } from "@/auth/adapter";
import { IdentityProvider, ScopeType, DocumentStatus } from "@/generated/prisma/enums";

// ---------------------------------------------------------------------------
// Mock Prisma — use vi.hoisted to avoid reference-before-init
// ---------------------------------------------------------------------------

const {
  mockDocCreate,
  mockDocFindMany,
  mockDocFindFirst,
  mockDocDelete,
  mockRequireProcessingAllowance,
} = vi.hoisted(() => ({
  mockDocCreate: vi.fn(),
  mockDocFindMany: vi.fn(),
  mockDocFindFirst: vi.fn(),
  mockDocDelete: vi.fn(),
  mockRequireProcessingAllowance: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    document: {
      create: mockDocCreate,
      findMany: mockDocFindMany,
      findFirst: mockDocFindFirst,
      delete: mockDocDelete,
    },
    auditLog: {
      create: vi.fn(),
    },
  },
}));

vi.mock("@/services/entitlements", () => ({
  requireProcessingAllowance: mockRequireProcessingAllowance,
}));

vi.mock("@/services/audit", () => ({
  logAuditEvent: vi.fn(),
}));

// Import after mock setup
import { createDocument, listDocuments, getDocument, deleteDocument } from "@/services/documents";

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

describe("Document Service — Tenant Scoping", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default: processing allowance passes
    mockRequireProcessingAllowance.mockResolvedValue({ ent: {}, scope: {} });
  });

  describe("createDocument", () => {
    it("should scope to USER when no orgId", async () => {
      const actor = makeActor();
      mockDocCreate.mockResolvedValue({
        id: "doc-1",
        scopeType: ScopeType.USER,
        scopeId: "user-1",
        createdByUserId: "user-1",
        title: "Test Doc",
        status: DocumentStatus.PENDING,
        createdAt: new Date(),
      });

      const doc = await createDocument(actor, { title: "Test Doc" });

      expect(mockDocCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          scopeType: ScopeType.USER,
          scopeId: "user-1",
          createdByUserId: "user-1",
          title: "Test Doc",
        }),
      });
      expect(doc.id).toBe("doc-1");
    });

    it("should scope to ORG when orgId is set", async () => {
      const actor = makeActor({ orgId: "org-99" });
      mockDocCreate.mockResolvedValue({
        id: "doc-2",
        scopeType: ScopeType.ORG,
        scopeId: "org-99",
        createdByUserId: "user-1",
        title: "Org Doc",
        status: DocumentStatus.PENDING,
        createdAt: new Date(),
      });

      await createDocument(actor, { title: "Org Doc" });

      expect(mockDocCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          scopeType: ScopeType.ORG,
          scopeId: "org-99",
          createdByUserId: "user-1",
        }),
      });
    });
  });

  describe("listDocuments", () => {
    it("should only query documents in actor's USER scope", async () => {
      mockDocFindMany.mockResolvedValue([]);

      await listDocuments(makeActor());

      expect(mockDocFindMany).toHaveBeenCalledWith({
        where: { scopeType: ScopeType.USER, scopeId: "user-1" },
        orderBy: { createdAt: "desc" },
      });
    });

    it("should only query documents in actor's ORG scope", async () => {
      mockDocFindMany.mockResolvedValue([]);

      await listDocuments(makeActor({ orgId: "org-5" }));

      expect(mockDocFindMany).toHaveBeenCalledWith({
        where: { scopeType: ScopeType.ORG, scopeId: "org-5" },
        orderBy: { createdAt: "desc" },
      });
    });
  });

  describe("getDocument", () => {
    it("should enforce scope when retrieving a document", async () => {
      mockDocFindFirst.mockResolvedValue(null);

      const result = await getDocument(makeActor(), "doc-999");

      expect(mockDocFindFirst).toHaveBeenCalledWith({
        where: {
          id: "doc-999",
          scopeType: ScopeType.USER,
          scopeId: "user-1",
        },
      });
      expect(result).toBeNull();
    });

    it("should return null for a document in different scope (tenant isolation)", async () => {
      mockDocFindFirst.mockResolvedValue(null);

      const result = await getDocument(makeActor(), "doc-from-other-user");

      expect(result).toBeNull();
    });
  });

  describe("deleteDocument", () => {
    it("should only delete documents in actor's scope", async () => {
      mockDocFindFirst.mockResolvedValue({
        id: "doc-to-delete",
        title: "Delete Me",
        status: DocumentStatus.COMPLETED,
        createdByUserId: "user-1",
        createdAt: new Date(),
      });
      mockDocDelete.mockResolvedValue({});

      const result = await deleteDocument(makeActor(), "doc-to-delete");

      expect(result).toBe(true);
      expect(mockDocFindFirst).toHaveBeenCalledWith({
        where: {
          id: "doc-to-delete",
          scopeType: ScopeType.USER,
          scopeId: "user-1",
        },
      });
      expect(mockDocDelete).toHaveBeenCalledWith({
        where: { id: "doc-to-delete" },
      });
    });

    it("should return false if document not in scope", async () => {
      mockDocFindFirst.mockResolvedValue(null);

      const result = await deleteDocument(makeActor(), "other-users-doc");

      expect(result).toBe(false);
      expect(mockDocDelete).not.toHaveBeenCalled();
    });
  });
});
