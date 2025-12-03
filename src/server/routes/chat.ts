import { Router, Request, Response } from "express";
import { streamMultimodalChat, generateChatTitle } from "../services/anthropic.js";
import { extractEquations } from "../../utils/extract.js";
import { prisma } from "../lib/prisma.js";
import type { Attachment, VariableStore } from "../../types/index.js";

const router = Router();

interface ChatRequestBody {
  sessionId: string;
  message: string;
  attachments?: Attachment[];
}

router.post("/", async (req: Request<object, object, ChatRequestBody>, res: Response) => {
  const { sessionId, message, attachments } = req.body;

  // Set SSE headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  try {
    // Load session context
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
        variables: true,
        equations: { orderBy: { number: "desc" }, take: 1 },
      },
    });

    if (!session) {
      res.write(
        `data: ${JSON.stringify({ type: "error", message: "Session not found" })}\n\n`
      );
      res.end();
      return;
    }

    // Build variable store from database
    const variables: VariableStore = session.variables.reduce(
      (acc, v) => ({
        ...acc,
        [v.symbol]: { name: v.name, expression: v.expression },
      }),
      {}
    );

    // Get next equation number
    const nextEqNum = (session.equations[0]?.number || 0) + 1;

    // Build content with image data embedded for regeneration support
    const hasImage = attachments?.some((a: Attachment) => a.type === "image") || false;
    const hasFile = attachments?.some((a: Attachment) => a.type === "file") || false;

    // Store message content with embedded image data for regeneration
    let messageContent = message;
    if (hasImage && attachments) {
      const imageAttachments = attachments.filter((a: Attachment) => a.type === "image");
      // Embed image data as JSON in a special format we can parse later
      const imageData = imageAttachments.map(a => ({
        type: "image",
        data: a.data,
        mimeType: a.mimeType
      }));
      messageContent = JSON.stringify({
        text: message,
        images: imageData
      });
    }

    // Save user message
    await prisma.message.create({
      data: {
        sessionId,
        role: "user",
        content: messageContent,
        chatText: message,
        hasImage,
        hasFile,
      },
    });

    // Build message history for context
    const messageHistory = session.messages.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }));

    // Stream response
    let fullResponse = "";
    for await (const chunk of streamMultimodalChat(
      message,
      attachments || [],
      messageHistory,
      variables,
      nextEqNum
    )) {
      fullResponse += chunk;
      res.write(`data: ${JSON.stringify({ type: "delta", content: chunk })}\n\n`);
    }

    // Extract equations from response for the equation panel
    const { equations } = extractEquations(fullResponse, nextEqNum);

    // Save assistant message with full content
    const assistantMsg = await prisma.message.create({
      data: {
        sessionId,
        role: "assistant",
        content: fullResponse,
        chatText: fullResponse,
      },
    });

    // Save extracted equations to the equation panel
    const savedEquations = [];
    for (const eq of equations) {
      const saved = await prisma.equation.create({
        data: {
          sessionId,
          number: eq.number,
          latex: eq.latex,
          label: eq.label,
          sourceMsg: assistantMsg.id,
        },
      });
      savedEquations.push(saved);
    }

    // Auto-generate session title if first message
    let newTitle: string | undefined;
    if (session.messages.length === 0) {
      // Generate a smart title based on the conversation
      newTitle = await generateChatTitle(message, fullResponse);
      await prisma.session.update({
        where: { id: sessionId },
        data: { title: newTitle },
      });
    }

    // Send completion event
    res.write(
      `data: ${JSON.stringify({
        type: "complete",
        chatText: fullResponse,
        equations: savedEquations,
        variables: [],
        newTitle,
      })}\n\n`
    );
    res.end();
  } catch (error: unknown) {
    console.error("Chat error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    res.write(
      `data: ${JSON.stringify({ type: "error", message: errorMessage })}\n\n`
    );
    res.end();
  }
});

