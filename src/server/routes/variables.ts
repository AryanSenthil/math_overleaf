import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma.js";

const router = Router();

// Get all variables for a session
router.get("/", async (req: Request, res: Response) => {
  const { sessionId } = req.query;

  if (!sessionId || typeof sessionId !== "string") {
    res.status(400).json({ error: "sessionId required" });
    return;
  }

  const variables = await prisma.variable.findMany({
    where: { sessionId },
    orderBy: { createdAt: "asc" },
  });

  res.json(variables);
});

// Create or update a variable
router.post("/", async (req: Request, res: Response) => {
  const { sessionId, symbol, name, expression } = req.body;

  if (!sessionId || !symbol || !expression) {
    res.status(400).json({ error: "sessionId, symbol, and expression required" });
    return;
  }

  const variable = await prisma.variable.upsert({
    where: { sessionId_symbol: { sessionId, symbol } },
    update: { expression, name: name || symbol },
    create: { sessionId, symbol, name: name || symbol, expression },
  });

  res.json(variable);
});

// Delete a variable
router.delete("/:id", async (req: Request, res: Response) => {
  await prisma.variable.delete({
    where: { id: req.params.id },
  });

  res.json({ success: true });
});

// Clear all variables for a session
router.delete("/session/:sessionId", async (req: Request, res: Response) => {
  await prisma.variable.deleteMany({
    where: { sessionId: req.params.sessionId },
  });

  res.json({ success: true });
});

export default router;
