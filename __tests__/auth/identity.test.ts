import { describe, it, expect, vi, beforeEach } from "vitest";
import { resolveOrCreateUser } from "@/auth/identity";
import { IdentityProvider } from "@/generated/prisma/enums";

// ---------------------------------------------------------------------------
// Mock Prisma
// ---------------------------------------------------------------------------

const mockFindUnique = vi.fn();
const mockFindFirst = vi.fn();
const mockCreate = vi.fn();

const mockTx = {
  userIdentity: {
    findUnique: mockFindUnique,
    create: vi.fn(),
  },
  user: {
    findFirst: mockFindFirst,
    create: mockCreate,
  },
};

vi.mock("@/lib/db", () => ({
  db: {
    userIdentity: {
      findUnique: vi.fn(),
    },
    $transaction: vi.fn(async (fn: (tx: typeof mockTx) => Promise<unknown>) => {
      return fn(mockTx);
    }),
  },
}));

// Import after mock
const { db } = await import("@/lib/db");

describe("Identity Resolution", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return existing user if identity already exists", async () => {
    (db.userIdentity.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      userId: "existing-user-id",
    });

    const result = await resolveOrCreateUser({
      provider: IdentityProvider.CLERK,
      providerUserId: "clerk_123",
      email: "user@example.com",
      emailVerified: true,
    });

    expect(result).toEqual({
      internalUserId: "existing-user-id",
      isNewUser: false,
    });
  });

  it("should link identity to existing user by verified email", async () => {
    // No existing identity
    (db.userIdentity.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    // Race check inside transaction also null
    mockFindUnique.mockResolvedValue(null);
    // But there's an existing user with that email
    mockFindFirst.mockResolvedValue({ id: "email-matched-user-id" });

    const result = await resolveOrCreateUser({
      provider: IdentityProvider.CLERK,
      providerUserId: "clerk_456",
      email: "existing@example.com",
      emailVerified: true,
    });

    expect(result).toEqual({
      internalUserId: "email-matched-user-id",
      isNewUser: false,
    });
    // Should have created an identity linking to the existing user
    expect(mockTx.userIdentity.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "email-matched-user-id",
        provider: IdentityProvider.CLERK,
        providerUserId: "clerk_456",
        emailVerified: true,
      }),
    });
  });

  it("should NOT link by email if email is not verified (account takeover prevention)", async () => {
    (db.userIdentity.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    mockFindUnique.mockResolvedValue(null);
    // Even though there's a user with this email...
    mockFindFirst.mockResolvedValue({ id: "should-not-link" });
    // Create a new user instead
    mockCreate.mockResolvedValue({ id: "brand-new-user-id" });

    const result = await resolveOrCreateUser({
      provider: IdentityProvider.AUTH0,
      providerUserId: "auth0_789",
      email: "unverified@example.com",
      emailVerified: false,
    });

    expect(result).toEqual({
      internalUserId: "brand-new-user-id",
      isNewUser: true,
    });
    // findFirst (email lookup) should NOT have been called
    expect(mockFindFirst).not.toHaveBeenCalled();
  });

  it("should create new user when no identity and no email match", async () => {
    (db.userIdentity.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    mockFindUnique.mockResolvedValue(null);
    mockFindFirst.mockResolvedValue(null);
    mockCreate.mockResolvedValue({ id: "new-user-id" });

    const result = await resolveOrCreateUser({
      provider: IdentityProvider.CLERK,
      providerUserId: "clerk_new",
      email: "brand-new@example.com",
      emailVerified: true,
    });

    expect(result).toEqual({
      internalUserId: "new-user-id",
      isNewUser: true,
    });
  });

  it("should handle race condition (identity created between checks)", async () => {
    (db.userIdentity.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    // Inside transaction, the race check finds it was created by another request
    mockFindUnique.mockResolvedValue({ userId: "raced-user-id" });

    const result = await resolveOrCreateUser({
      provider: IdentityProvider.CLERK,
      providerUserId: "clerk_race",
      email: "race@example.com",
      emailVerified: true,
    });

    expect(result).toEqual({
      internalUserId: "raced-user-id",
      isNewUser: false,
    });
    // Should NOT have created anything
    expect(mockCreate).not.toHaveBeenCalled();
  });
});
