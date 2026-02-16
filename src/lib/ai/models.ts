import { ChatOpenAI } from "@langchain/openai";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

// ---------------------------------------------------------------------------
// Model configuration — the ONLY file to edit when swapping providers.
//
// To switch from OpenAI to Anthropic:
//   1. npm install @langchain/anthropic
//   2. import { ChatAnthropic } from "@langchain/anthropic"
//   3. Replace the ChatOpenAI calls below with ChatAnthropic
//
// To switch to Google Gemini:
//   1. npm install @langchain/google-genai
//   2. import { ChatGoogleGenerativeAI } from "@langchain/google-genai"
//   3. Replace the ChatOpenAI calls below
//
// All providers implement BaseChatModel — the rest of the pipeline is unchanged.
// ---------------------------------------------------------------------------

export type ModelRole = "extraction" | "analysis" | "summary";

/**
 * Instantiate a chat model for a given role.
 * Centralised here so the pipeline never directly imports a provider.
 */
function createModel(
  modelName: string,
  temperature: number = 0
): BaseChatModel {
  return new ChatOpenAI({
    model: modelName,
    temperature,
    // Provider-specific options go here
    // maxTokens: 4096,
  });
}

/**
 * Model registry — maps each pipeline role to a concrete model instance.
 * Change the model names or swap createModel() to a different provider.
 */
export const models: Record<ModelRole, BaseChatModel> = {
  extraction: createModel("gpt-4o-mini", 0),
  analysis: createModel("gpt-4o", 0),
  summary: createModel("gpt-4o-mini", 0.3),
};

/**
 * Get a model by role. Useful when you need the model outside the pipeline.
 */
export function getModel(role: ModelRole): BaseChatModel {
  return models[role];
}
