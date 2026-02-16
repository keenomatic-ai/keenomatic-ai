"use client";

import { useState } from "react";

export function PortalButton() {
  const [loading, setLoading] = useState(false);

  async function handlePortal() {
    setLoading(true);
    try {
      const res = await fetch("/api/stripe/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      if (!res.ok) {
        const body = await res.json();
        const message = body?.error?.message ?? body?.error ?? "Failed to create portal session";
        throw new Error(typeof message === "string" ? message : "Failed to create portal session");
      }

      const { url } = await res.json();
      window.location.href = url;
    } catch (err) {
      console.error("Portal error:", err);
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      alert(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={handlePortal}
      disabled={loading}
      className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
    >
      {loading ? "Loading..." : "Manage Subscription"}
    </button>
  );
}