// Regenerate last response
router.post("/regenerate", async (req: Request, res: Response) => {
  const { sessionId } = req.body;

  // Set SSE headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  try {
    // Load session context
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
        variables: true,
        equations: { orderBy: { number: "desc" }, take: 1 },
      },
    });

    if (!session) {
      res.write(
        `data: ${JSON.stringify({ type: "error", message: "Session not found" })}\n\n`
      );
      res.end();
      return;
    }

    // Need at least 2 messages (user + assistant)
    if (session.messages.length < 2) {
      res.write(
        `data: ${JSON.stringify({ type: "error", message: "No message to regenerate" })}\n\n`
      );
      res.end();
      return;
    }

    // Get the last assistant message to delete
    const lastMessage = session.messages[session.messages.length - 1];
    if (lastMessage.role !== "assistant") {
      res.write(
        `data: ${JSON.stringify({ type: "error", message: "Last message is not from assistant" })}\n\n`
      );
      res.end();
      return;
    }

    // Delete the last assistant message and its equations
    await prisma.equation.deleteMany({
      where: { sourceMsg: lastMessage.id },
    });
    await prisma.message.delete({
      where: { id: lastMessage.id },
    });

    // Build variable store from database
    const variables: VariableStore = session.variables.reduce(
      (acc, v) => ({
        ...acc,
        [v.symbol]: { name: v.name, expression: v.expression },
      }),
      {}
    );

    // Count remaining equations to get next number
    const remainingEquations = await prisma.equation.count({
      where: { sessionId },
    });
    const nextEqNum = remainingEquations + 1;

    // Get the user message that we're regenerating a response for
    const userMessage = session.messages[session.messages.length - 2];

    // Parse user message content to extract text and images
    let textContent = userMessage.content;
    let attachments: Attachment[] = [];

    if (userMessage.hasImage) {
      try {
        const parsed = JSON.parse(userMessage.content);
        if (parsed.text && parsed.images) {
          textContent = parsed.text;
          attachments = parsed.images.map((img: { data: string; mimeType: string }) => ({
            type: "image" as const,
            data: img.data,
            mimeType: img.mimeType
          }));
        }
      } catch {
        // Not JSON format, use content as-is
      }
    }

    // Build message history (excluding the deleted assistant message)
    // Also parse any embedded image messages to use just the text
    const messageHistory = session.messages.slice(0, -1).map((m) => {
      let content = m.content;
      if (m.hasImage) {
        try {
          const parsed = JSON.parse(m.content);
          if (parsed.text) {
            content = parsed.text;
          }
        } catch {
          // Not JSON format, use content as-is
        }
      }
      return {
        role: m.role as "user" | "assistant",
        content,
      };
    });

    // Stream response
    let fullResponse = "";
    for await (const chunk of streamMultimodalChat(
      textContent,
      attachments,
      messageHistory.slice(0, -1), // Exclude the last user message since it's passed separately
      variables,
      nextEqNum
    )) {
      fullResponse += chunk;
      res.write(`data: ${JSON.stringify({ type: "delta", content: chunk })}\n\n`);
    }

    // Extract equations from response
    const { equations } = extractEquations(fullResponse, nextEqNum);

    // Save new assistant message
    const assistantMsg = await prisma.message.create({
      data: {
        sessionId,
        role: "assistant",
        content: fullResponse,
        chatText: fullResponse,
      },
    });

    // Save extracted equations
    const savedEquations = [];
    for (const eq of equations) {
      const saved = await prisma.equation.create({
        data: {
          sessionId,
          number: eq.number,
          latex: eq.latex,
          label: eq.label,
          sourceMsg: assistantMsg.id,
        },
      });
      savedEquations.push(saved);
    }

    // Send completion event
    res.write(
      `data: ${JSON.stringify({
        type: "complete",
        chatText: fullResponse,
        equations: savedEquations,
        variables: [],
      })}\n\n`
    );
    res.end();
  } catch (error: unknown) {
    console.error("Regenerate error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    res.write(
      `data: ${JSON.stringify({ type: "error", message: errorMessage })}\n\n`
    );
    res.end();
  }
});

export default router;
