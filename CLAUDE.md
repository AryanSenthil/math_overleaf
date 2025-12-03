# CLAUDE.md

> **Claude Code**: Use **Opus model** for this repository.

## Project Overview

**Math Solver Pro** - Real-time physics math solver using Claude Sonnet 4, PostgreSQL, React, and KaTeX.

**Philosophy**: Accuracy over cost, zero friction (paste/voice/upload), persistent context.

## Tech Stack

- **Frontend**: React 18, Vite, TypeScript, KaTeX, Tailwind, Zustand
- **Backend**: Node.js, Express, Prisma ORM, PostgreSQL
- **AI**: Anthropic Claude Sonnet 4 via `@anthropic-ai/sdk`
- **Streaming**: Server-Sent Events (SSE)

## Commands

```bash
npm install              # Install dependencies
npm run dev              # Start dev (frontend + backend)
npm run server           # Backend only
npm run client           # Frontend only
npm run build            # Production build
npx prisma migrate dev   # Run migrations
npx prisma studio        # Database GUI
```

## Project Structure

```
src/
├── server/
│   ├── index.ts              # Express server
│   ├── lib/anthropic.ts      # Anthropic client (claude-sonnet-4)
│   ├── lib/prisma.ts         # Prisma client
│   ├── services/anthropic.ts # Streaming, image analysis, title gen
│   ├── prompts/math-system.ts# System prompt
│   └── routes/
│       ├── chat.ts           # SSE streaming chat + regenerate
│       ├── sessions.ts       # Session CRUD
│       ├── upload.ts         # File upload + screenshot save
│       ├── handwriting.ts    # OCR
│       └── variables.ts      # Variable management
├── components/
│   ├── ChatPanel/            # Chat UI with voice, paste, regenerate
│   ├── EquationPanel/        # KaTeX equation display with dividers
│   ├── TabBar/               # Session tabs
│   └── Layout.tsx            # Main layout
├── stores/sessionStore.ts    # Zustand state
├── types/index.ts            # TypeScript types
└── utils/extract.ts          # Equation/variable extraction
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/chat` | POST | SSE streaming chat |
| `/api/chat/regenerate` | POST | Regenerate last AI response |
| `/api/sessions` | GET/POST | List/create sessions |
| `/api/sessions/:id` | GET/PATCH/DELETE | Session CRUD |
| `/api/upload` | POST | File upload (multer) |
| `/api/upload/save-image` | POST | Save base64 image to file |
| `/api/upload/read-image` | GET | Read saved image back as base64 |
| `/api/handwriting` | POST | Handwriting OCR |
| `/api/variables` | GET/POST/DELETE | Variable management |

## Database Schema (Prisma)

- **User**: id, email, sessions[], files[]
- **Session**: id, userId, title, messages[], equations[], variables[]
- **Message**: id, sessionId, role, content, chatText, hasImage, hasFile
- **Equation**: id, sessionId, number, latex, label, sourceMsg
- **Variable**: id, sessionId, symbol, name, expression
- **File**: id, userId, openaiFileId, filename, mimeType

## Key Implementation Details

### Claude Integration
```typescript
// Uses anthropic.messages.stream() for streaming responses
const stream = await anthropic.messages.stream({
  model: "claude-sonnet-4-20250514",
  max_tokens: 8192,
  system: systemPrompt,
  messages: [...]
});

for await (const event of stream) {
  if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
    yield event.delta.text;
  }
}
```

### Equation Extraction (`src/utils/extract.ts`)
- Equations in `$$...$$` render inline in chat AND extract to equation panel
- Sequential auto-numbering (1, 2, 3...) - ignores any `\tag{}` numbers
- Non-numeric `\tag{}` values preserved as labels
- `sourceMsg` tracks which message each equation came from

### Equation Panel Dividers
- Black horizontal line separates equations from different AI responses
- Requires `sourceMsg` field in equations query (sessions.ts)
- Logic in `EquationList.tsx`: shows divider when `prevEq.sourceMsg !== eq.sourceMsg`

### Screenshot/Paste Handling
- Pasted images are saved to `uploads/` folder first via `/api/upload/save-image`
- Then read back via `/api/upload/read-image` for processing
- This "save then read" approach fixes reliability issues with direct base64 handling

### Regenerate Response
- "Regenerate" button appears below last assistant message
- Calls `/api/chat/regenerate` endpoint
- Deletes last assistant message + its equations from DB
- Re-runs the prompt to get fresh response
- Updates equation panel by filtering out old equations

### System Prompt (`src/server/prompts/math-system.ts`)
- Physicist-style compact derivations
- Equations inline with brief text bridges
- **No equation numbers in chat** - panel handles numbering automatically
- **No `\tag{}` usage** - cleaner output
- Natural equation references ("substituting into the energy equation...")

### Auto-Generated Titles
- On first message, generates title using claude-haiku-4
- Titles like "Orbital Velocity Derivation", "Entropy Calculation"

## Environment Variables

```env
ANTHROPIC_API_KEY=sk-ant-...
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/mathsolver
PORT=3000
NODE_ENV=development
```

## Quick Start

```bash
# Start PostgreSQL
docker run --name mathsolver-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=mathsolver -p 5432:5432 -d postgres:16

# Setup & run
npm install
npx prisma migrate dev
npm run dev
```

## Recent Changes (Session Summary)

### Migrated: OpenAI to Claude API
- **Before**: Used OpenAI GPT-5.1 via `openai` package
- **After**: Uses Anthropic Claude Sonnet 4 via `@anthropic-ai/sdk`
- **Changes**:
  - Replaced `openai.chat.completions.create()` with `anthropic.messages.stream()`
  - System prompt now passed as separate `system` parameter (Claude style)
  - Image handling uses Claude's `type: "image"` with base64 source format
  - Title generation uses claude-haiku-4 (fast model)

### Fixed: Equation Numbering
- **Problem**: Equations showed random numbers like "1, 1, 2, 2, 3, 4, 6, 5"
- **Cause**: AI's `\tag{N}` numbers were used directly instead of sequential numbering
- **Fix**: `extract.ts` now always uses `autoNum++` for display, ignoring numeric tags

### Fixed: Equation Panel Dividers
- **Problem**: Black divider lines between message groups weren't showing
- **Cause**: `sourceMsg` field wasn't included in sessions.ts query
- **Fix**: Added `sourceMsg: true` to equations select in GET `/api/sessions/:id`

### Updated: System Prompt
- Removed instruction to use `\tag{}` for numbering
- Added explicit "do NOT reference equations by number" rule
- Cleaner AI output without confusing number references

### Added: Screenshot Save-to-File
- Pasted screenshots now save to `uploads/` folder before processing
- New endpoints: `/api/upload/save-image` and `/api/upload/read-image`
- Fixes reliability issues with clipboard image handling

### Added: Regenerate Response
- "Regenerate" button on last assistant message
- Backend endpoint `/api/chat/regenerate`
- Deletes old response, generates new one, updates equations
