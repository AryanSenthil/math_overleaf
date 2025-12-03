import { Router, Request, Response } from "express";
import { extractHandwriting } from "../services/anthropic.js";

const router = Router();

interface HandwritingRequestBody {
  image: string;
  mimeType?: string;
}

router.post("/", async (req: Request<object, object, HandwritingRequestBody>, res: Response) => {
  const { image } = req.body;

  if (!image) {
    res.status(400).json({ error: "No image provided" });
    return;
  }

  try {
    const latex = await extractHandwriting(image);
    res.json({ success: true, latex });
  } catch (error: unknown) {
    console.error("Handwriting error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    res.status(500).json({ error: errorMessage });
  }
});

export default router;
