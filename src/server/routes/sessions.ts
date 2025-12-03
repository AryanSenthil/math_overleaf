import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma.js";

const router = Router();

// List all sessions (tabs) for a user
router.get("/", async (req: Request, res: Response) => {
  const { userId } = req.query;

  if (!userId || typeof userId !== "string") {
    res.status(400).json({ error: "userId required" });
    return;
  }

  const sessions = await prisma.session.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      updatedAt: true,
      _count: { select: { messages: true, equations: true } },
    },
  });

  res.json(sessions);
});

// Create new session (new tab)
router.post("/", async (req: Request, res: Response) => {
  const { userId, title } = req.body;

  if (!userId) {
    res.status(400).json({ error: "userId required" });
    return;
  }

  // Ensure user exists (create if not)
  await prisma.user.upsert({
    where: { id: userId },
    update: {},
    create: { id: userId },
  });

  const session = await prisma.session.create({
    data: {
      userId,
      title: title || "New Problem",
    },
  });

  res.json(session);
});

// Get session with full context (for loading a tab)
router.get("/:id", async (req: Request, res: Response) => {
  const session = await prisma.session.findUnique({
    where: { id: req.params.id },
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          role: true,
          content: true, // Full content with equations inline
          chatText: true,
          hasImage: true,
          hasFile: true,
          createdAt: true,
        },
      },
      equations: {
        orderBy: { number: "asc" },
        select: {
          id: true,
          number: true,
          latex: true,
          label: true,
          sourceMsg: true,
        },
      },
      variables: {
        select: {
          id: true,
          symbol: true,
          name: true,
          expression: true,
        },
      },
      files: {
        include: {
          file: {
            select: {
              id: true,
              filename: true,
              openaiFileId: true,
            },
          },
        },
      },
    },
  });

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  res.json(session);
});

// Update session title
router.patch("/:id", async (req: Request, res: Response) => {
  const { title } = req.body;

  const session = await prisma.session.update({
    where: { id: req.params.id },
    data: { title },
  });

  res.json(session);
});

// Delete session
router.delete("/:id", async (req: Request, res: Response) => {
  await prisma.session.delete({
    where: { id: req.params.id },
  });

  res.json({ success: true });
});

// Search across all sessions for a user
router.get("/search/messages", async (req: Request, res: Response) => {
  const { userId, query } = req.query;

  if (!userId || !query || typeof userId !== "string" || typeof query !== "string") {
    res.status(400).json({ error: "userId and query required" });
    return;
  }

  const results = await prisma.message.findMany({
    where: {
      session: { userId },
      OR: [
        { content: { contains: query, mode: "insensitive" } },
        { chatText: { contains: query, mode: "insensitive" } },
      ],
    },
    include: {
      session: { select: { id: true, title: true } },
    },
    take: 20,
    orderBy: { createdAt: "desc" },
  });

  res.json(results);
});

export default router;
