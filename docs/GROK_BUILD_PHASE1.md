# Grok Build Handoff — Inward (formerly Look Inside) Phase 1

Copy everything below the line into Grok Build (Composer). Attach or point it at this repo.

---

## PROMPT START

You are implementing **Phase 1** of **Inward** (previously called Look Inside) — a universal Expo 56 meditation app (iOS, Android, Web). Read `docs/PLANNING.md` for full product context. Implement only what is listed below; do not gold-plate.

### Product summary

- **App name:** Inward
- **UX:** Single chat screen. A meditation **guide** (LLM) drives the app via **client-executed tools** (timers, chips, profile updates).
- **No login.** Progress in local `profile.json`.
- **API:** Cloudflare Worker at `EXPO_PUBLIC_API_URL` — already deployed at `https://api.meditationsguide.com`. Anthropic key is **only** on the Worker. Client never sees it.
- **Stack:** Expo 56, Expo Router, NativeWind v4, TypeScript strict, React 19.
- **Docs:** https://docs.expo.dev/versions/v56.0.0/

### Already done (do not redo)

- Worker: `worker/src/index.ts` — `GET /health`, `POST /chat` streaming to Claude Sonnet (`claude-sonnet-4-20250514`)
- Worker deployed: `api.meditationsguide.com`
- `.env.local`: `EXPO_PUBLIC_API_URL=http://localhost:8787`
- `npm run worker:dev` / `worker:deploy` scripts exist

### Phase 1 scope — build this

#### 1. Profile persistence (`src/lib/profile/`)

- Install `expo-file-system` if missing.
- `PracticeProfile` type matching plan (include `schemaVersion`, `deviceId`, `guideMemory`, `milestones`, `preferences`, etc.)
- `CURRENT_SCHEMA_VERSION = 1`
- `loadProfile()` — read JSON, migrate if needed, create default if missing/corrupt
- `saveProfile()` — write atomically
- `createDefaultProfile()` — generate `deviceId` with `crypto.randomUUID()` (or `expo-crypto`)
- Default `preferences.sitSounds: 'bookends'`

#### 2. API client (`src/lib/api/`)

- `getApiUrl()` from `process.env.EXPO_PUBLIC_API_URL` (throw if missing)
- `streamChat(request)` — `POST ${apiUrl}/chat` with body:
  ```typescript
  {
    kind: 'session_open' | 'chat';
    profile: PracticeProfile;
    messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
    deviceId: string;
  }
  ```
- Parse **Anthropic SSE stream** (`text/event-stream`) and yield text deltas + tool_use blocks
- Handle errors gracefully (show in UI)

#### 3. Worker update (`worker/src/index.ts`) — add tools

Extend `buildAnthropicRequest` to include tools for Phase 1:

```typescript
tools: [
  { name: 'show_timer', description: 'Start a meditation timer. Opens fullscreen practice mode.', input_schema: { type: 'object', properties: { seconds: { type: 'number' }, label: { type: 'string' } }, required: ['seconds'] } },
  { name: 'show_chips', description: 'Show quick-reply options', input_schema: { type: 'object', properties: { options: { type: 'array', items: { type: 'string' } } }, required: ['options'] } },
  { name: 'update_profile', description: 'Update user profile', input_schema: { ... } },
  { name: 'end_session', description: 'End session after wrap-up', input_schema: { type: 'object', properties: { finalSummary: { type: 'string' } } } },
]
```

Improve system prompt: guide is warm, curious, offers 5-second micro-sits, uses tools when appropriate.

For `session_open`: messages array is empty; model should output an opening greeting (and may call tools).

Stream tool_use events back to client (Anthropic SSE `content_block_start` / `content_block_delta` for tool_use).

#### 4. Replace tab UI with single chat app

- Change `src/app/_layout.tsx` — remove `AppTabs`, use Stack with single screen (or Tabs with one tab removed)
- Delete or bypass `src/app/explore.tsx`, `app-tabs.tsx` usage
- Main screen: `src/app/index.tsx` → chat experience

