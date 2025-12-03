import { Router, Request, Response } from "express";
import multer from "multer";
import fs from "fs/promises";
import path from "path";
import { prisma } from "../lib/prisma.js";

const upload = multer({ dest: "uploads/" });
const router = Router();

// Ensure uploads directory exists
fs.mkdir("uploads", { recursive: true }).catch(() => {});

interface UploadRequestBody {
  sessionId?: string;
  userId: string;
}

router.post(
  "/",
  upload.single("file"),
  async (req: Request<object, object, UploadRequestBody>, res: Response) => {
    const { sessionId, userId } = req.body;
    const file = req.file;

    if (!file) {
      res.status(400).json({ error: "No file provided" });
      return;
    }

    try {
      // Generate a local file ID (Claude doesn't have a file upload API like OpenAI)
      const localFileId = `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;

      // Ensure user exists
      await prisma.user.upsert({
        where: { id: userId },
        update: {},
        create: { id: userId },
      });

      // Save to database
      const dbFile = await prisma.file.create({
        data: {
          userId,
          openaiFileId: localFileId,
          filename: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
        },
      });

      // Link to session if provided
      if (sessionId) {
        await prisma.sessionFile.create({
          data: {
            sessionId,
            fileId: dbFile.id,
          },
        });
      }

      // Clean up temp file
      await fs.unlink(file.path);

      res.json({
        success: true,
        fileId: dbFile.id,
        openaiFileId: localFileId,
        filename: file.originalname,
      });
    } catch (error: unknown) {
      console.error("Upload error:", error);
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      res.status(500).json({ error: errorMessage });
    }
  }
);

// Read saved image back as base64 (for pasted screenshots)
router.get("/read-image", async (req: Request, res: Response) => {
  const filePath = req.query.path as string;

  if (!filePath) {
    res.status(400).json({ error: "No file path provided" });
    return;
  }

  // Security: ensure path is within uploads directory
  const normalizedPath = path.normalize(filePath);
  if (!normalizedPath.startsWith("uploads")) {
    res.status(403).json({ error: "Invalid file path" });
    return;
  }

  try {
    const buffer = await fs.readFile(filePath);
    const base64 = buffer.toString("base64");

    // Determine mime type from extension
    const ext = path.extname(filePath).toLowerCase();
    const mimeMap: Record<string, string> = {
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".gif": "image/gif",
      ".webp": "image/webp",
    };
    const mimeType = mimeMap[ext] || "image/png";

    // Clean up the temp file
    await fs.unlink(filePath).catch(() => {});

    res.json({ base64, mimeType });
  } catch (error: unknown) {
    console.error("Read image error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    res.status(500).json({ error: errorMessage });
  }
});

// Save base64 image to file (for pasted screenshots)
interface SaveImageBody {
  base64: string;
  mimeType: string;
  filename: string;
}

router.post("/save-image", async (req: Request<object, object, SaveImageBody>, res: Response) => {
  const { base64, mimeType, filename } = req.body;

  if (!base64) {
    res.status(400).json({ error: "No image data provided" });
    return;
  }

  try {
    // Determine file extension from mime type
    const extMap: Record<string, string> = {
      "image/png": ".png",
      "image/jpeg": ".jpg",
      "image/jpg": ".jpg",
      "image/gif": ".gif",
      "image/webp": ".webp",
    };
    const ext = extMap[mimeType] || ".png";

    // Create unique filename
    const savedFilename = `screenshot-${Date.now()}${ext}`;
    const filePath = path.join("uploads", savedFilename);

    // Decode base64 and write to file
    const buffer = Buffer.from(base64, "base64");
    await fs.writeFile(filePath, buffer);

    res.json({
      success: true,
      filePath,
      filename: filename || savedFilename,
      mimeType,
    });
  } catch (error: unknown) {
    console.error("Save image error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    res.status(500).json({ error: errorMessage });
  }
});

export default router;
