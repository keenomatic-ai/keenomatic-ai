import { describe, it, expect } from "vitest";
import { actorScope } from "@/auth/scope";
import type { AuthContext } from "@/auth/adapter";
import { IdentityProvider, ScopeType } from "@/generated/prisma/enums";

function makeActor(overrides?: Partial<AuthContext>): AuthContext {
  return {
    internalUserId: "user-abc",
    email: "test@example.com",
    provider: IdentityProvider.CLERK,
    providerUserId: "clerk_123",
    ...overrides,
  };
}

describe("actorScope", () => {
  it("should return USER scope when no orgId is set", () => {
    const scope = actorScope(makeActor());
    expect(scope).toEqual({ scopeType: ScopeType.USER, scopeId: "user-abc" });
  });

  it("should return ORG scope when orgId is set", () => {
    const scope = actorScope(makeActor({ orgId: "org-42" }));
    expect(scope).toEqual({ scopeType: ScopeType.ORG, scopeId: "org-42" });
  });

  it("should prefer orgId over internalUserId", () => {
    const scope = actorScope(
      makeActor({ internalUserId: "user-abc", orgId: "org-99" })
    );
    expect(scope.scopeType).toBe(ScopeType.ORG);
    expect(scope.scopeId).toBe("org-99");
  });

  it("should use internalUserId for USER scope (not providerUserId)", () => {
    const scope = actorScope(makeActor({ internalUserId: "internal-id" }));
    expect(scope.scopeId).toBe("internal-id");
  });
});