#### 5. Chat screen UI (`src/components/chat/`)

Dark-first aesthetic (plan palette):
- Background: `#0a0b0f` (ink)
- Text: `#c4b5a0` (warm stone)
- Accent: muted gold `#b8956b`

Components:
- `ChatScreen` — message list + input at bottom
- `MessageBubble` — guide messages feel literary (serif if easy on web/native); user messages simpler
- `ChatInput` — TextInput + send button; always enabled when online
- `QuickChips` — horizontal chips when `show_chips` tool fires; tapping sends as user message
- `StreamingIndicator` — while guide is typing

On mount (after profile loads):
1. `loadProfile()`
2. Call API `kind: 'session_open'` with profile
3. Stream opening into first assistant message

On user send:
1. Append user message to session state
2. Call API `kind: 'chat'` with profile + messages
3. Stream assistant response

#### 6. Tool executor (`src/lib/tools/`)

Client executes tools proposed by the model:

| Tool | Client behavior |
|------|-----------------|
| `show_timer` | Navigate to practice mode with `seconds` |
| `show_chips` | Render chips below last guide message |
| `update_profile` | Merge into profile, `saveProfile()` |
| `end_session` | Merge session summary into `guideMemory`, clear session messages |

After tool runs, send tool result back to API to continue (if implementing multi-turn tool loop in Phase 1 — **yes, required for timer flow**).

#### 7. Practice mode (`src/components/practice/`)

- Fullscreen overlay/modal when `show_timer` fires
- Large countdown timer, minimal UI, dark background
- **Escape:** subtle "End early" top-right — returns to chat, no guilt
- On complete: return to chat, send tool result `{ completed: true, seconds }` to continue conversation
- v1: no sound yet (bookends in Phase 4) — optional stub

#### 8. Offline overlay

- Install `@react-native-community/netinfo` or use `expo-network` per Expo 56 docs
- If offline: full-screen blocking overlay — "You're offline. Inward needs a connection."
- No API calls when offline

#### 9. Theme touch-up

- Update `src/constants/theme.ts` dark colors toward ink/stone palette (keep structure)
- Default to dark mode in `_layout.tsx` if reasonable

### Out of scope for Phase 1 (do NOT build)

- R2 images / `show_image`
- Session auto-compress / Haiku summarization endpoint
- Rate limiting on Worker (Phase 1.5)
- Voice / TTS
- App icon / splash rebrand
- Convex, auth, sync

### File structure suggestion

```
src/
  app/
    _layout.tsx          # Stack, dark theme, offline wrapper
    index.tsx            # ChatScreen
  components/
    chat/
    practice/
    offline-overlay.tsx
  lib/
    profile/
      types.ts
      migrations.ts
      storage.ts
    api/
      chat.ts
      stream.ts
    tools/
      executor.ts
      types.ts
  hooks/
    useProfile.ts
    useChatSession.ts
    useNetwork.ts
```

### Acceptance criteria

1. `npm run worker:dev` + `npm start` → app opens, guide streams a **dynamic** opening (not hardcoded)
2. User can chat back and forth with streaming
3. Guide can invoke `show_timer` → fullscreen practice → escape or complete → back to chat
4. `profile.json` persists on device with `schemaVersion: 1` and `deviceId`
5. `update_profile` tool writes to disk
6. Offline shows blocking overlay
7. Works on web (`npm run web`) and does not break iOS structure
8. TypeScript strict — no `any`
9. Do not commit secrets

### Dev commands

```bash
npm run worker:dev   # terminal 1
npm start            # terminal 2 (or npm run web)
curl https://api.meditationsguide.com/health  # should return {"ok":true}
```

### Important constraints

- Read Expo 56 docs before using APIs
- Use NativeWind for styling where practical (`className`)
- Client-executed tools: model proposes, app runs
- Never put `ANTHROPIC_API_KEY` in the Expo app
- Match existing `@/` path alias from `tsconfig.json`
- Keep diffs focused; don't rewrite unrelated starter files

When done, list files created/changed and how to test.

## PROMPT END
