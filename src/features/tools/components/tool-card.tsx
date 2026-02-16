import type { ToolDefinition } from "../types";

interface ToolCardProps {
  tool: ToolDefinition;
  isAvailable: boolean;
}

export function ToolCard({ tool, isAvailable }: ToolCardProps) {
  return (
    <div
      className={`rounded-lg border border-gray-200 bg-white p-6 shadow-sm ${
        isAvailable ? "" : "opacity-60"
      }`}
    >
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">{tool.name}</h3>
          <p className="mt-1 text-sm text-gray-500">{tool.description}</p>
        </div>
        {!isAvailable && (
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
            {tool.requiredPlan}+
          </span>
        )}
      </div>
      <span className="mt-3 inline-block rounded-full bg-gray-50 px-2 py-0.5 text-xs text-gray-600">
        {tool.category}
      </span>
    </div>
  );
}
