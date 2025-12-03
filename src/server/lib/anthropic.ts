import Anthropic from "@anthropic-ai/sdk";

export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// Model constants - use Claude Sonnet 4 for best balance of speed and quality
export const MODELS = {
  PRIMARY: "claude-sonnet-4-20250514",
  TITLE_GEN: "claude-haiku-4-20250514", // Fast model for title generation
} as const;
