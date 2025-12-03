import Anthropic from "@anthropic-ai/sdk";
import { anthropic, MODELS } from "../lib/anthropic.js";
import { buildMathSystemPrompt } from "../prompts/math-system.js";
import type {
  ChatMessage,
  VariableStore,
  Attachment,
} from "../../types/index.js";

// Generate a short title for the chat based on the conversation
export async function generateChatTitle(
  userMessage: string,
  assistantResponse: string
): Promise<string> {
  try {
    const response = await anthropic.messages.create({
      model: MODELS.TITLE_GEN,
      max_tokens: 50,
      messages: [
        {
          role: "user",
          content: `Generate a very short title (3-6 words max) for this physics/math conversation.
Be specific about the topic. Examples: "Entropy Derivation", "Orbital Velocity Calc", "Maxwell-Boltzmann Distribution", "Harmonic Oscillator Energy".
Return ONLY the title, nothing else.

User asked: "${userMessage.slice(0, 200)}"
Assistant started with: "${assistantResponse.slice(0, 300)}"`,
        },
      ],
    });

    const textBlock = response.content.find((block) => block.type === "text");
    const title = textBlock?.type === "text" ? textBlock.text.trim() : "New Problem";
    // Clean up any quotes that might be in the response
    return title.replace(/^["']|["']$/g, "").slice(0, 50);
  } catch (error) {
    console.error("Failed to generate title:", error);
    return userMessage.slice(0, 50) + (userMessage.length > 50 ? "..." : "");
  }
}

// Streaming text response using messages API
export async function* streamChatResponse(
  messages: ChatMessage[],
  variables: VariableStore
): AsyncGenerator<string> {
  const systemPrompt = buildMathSystemPrompt(variables);

  const apiMessages: Anthropic.MessageParam[] = messages.map((m) => ({
    role: m.role as "user" | "assistant",
    content: m.content as string,
  }));

  const stream = await anthropic.messages.stream({
    model: MODELS.PRIMARY,
    max_tokens: 8192,
    system: systemPrompt,
    messages: apiMessages,
  });

  for await (const event of stream) {
    if (
      event.type === "content_block_delta" &&
      event.delta.type === "text_delta"
    ) {
      yield event.delta.text;
    }
  }
}

// Handle pasted screenshots and handwritten math
export async function* streamImageAnalysis(
  base64Image: string,
  mimeType: string,
  prompt: string
): AsyncGenerator<string> {
  // Map common MIME types to Claude's supported media types
  const mediaType = mimeType as "image/jpeg" | "image/png" | "image/gif" | "image/webp";

  const stream = await anthropic.messages.stream({
    model: MODELS.PRIMARY,
    max_tokens: 8192,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: {
              type: "base64",
              media_type: mediaType,
              data: base64Image,
            },
          },
          {
            type: "text",
            text: prompt,
          },
        ],
      },
    ],
  });

  for await (const event of stream) {
    if (
      event.type === "content_block_delta" &&
      event.delta.type === "text_delta"
    ) {
      yield event.delta.text;
    }
  }
}

// Specialized handwriting extraction
export async function extractHandwriting(base64Image: string): Promise<string> {
  const response = await anthropic.messages.create({
    model: MODELS.PRIMARY,
    max_tokens: 4096,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: {
              type: "base64",
              media_type: "image/png",
              data: base64Image,
            },
          },
          {
            type: "text",
            text: `Extract ALL mathematical expressions from this handwritten image.
Return ONLY valid LaTeX wrapped in $$...$$ delimiters.
Preserve the original structure and grouping.
If multiple equations, separate them clearly.`,
          },
        ],
      },
    ],
  });

  const textBlock = response.content.find((block) => block.type === "text");
  return textBlock?.type === "text" ? textBlock.text : "";
}

// Stream analysis of uploaded file (placeholder - Claude doesn't have file upload API like OpenAI)
export async function* streamFileAnalysis(
  _fileId: string,
  query: string
): AsyncGenerator<string> {
  const stream = await anthropic.messages.stream({
    model: MODELS.PRIMARY,
    max_tokens: 8192,
    messages: [
      {
        role: "user",
        content: `Analyze this request about an uploaded file: ${query}

Note: Direct file analysis requires uploading file content. Please describe what equations or content you're looking for and I'll help extract and work with them.`,
      },
    ],
  });

  for await (const event of stream) {
    if (
      event.type === "content_block_delta" &&
      event.delta.type === "text_delta"
    ) {
      yield event.delta.text;
    }
  }
}

// Query uploaded file for specific equations (placeholder)
export async function queryFileForEquations(
  _fileId: string,
  topic: string
): Promise<string> {
  const response = await anthropic.messages.create({
    model: MODELS.PRIMARY,
    max_tokens: 4096,
    messages: [
      {
        role: "user",
        content: `Find all equations related to "${topic}".
Extract them as LaTeX wrapped in $$...$$.
Include the equation name/number from the document if available.
List any variables defined and their meanings.`,
      },
    ],
  });

  const textBlock = response.content.find((block) => block.type === "text");
  return textBlock?.type === "text" ? textBlock.text : "";
}

// Combined multimodal input handling
export async function* streamMultimodalChat(
  textMessage: string,
  attachments: Attachment[],
  previousMessages: ChatMessage[],
  variables: VariableStore,
  nextEqNum: number = 1
): AsyncGenerator<string> {
  const systemPrompt = buildMathSystemPrompt(variables, nextEqNum);

  // Build the user message content
  type ContentPart =
    | { type: "text"; text: string }
    | {
        type: "image";
        source: {
          type: "base64";
          media_type: "image/jpeg" | "image/png" | "image/gif" | "image/webp";
          data: string;
        };
      };

  const userContent: ContentPart[] = [];

  // Add images first
  for (const att of attachments) {
    if (att.type === "image" && att.data && att.mimeType) {
      const mediaType = att.mimeType as "image/jpeg" | "image/png" | "image/gif" | "image/webp";
      userContent.push({
        type: "image",
        source: {
          type: "base64",
          media_type: mediaType,
          data: att.data,
        },
      });
    }
  }

  // Add text
  if (textMessage) {
    userContent.push({ type: "text", text: textMessage });
  }

  // Build messages array - Claude requires alternating user/assistant messages
  const apiMessages: Anthropic.MessageParam[] = [];

  for (const m of previousMessages) {
    apiMessages.push({
      role: m.role as "user" | "assistant",
      content: m.content as string,
    });
  }

  // Add current user message
  if (userContent.length > 0) {
    if (userContent.length === 1 && userContent[0].type === "text") {
      apiMessages.push({ role: "user", content: userContent[0].text });
    } else {
      apiMessages.push({ role: "user", content: userContent });
    }
  }

  const stream = await anthropic.messages.stream({
    model: MODELS.PRIMARY,
    max_tokens: 16000,
    thinking: {
      type: "enabled",
      budget_tokens: 10000,
    },
    system: systemPrompt,
    messages: apiMessages,
  });

  for await (const event of stream) {
    if (event.type === "content_block_delta") {
      // Only yield text deltas, not thinking deltas
      if (event.delta.type === "text_delta") {
        yield event.delta.text;
      }
      // Skip thinking_delta - we don't show internal reasoning to user
    }
  }
}
