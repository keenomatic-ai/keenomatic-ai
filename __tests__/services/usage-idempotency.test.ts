import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AuthContext } from "@/auth/adapter";
import { IdentityProvider, DocumentStatus, UsageMetric } from "@/generated/prisma/enums";

// ---------------------------------------------------------------------------
// Hoisted mocks
// ---------------------------------------------------------------------------

const {
  mockDocFindFirst,
  mockDocUpdate,
  mockUsageLedgerCreate,
  mockTransaction,
  mockRequireProcessingAllowance,
} = vi.hoisted(() => ({
  mockDocFindFirst: vi.fn(),
  mockDocUpdate: vi.fn(),
  mockUsageLedgerCreate: vi.fn(),
  mockTransaction: vi.fn(),
  mockRequireProcessingAllowance: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    $transaction: mockTransaction,
    document: {
      create: vi.fn(),
      findFirst: mockDocFindFirst,
      findMany: vi.fn(),
      delete: vi.fn(),
      update: mockDocUpdate,
    },
    usageLedger: {
      create: mockUsageLedgerCreate,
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

import { recordDocumentUsage } from "@/services/documents";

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

describe("recordDocumentUsage — idempotency", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireProcessingAllowance.mockResolvedValue({ ent: {}, scope: {} });
  });

  it("should record usage and stamp usageRecordedAt when not yet recorded", async () => {
    // $transaction receives a callback; we execute it with a mock tx
    mockTransaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        document: {
          findFirst: mockDocFindFirst,
          update: mockDocUpdate,
        },
        usageLedger: {
          create: mockUsageLedgerCreate,
        },
      };
      return cb(tx);
    });

    mockDocFindFirst.mockResolvedValue({
      id: "doc-1",
      scopeType: "USER",
      scopeId: "user-1",
      createdByUserId: "user-1",
      title: "Test",
      status: DocumentStatus.COMPLETED,
      pageCount: 5,
      usageRecordedAt: null, // Not yet recorded
      createdAt: new Date(),
    });
    mockDocUpdate.mockResolvedValue({});
    mockUsageLedgerCreate.mockResolvedValue({});

    const result = await recordDocumentUsage(makeActor(), "doc-1");

    expect(result).toBe(true);

    // Should create two usage rows: 1 PDF + 5 pages
    expect(mockUsageLedgerCreate).toHaveBeenCalledTimes(2);

    // Verify PDF usage
    expect(mockUsageLedgerCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        metric: UsageMetric.PDFS_PROCESSED,
        amount: 1,
        refType: "document",
        refId: "doc-1",
      }),
    });

    // Verify page usage
    expect(mockUsageLedgerCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        metric: UsageMetric.PAGES_PROCESSED,
        amount: 5,
        refType: "document",
        refId: "doc-1",
      }),
    });

    // Should stamp usageRecordedAt
    expect(mockDocUpdate).toHaveBeenCalledWith({
      where: { id: "doc-1" },
      data: { usageRecordedAt: expect.any(Date) },
    });
  });

  it("should return false without recording when usage already recorded", async () => {
    mockTransaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        document: {
          findFirst: mockDocFindFirst,
          update: mockDocUpdate,
        },
        usageLedger: {
          create: mockUsageLedgerCreate,
        },
      };
      return cb(tx);
    });

    mockDocFindFirst.mockResolvedValue({
      id: "doc-1",
      scopeType: "USER",
      scopeId: "user-1",
      createdByUserId: "user-1",
      title: "Test",
      status: DocumentStatus.COMPLETED,
      pageCount: 5,
      usageRecordedAt: new Date("2026-01-15"), // Already recorded
      createdAt: new Date(),
    });

    const result = await recordDocumentUsage(makeActor(), "doc-1");

    expect(result).toBe(false);
    expect(mockUsageLedgerCreate).not.toHaveBeenCalled();
    expect(mockDocUpdate).not.toHaveBeenCalled();
  });

  it("should throw if document not found in scope", async () => {
    mockTransaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        document: {
          findFirst: mockDocFindFirst,
          update: mockDocUpdate,
        },
        usageLedger: {
          create: mockUsageLedgerCreate,
        },
      };
      return cb(tx);
    });

    mockDocFindFirst.mockResolvedValue(null);

    await expect(
      recordDocumentUsage(makeActor(), "doc-not-in-scope")
    ).rejects.toThrow("Document not found in scope");
  });

  it("should default pageCount to 1 when null", async () => {
    mockTransaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        document: {
          findFirst: mockDocFindFirst,
          update: mockDocUpdate,
        },
        usageLedger: {
          create: mockUsageLedgerCreate,
        },
      };
      return cb(tx);
    });

    mockDocFindFirst.mockResolvedValue({
      id: "doc-2",
      scopeType: "USER",
      scopeId: "user-1",
      createdByUserId: "user-1",
      title: "No pages",
      status: DocumentStatus.COMPLETED,
      pageCount: null,
      usageRecordedAt: null,
      createdAt: new Date(),
    });
    mockDocUpdate.mockResolvedValue({});
    mockUsageLedgerCreate.mockResolvedValue({});

    const result = await recordDocumentUsage(makeActor(), "doc-2");

    expect(result).toBe(true);

    // Should record 1 page as default
    expect(mockUsageLedgerCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        metric: UsageMetric.PAGES_PROCESSED,
        amount: 1,
      }),
    });
  });
});
