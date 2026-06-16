# Meditation Guide — Planning & Progress

> Living document. Update status checkboxes and decisions as we go.
>
> **Domain:** meditationsguide.com (Cloudflare)  
> **Repo:** Expo 56 universal app (iOS, Android, Web)  
> **Last updated:** 2026-06-15 (visual direction added)

---

## One-line pitch

A chat-first meditation app where a **guide** (not a dashboard) teaches you to sit — starting at 5 seconds — by invoking real UI (timers, activities, images) through tool calls, all from conversation.

---

## Core hypothesis

| We believe | So that | We'll know we're right when |
|------------|---------|----------------------------|
| Meditation onboarding fails because apps front-load UI complexity | A single chat thread can carry the whole experience | New users complete a first sit without touching settings or menus |
| Tool-calling is a viable app shell | The guide can "open" timers, breath exercises, and visuals on demand | 80%+ of sessions use at least one invoked component |
| Micro-doses (5s → 30s → 2m) build habit better than "10 min beginner" defaults | People who can't sit 10 minutes still succeed | Day-7 retention beats a static-timer baseline (TBD target) |

---

## Naming & voice

**"Coach" pushback:** In meditation, "coach" implies performance, goals, and someone evaluating you. That can increase striving — the opposite of practice.

| Term | Vibe | Recommendation |
|------|------|----------------|
| **Guide** | Neutral, matches domain, non-judgmental | ✅ Default |
| Companion | Warm, peer-like | Good alternate |
| Teacher | Authority | Too formal for chat |
| Sit buddy | Casual | Fun but maybe too cute |

**Working name for the persona:** *Guide* (internal codename: `guide`)

**Tone principles:**
- Curious, not corrective
- Offers experiments, not assignments
- Never streak-shames
- Celebrates noticing (mind wandered? that's the practice)

---

## Concept review (pushback included)

### ✅ What's strong

1. **Chat as app shell + tool calling** — Genuinely interesting experiment. Maps well to "I'll show you" pedagogy. Expo universal stack is the right call for web + native testing.

2. **No login to start** — Low friction is correct for meditation. Users shouldn't create an account before their first breath.

3. **Micro-progression (5s sits)** — Excellent. Matches habit science and reduces shame. The guide can literally say: "Let's try five seconds. I'll start a timer."

4. **R2 + Grok Imagine imagery** — Epic, cinematic visuals as part of the practice (not stock "calm app" wallpaper). Cloudflare aligns with your domain setup.

### ⚠️ Risks & mitigations

| Concern | Why it matters | Mitigation |
|---------|----------------|------------|
| **Chat-only during a sit** | Scrolling transcript while meditating is distracting | **Two modes:** `conversation` (chat) vs `practice` (fullscreen timer/breath UI, chat hidden or minimized) |
| **Local-only forever** | Lost phone = lost progress; no iPad ↔ phone | **Local-first MVP**, optional anonymous sync later (no password — device key or Sign in with Apple) |
| **LLM API without backend** | Web exposes keys; abuse burns budget | **Required:** server proxy (Workers or Convex action). Client never holds provider keys |
| **Tool-call reliability** | Model invokes wrong tool or bad args | Strict JSON schema, client-side validation, fallback text if render fails |
| **Gamified ladder** | XP/streaks can fuel striving | Frame as **path** or **depth**, not levels. Unlock = "you've practiced X, ready for Y?" |
| **"Epic" vs calm** | Bombastic imagery can overstimulate before a sit | **Contemplative epic** — vast, still, awe without action. Never during the sit itself |
| **Fixed image catalog** | Guide can't conjure bespoke visuals mid-chat | Pre-built library must cover path beats; LLM picks `sceneId` from manifest only |
| **Catalog drift** | Raw Grok prompts = random styles | Locked **style bible** at build time; hand-curate every asset before upload |
| **Cost per user** | Chat + images add up with no auth | Rate limits per device fingerprint; cache aggressively; shorter context windows |

### ❓ Open product questions

- [x] Primary audience → **Guide discovers through conversation; profile stored locally**
- [x] Voice input/output → **Text-only v1**; voice post-launch
- [x] Offline → **Require network v1** — full-screen offline overlay blocks app; no graceful degrade
- [x] Web → **PWA** — responsive + installable; meditationsguide.com is the app
- [x] Monetization → **Free v1** — experiment + publish; API cost is yours for now (revisit if traction)

---

## Architecture (draft)

```
┌─────────────────────────────────────────────────────────────┐
│  Expo App (iOS / Android / Web)                             │
│  ┌──────────────┐  ┌─────────────────────────────────────┐  │
│  │ Chat thread  │  │ Tool renderer (dynamic "slots")     │  │
│  │ (messages)   │──│ timer | breath | image | activity   │  │
│  └──────────────┘  └─────────────────────────────────────┘  │
│         │                        ▲                          │
│         │    tool results        │ tool invocations         │
│         ▼                        │                          │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ Local store (profile.json)                         │   │
│  └──────────────────────────────────────────────────────┘   │
└────────────────────────────┬────────────────────────────────┘
                             │ HTTPS
                             ▼
┌─────────────────────────────────────────────────────────────┐
│  API layer (pick one — see decision below)                  │
│  • Chat completion + tool definitions                       │
│  • Rate limiting, logging (no PII in v1)                    │
│  • (No runtime image gen — scenes served from R2/CDN)     │
└────────────────────────────┬────────────────────────────────┘
                             │
              ┌──────────────┴──────────────┐
              ▼                             ▼
    Guide LLM (provider TBD)        Cloudflare R2 + CDN
    via Workers proxy               pre-built scene library
    Claude / GPT / etc.
```

### Tool-calling model (client-executed tools)

The **model** proposes tools; the **client** runs them. This keeps timers/audio on-device and avoids round-trips for UX.

```typescript
// Example tool surface (illustrative)
type GuideTools =
  | { name: 'show_timer'; args: { seconds: number; label?: string } }
  | { name: 'show_breath'; args: { pattern: '4-4-4' | '4-7-8'; cycles: number } }
  | { name: 'show_image'; args: { sceneId: string; placement: 'hero' | 'card' | 'fullscreen'; caption?: string } }
  | { name: 'show_activity'; args: { id: string } }  // e.g. "body_scan_intro"
  | { name: 'show_chips'; args: { options: string[] } }  // quick replies; text input always available
  | { name: 'update_profile'; args: {
    experience?: PracticeProfile['experience'];
    intentions?: string[];
    constraints?: string[];
    preferences?: Partial<PracticeProfile['preferences']>;
    guideMemory?: string;
    currentSitSeconds?: number;
  }}
  | { name: 'update_path'; args: { milestone: string; note?: string } }
  | { name: 'end_session'; args: { finalSummary?: string } }
  | { name: 'ask_reflection'; args: { prompt: string } };
```

**Flow:**
1. User sends message → API streams assistant reply
2. Assistant may emit `tool_calls`
3. Client renders component, runs timer, returns `tool_result` to continue thread
4. Local store persists milestones and session summaries

### Infrastructure

| Piece | Role | Notes |
|-------|------|-------|
| **meditationsguide.com** | Marketing + web app host | Cloudflare Pages or Expo web export behind CF |
| **R2** | Image CDN | Public bucket or signed URLs; `cdn.meditationsguide.com` |
| **Guide LLM** | Chat + tool calling | Premium model via Workers proxy — **not Grok**; quality is the product |
| **Grok Imagine** | Build-time images only | Batch scene generation → R2; never in user path |
| **Local DB** | Progress, chat cache | `expo-sqlite` or `react-native-mmkv` + structured schema |

### Backend decision (unresolved)

| Option | Pros | Cons |
|--------|------|------|
| **Cloudflare Workers** | Same vendor as domain/R2; edge; cheap | More DIY for chat streaming |
| **Convex** | Real-time, actions for Grok+R2, easy later sync | Another service |
| **Vercel + AI SDK** | Great streaming DX | Separate from Cloudflare |

**Recommendation for v1:** Cloudflare Workers + R2. Worker is a **thin, provider-agnostic proxy** — swap LLM without changing the app.

### Cloudflare Workers cost (honest answer)

| | Free | Paid ($5/mo minimum) |
|--|------|----------------------|
| **Requests** | 100k/day | 10M/mo included |
| **CPU per request** | 10ms | Up to 30s default |
| **R2** | 10GB storage, generous ops | Same + overages |

**Workers can be free for development** and early testing. For a streaming LLM proxy in production, you'll likely want **Paid ($5/mo)** — the 10ms CPU cap on Free is tight for parsing/streaming, and you'll outgrow 100k requests/day if the app gets traction.

**The real bill is the LLM**, not Workers. A guide that chats + tool-calls + summarizes might run **$0.01–0.10+ per session** depending on model. Budget for that separately.

Add Convex later only if you want cross-device sync without building it yourself.

### API keys & secrets (where they live)

**Never in the Expo app.** No `EXPO_PUBLIC_*` Anthropic key, no key in `profile.json`, no key in the repo.

```
┌─────────────────┐         ┌──────────────────────────┐         ┌─────────────┐
│  Inward         │  HTTPS  │  Cloudflare Worker       │  HTTPS  │  Anthropic  │
│  (Expo client)  │ ──────► │  ANTHROPIC_API_KEY here  │ ──────► │  Sonnet     │
│                 │         │  (Wrangler secret)       │         │  Haiku      │
└─────────────────┘         └──────────────────────────┘         └─────────────┘
     knows only                  holds the key
     API base URL
```

| Secret | Where | How to set |
|--------|-------|------------|
| `ANTHROPIC_API_KEY` | Cloudflare Worker | `wrangler secret put ANTHROPIC_API_KEY` (production) |
| `ANTHROPIC_API_KEY` | Local Worker dev | `worker/.dev.vars` — **gitignored** |
| API base URL | Expo app (public OK) | `EXPO_PUBLIC_API_URL` → e.g. `https://api.meditationsguide.com` |

**Client sends:** `deviceId`, `profile`, `messages`, `kind: 'session_open' | 'chat'` — **not** the Anthropic key.

**`.gitignore` additions:** `worker/.dev.vars`, `.env`, `.env.local`

**Local dev loop:**
1. `cd worker && npx wrangler dev` (reads `.dev.vars`)
2. `EXPO_PUBLIC_API_URL=http://localhost:8787` in `.env.local` (Expo only)
3. App talks to local Worker → Worker talks to Anthropic

**Production:** Worker at `https://api.meditationsguide.com` — `/health`, `POST /chat`.

**Expo env:**
- Dev: `EXPO_PUBLIC_API_URL=http://localhost:8787` (`.env.local`)
- Prod builds: `EXPO_PUBLIC_API_URL=https://api.meditationsguide.com` (EAS env or `.env.production`)

---

| Layer | Mechanism |
|-------|-----------|
| **Device ID** | `deviceId` in `profile.json`, sent on every request |
| **Rate limits** | Worker enforces per-device + per-IP caps (e.g. ~50 messages/day/device, higher IP ceiling) |
| **Session open** | Counts toward limit — dynamic opens cost API calls |
| **Later** | Cloudflare Turnstile on web if abuse appears |

---

## Progression system (path, not ladder)

Avoid RPG framing. Prefer a **practice path** with **milestones**. The path shape is **not chosen upfront** — the guide discovers who you are and adapts.

### Onboarding = conversation, not a form

No "beginner / returning" picker. The guide asks naturally ("Have you sat before? What made you open this today?") and writes what it learns to a **local profile file**. Every subsequent chat request includes that profile as context.

**Important nuance:** The LLM does not read the device filesystem directly. The app owns local storage; on each message it loads `profile.json` and attaches it to the API request.

```
┌─────────────┐    load     ┌──────────────────┐
│ profile.json│ ◄────────── │ Expo app         │
│ (on device) │             │                  │
└─────────────┘             │  assemble request│
       ▲                    │  system: profile │
       │ update_profile      │  user: message   │
       │ tool                └────────┬─────────┘
       │                              │
┌──────┴──────┐                       ▼
│ Guide (LLM) │ ◄──────────── Workers → Anthropic / OpenAI / etc.
└─────────────┘
```

### Example milestones (guide adapts pace to profile)

| Milestone | Typical unlock | Guide might skip if profile says experienced |
|-----------|----------------|---------------------------------------------|
| `first_breath` | First session | Rarely |
| `five_seconds` | 1 micro-sit | Skip to 30s–1m |
| `returning` | Day 2 open | Emphasize for lapsed users |
| `one_minute` | 3 micro-sits | Earlier for returners |
| `body_awareness` | 1 min × 2 | Optional depth |
| `self_led` | User asks | Default for confident sitters |

**Stored locally** (`profile.json` via `expo-file-system`):

```typescript
interface PracticeProfile {
  schemaVersion: number;         // CURRENT_SCHEMA_VERSION in code; drives migrations
  deviceId: string;              // random UUID at first launch; sent to Worker for rate limits
  // Guide discovers these through conversation
  experience?: 'never' | 'tried' | 'lapsed' | 'active';
  intentions?: string[];       // e.g. ["stress", "sleep", "curiosity"]
  constraints?: string[];      // e.g. ["short on time", "noisy home"]
  preferences: {
    tone?: 'warm' | 'minimal';
    /** v1: start/end bells only */
    sitSounds?: 'bookends' | 'silent';
    /** post-v1: spoken reminders during sit ("come back to the breath") */
    voiceGuidance?: boolean;
  };

  // Progress (guide + tools write these)
  milestones: Record<string, { completedAt: number; sessions?: number }>;
  lastSessionAt?: number;
  currentSitSeconds?: number;    // guide ramps this up over time

  // Narrative memory for LLM — compressed, not full chat log
  guideMemory: string;
  updatedAt: number;
}
```

**Guide memory:** Long-term continuity = **`guideMemory` + structured profile fields**. Chat transcript does not survive across sessions.

### Session model: summary carries forward, history does not

Continuity comes from `profile.json`. Chat is ephemeral.

#### When a session ends (wipes chat)

| Trigger | What happens |
|---------|----------------|
| **Cold start** | App launched fresh → new session |
| **`end_session` tool** | Guide wraps up after sit/reflection → summarize → clear chat |
| **Backgrounding** | Session *continues* — no wipe on resume |

**End of session flow:**
1. Guide calls `update_profile` (refresh `guideMemory` from session)
2. Guide calls `end_session` (or app auto-calls on cold start next time)
3. App merges any `sessionSummary` into `guideMemory`, clears messages
4. Next open: guide greets from memory — *"Last time you sat 15 seconds..."*

#### Within a session: auto-compress (cheap context, seamless UX)

Long chats within one session must not balloon API cost. **Compress silently for the API; keep the UI feeling continuous.**

```
Messages accumulate in session
        │
        ▼
  over budget?  ──no──► send profile + sessionSummary + recent messages
        │
       yes
        ▼
  Summarize oldest chunk → append to sessionSummary
  Drop summarized messages from API payload only
  UI: messages stay visible (user sees no break)
        │
        ▼
  Guide's next reply references sessionSummary naturally
```

| Layer | What's stored | Purpose |
|-------|---------------|---------|
| **UI thread** | All messages until session ends | User can scroll; feels like one conversation |
| **API payload** | `profile` + `guideMemory` + `sessionSummary` + last ~12 messages | Cost control |
| **profile.json** | `guideMemory`, milestones, fields | Survives sessions |

**Budget (tune in implementation):** compress when API-bound messages exceed ~12 turns or ~4k tokens. Keep last 6–8 turns verbatim for tool-call coherence.

**Summarization call:** Same provider, **cheaper/smaller model** if available (e.g. Haiku, GPT-4o-mini): *"Compress this exchange into 2–3 sentences. Facts only."* No tools. Separate from guide model.

**Contiguity rules (never break the spell):**
- No "New conversation" banner
- No "I've cleared our chat" meta-talk from the guide
- Guide simply continues; `sessionSummary` + recent turns give enough context
- Optional subtle UI: older messages slightly faded — only if needed, not required

```typescript
// Ephemeral — lives in app state, not profile.json until session end
interface SessionState {
  messages: Message[];           // full UI thread
  sessionSummary: string;        // compressed older turns (API only)
  apiMessageWindow: Message[];   // what we actually send
}

interface PracticeProfile {
  // ... existing fields ...
  guideMemory: string;           // persistent across sessions
}
```

**Tool additions:**

```typescript
| { name: 'update_profile'; args: {
    experience?: PracticeProfile['experience'];
    intentions?: string[];
    constraints?: string[];
    preferences?: Partial<PracticeProfile['preferences']>;
    guideMemory?: string;
    currentSitSeconds?: number;
  }}
| { name: 'end_session'; args: { finalSummary?: string } }  // guide signals wrap-up
```

`end_session` is client-executed: merge summaries → write profile → clear session state. Guide should call it after reflection, not mid-sit.

---

## Local-only storage: verdict

**Not a bad idea for MVP.** It's the right default for:
- Privacy-sensitive wellness data
- Zero onboarding friction
- App Store simplicity (no account deletion flows)

**Plan for optional upgrade path:**
- Phase 1: Local only
- Phase 2: Export progress (JSON)
- Phase 3: Optional sync via anonymous ID or Apple/Google (no email/password)

**Must-haves even when local-only:**
- Clear "your data stays on this device" in settings
- Export/backup before optional sync exists
- Handle app reinstall gracefully (expect data loss; set expectations)
- **Schema migrations** — app updates must not crash on old `profile.json` (see below)

### Profile schema migrations

App releases will add/remove/rename profile fields. **Every cold start** (before reading profile for session):

```
read profile.json
        │
        ▼
  missing / corrupt? ──yes──► create fresh default profile (schemaVersion = latest)
        │
       no
        ▼
  schemaVersion < CURRENT? ──yes──► run migrations v→v+1→…→latest
        │
       no
        ▼
  validate + apply defaults for any missing optional fields
        │
        ▼
  write back if migrated (user data preserved)
```

**Rules:**
| Rule | Why |
|------|-----|
| **`schemaVersion` in every profile** | Know exactly what migrations to run |
| **Sequential migrations** | `migrate_1_2`, `migrate_2_3` — never skip |
| **Additive preferred** | New fields get defaults; old app ignores unknown fields |
| **Deprecate, don't delete in one step** | Stop writing old field → migrate away next version → remove later |
| **Never throw on unknown keys** | Strip or ignore extras from future app versions |
| **Corrupt file → reset** | Log dev-only; user gets fresh profile with apology in guide open |

```typescript
// src/lib/profile/migrations.ts (illustrative)
const CURRENT_SCHEMA_VERSION = 1;

const migrations: Record<number, (p: unknown) => PracticeProfile> = {
  // 1: (profile) => ({ ...profile, schemaVersion: 1, preferences: { sitSounds: 'bookends', ... } }),
};

export function loadProfile(): PracticeProfile {
  const raw = readFile('profile.json');
  if (!raw) return createDefaultProfile();
  let profile = parseLenient(raw);           // JSON.parse + zod safeParse or manual defaults
  while (profile.schemaVersion < CURRENT_SCHEMA_VERSION) {
    profile = migrations[profile.schemaVersion](profile);
    profile.schemaVersion += 1;
  }
  return profile;
}
```

**Also version:** `scene manifest` from CDN (`manifest.version`) — if manifest schema changes, same pattern: fetch, migrate local cache, or re-download.

**Phase 1 task:** ship `loadProfile()` + `saveProfile()` + `schemaVersion: 1` from day one — even before fields change, so we never retrofit.

---

## Visual identity & imagery

### The tension you're feeling

You want it to feel **aesthetic** but you're not sure how. That's normal — "meditation app" defaults to beige gradients and lotus flowers. Your instinct toward **epic imagery** is a differentiation bet: *this should feel like an experience, not a utility.*

The risk: epic often means loud (battle scenes, neon cyberpunk, busy composition). Meditation needs **awe without arousal** — wonder that settles the nervous system, not fires it up.

**Working aesthetic name:** *Contemplative Epic*

Think: the moment before dawn on a mountain ridge. A cathedral of redwoods. A lone figure (optional) seen from far away. Scale without chaos.

| ✅ Contemplative epic | ❌ Wrong kind of epic |
|----------------------|----------------------|
| Vast landscape, still water | Explosions, battles, crowds |
| Golden hour, blue hour, fog | High-saturation neon |
| Single focal point, negative space | Busy fantasy clutter |
| Slow implied time | Motion blur, action poses |
| "You are small; the world is old" | "You are the hero" |

### Where images live in the app

Images are **events**, not wallpaper. The guide invokes them at specific beats:

| Moment | Image role | UI treatment |
|--------|------------|--------------|
| App open / return | One hero scene sets tone | Full-bleed behind minimal chat chrome |
| Guide introduces a concept | Illustrative — "imagine this" | Card in chat thread, 16:9, slow fade-in |
| Pre-sit transition | Threshold — leaving chat, entering practice | Fullscreen crossfade, caption optional |
| During sit | **Usually none** (distraction) | Solid color or subtle gradient only |
| Post-sit reflection | Celebratory / integrative | Soft vignette, optional |

**Rule:** Practice mode = almost no imagery. The epic lives in the *thresholds* — arriving, understanding, integrating.

### UI shell (when there isn't a full image)

Imagery alone doesn't make an app aesthetic. The chrome matters:

| Element | Direction |
|---------|-----------|
| **Mode** | Dark-first (people meditate at night). Light mode later |
| **Palette** | Deep ink `#0a0b0f`, warm stone `#c4b5a0`, single accent (muted gold or dawn rose) |
| **Type** | One serif for guide voice (literary, unhurried) + one clean sans for UI chrome |
| **Chat** | Generous whitespace; guide messages feel like letters, not bubbles |
| **Motion** | Slow — 400–800ms fades, subtle parallax on hero images, no bouncy UI |
| **Glass** | `expo-glass-effect` sparingly on overlays only, not everywhere |

**Reference mood (not copies):** Terrence Malick wide shots, Monument Valley stillness, the quiet menus in *Journey* (the game), high-end sleep app typography.

### Image strategy: pre-built only (decided)

**All visuals are pre-generated, curated, and stored in R2 before users ever see them.** Grok Imagine is a **content pipeline tool** (run locally or in CI), not a runtime dependency. Users never wait on image generation.

**Why this is right:**
- Zero latency, zero per-session image cost
- Every pixel is hand-approved — the app always looks intentional
- Guide LLM only chooses from a known catalog (`sceneId`), no hallucinated prompts
- Works offline after first cache (images are static URLs)

**Model (build time):** `grok-imagine-image-quality` — [xAI docs](https://docs.x.ai/developers/model-capabilities/images/generation)  
**Storage:** R2 → `cdn.meditationsguide.com/scenes/{sceneId}.webp`  
**Format:** WebP, max ~1600px wide + blurhash in manifest

```
BUILD TIME (you, not the user)                RUNTIME (the app)
─────────────────────────────                 ─────────────────
1. Batch Grok Imagine prompts                 1. Guide emits show_image({ sceneId })
2. Hand-pick winners                          2. Client loads manifest.json
3. Upload to R2                               3. expo-image fetches CDN URL
4. Publish scenes/manifest.json               4. Disk cache; Ken Burns optional
   (id, url, blurhash, tags, placement)
```

**Scene manifest** (shipped with app or fetched once from CDN):

```typescript
interface SceneManifest {
  version: number;
  scenes: Record<string, {
    url: string;
    blurhash: string;
    placement: ('hero' | 'card' | 'fullscreen')[];
    tags: string[];        // e.g. ['threshold', 'water', 'dawn']
    pathMilestones?: string[];  // suggested moments on the path
  }>;
}
```

### Style bible (append to every Grok prompt)

Locked suffix so outputs feel like one app, not random AI art:

```
Contemplative epic landscape, cinematic stillness, vast scale, soft atmospheric
perspective, golden hour or blue hour light, minimal composition, single natural
focal point, film grain subtle, no text, no people close-up, no fantasy armor,
no neon, no busy detail, meditative mood, 35mm photography aesthetic
```

**Scene templates** (guide picks or fills slots):

| `sceneId` | Prompt stem |
|-----------|-------------|
| `threshold_dawn` | Ancient stone steps leading up into pre-dawn mist on a mountain |
| `threshold_shore` | Empty shoreline before sunrise, gentle tide, infinite horizon |
| `forest_cathedral` | Redwood forest interior, god rays through fog, tiny human scale |
| `night_vast` | Clear night sky over still desert, Milky Way reflected in water |
| `returning_home` | Warm interior window light seen from outside in gentle rain |

Guide personalizes through **word choice and scene selection**, not live generation: *"You mentioned stress — let's look at open water before we sit."* → `show_image({ sceneId: 'threshold_shore' })`.

### Scene library strategy

| Phase | Count | Notes |
|-------|-------|-------|
| **v1 launch** | ~20 scenes | Enough for full beginner path + variety |
| **v1.1** | +10–15 | New path milestones, seasonal optional |
| **Never** | Runtime gen | New scenes = new build/deploy of manifest |

**Batch workflow:**
1. Run 50+ prompts with style bible (local script)
2. Hand-pick ~20 winners
3. Generate blurhashes
4. Upload to R2 `scenes/`
5. Publish `scenes/manifest.json`
6. System prompt lists valid `sceneId` values for the LLM

### Tool surface (images)

```typescript
| { name: 'show_image'; args: {
    sceneId: string;            // required — must exist in manifest
    placement: 'hero' | 'card' | 'fullscreen';
    caption?: string;
    animate?: 'ken_burns' | 'fade' | 'none';
  }}
| { name: 'prepare_scene'; args: { sceneId: string } }  // prefetch, no UI yet
```

### Future: image → video (Phase 5+)

Grok Imagine also does image-to-video with ambient audio. Possible *post-MVP* moment: a 3-second loop of fog moving over mountains as a transition. Don't start here — video cost and distraction risk are higher.

---

## Image pipeline (Grok → R2) — build-time only

1. **Script** (`scripts/generate-scenes.ts` or similar): prompt + style bible → Grok Imagine API
2. Review outputs locally; rename winners to `sceneId`
3. **Script** uploads to R2 + writes `manifest.json` (url, blurhash, tags)
4. **App** bundles manifest URL or embeds manifest in app binary
5. **Runtime:** `show_image({ sceneId })` → lookup manifest → `expo-image` + disk cache

No Worker endpoint needed for images at runtime. R2 + CDN is sufficient.

---

## UX modes

```
┌─────────────────┐   show_timer / show_breath    ┌─────────────────┐
│  CONVERSATION   │ ─────────────────────────────► │    PRACTICE     │
│  Chat + chips   │ ◄───────────────────────────── │  Timer / breath │
│                 │     timer complete OR escape     │  Minimal chrome │
└─────────────────┘                                └─────────────────┘
```

### Practice mode (decided)

**Trigger:** `show_timer` or `show_breath` → **auto fullscreen** practice mode. Chat hidden.

**Exit paths:**

| Action | Behavior |
|--------|----------|
| **Timer completes** | Return to chat; guide reflects (tool result sent to LLM) |
| **Escape** | Subtle ✕ or "End early" — always visible; returns to chat without guilt copy |
| **Escape mid-sit** | Guide acknowledges on return (*"No problem — we can stop anytime."*); no penalty |

Escape is essential — meditation isn't imprisonment. Keep the control small and non-alarming (top corner, low contrast until tapped).

### Audio (v1 + roadmap)

| Phase | Audio |
|-------|-------|
| **v1** | **Bookends only** — soft tone at sit start, gentle bell at end. Silence during. |
| **Later** | **Voice guidance during sit** — sparse spoken reminders to stay on track (*"Come back to the breath"*, *"Just noticing"*). Not constant narration. |

**User control via chat:** Turn off/on anytime — *"I don't want voice during sits"* → guide calls `update_profile({ preferences: { voiceGuidance: false } })`. No settings screen required; profile.json is source of truth.

**v1 note:** Text-only chat still; voice guidance = TTS during practice mode only (not STT). Ships after core loop + bookend sounds work.

---

### Session open: always dynamic (revised)

**No flat scripted greetings.** Every cold start triggers Sonnet with full profile context. The guide composes an opening that fits the situation — new user, return visit, milestone just hit, long absence, etc.

| Visit | Screen | First message |
|-------|--------|---------------|
| **Any cold start** | Hero loads (guide may invoke `show_image` in opening) | **Sonnet-generated** from `profile.json` context |

**What the app sends on open** (`session_open` request — no user message yet):

```typescript
{
  kind: 'session_open',
  profile: PracticeProfile,  // empty/minimal = new; populated = returning
  sceneManifest: string[],   // valid sceneIds for tools
}
```

**System prompt carries situational playbooks** — not copy-paste strings, but guidance:

| Situation | Guide behavior (LLM decides exact words) |
|-----------|------------------------------------------|
| New user | Warm, curious, no assumptions; discover intentions |
| Return < 24h | Light continuity; pick up thread |
| Return after gap | Acknowledge gap without guilt |
| Milestone since last visit | Notice progress subtly |
| Never sat yet (profile exists but no sits) | Gentle nudge, no pressure |

**UX while opening generates:**
- Hero blurhash or default scene immediately
- Subtle loading indicator in chat area
- Guide's message streams in when ready (may include `show_image` tool call)

**Cost:** one Sonnet call per cold start (~$0.01–0.03). Worth it — the opening *is* the product.

**Offline:** blocked anyway (v1) — no special case needed.

---

## Phased roadmap

### Phase 0 — Foundation (current)
- [x] Expo 56 + NativeWind scaffold
- [x] Domain on Cloudflare
- [x] **Cloudflare Worker** deployed → `api.meditationsguide.com` (`/health`, `/chat`, Sonnet streaming)
- [ ] R2 bucket + CDN subdomain
- [ ] **Visual mood board** — generate 10 test images with style bible, pick direction
- [ ] Lock palette + typography in `theme.ts`
- [ ] **App icon + splash screen** — contemplative epic brand (ink/stone/gold); replace Expo defaults before store submit

### Phase 1 — Vertical slice
- [ ] `loadProfile()` / `saveProfile()` + `schemaVersion: 1` + migration scaffold
- [x] **Cloudflare Worker** — chat proxy at `api.meditationsguide.com`
- [ ] Worker: tool definitions + rate limits (`deviceId` + IP)
- [ ] Expo client: `EXPO_PUBLIC_API_URL` → call `/chat` (`session_open` + streaming)
- [ ] Single chat screen (no tabs)
- [ ] Client tool executor + `show_timer` → practice mode + escape
- [ ] Web + iOS smoke test

### Phase 2 — Guide depth
- [ ] Session compress + `end_session` flow
- [ ] `show_chips`, `update_profile`, `show_image` tools
- [ ] Path milestones 1–4

### Phase 3 — Images & aesthetic
- [ ] Build-time script: Grok Imagine → local review → R2 upload
- [ ] Curate launch library (~20 scenes) + `manifest.json`
- [ ] `show_image` + `prepare_scene` tools (manifest lookup only)
- [ ] Hero / card / fullscreen image components + Ken Burns
- [ ] Dark theme shell (ink, stone, accent)
- [ ] Blurhash placeholders from manifest

### Phase 4 — Polish & ship
- [ ] App icon (iOS `.icon`, Android adaptive, web favicon) + splash screen aligned to brand
- [ ] Sit bookend sounds (start tone + end bell)
- [ ] Onboarding copy & accessibility
- [ ] Haptics / gentle sounds (optional)
- [ ] EAS builds → TestFlight + Play Store internal → **public publish**
- [ ] Web deploy to meditationsguide.com (Cloudflare Pages) as **PWA** — manifest + service worker via Expo
- [ ] Privacy policy (local data disclosure; Anthropic API; no account)

### Phase 5 — Optional
- [ ] Export backup
- [ ] Anonymous sync
- [ ] **Voice guidance during sits** (TTS reminders; `preferences.voiceGuidance`; toggle via chat)
- [ ] Full voice input/output for chat

---

## Tech stack (confirmed / proposed)

| Layer | Choice | Status |
|-------|--------|--------|
| App | Expo 56, Expo Router, NativeWind | ✅ In repo |
| State | `profile.json` via expo-file-system | ✅ Decided |
| Chat UI | Custom thread + streaming | 🔲 |
| **Guide LLM** | Claude Sonnet (tools) | ✅ Decided |
| **Summarization** | Claude Haiku | ✅ Decided |
| Images | Pre-built R2; Grok Imagine at build time only | 🔲 |
| Hosting | Cloudflare Workers (`api.meditationsguide.com`) + R2 + domain | ✅ Worker live |
| Auth | None (v1) | ✅ By design |

---

## Decisions log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-06-15 | Persona = "Guide" not "Coach" | Less performance pressure |
| 2026-06-15 | Local-first, no login v1 | Friction + privacy |
| 2026-06-15 | Client-executed tools | Timers/audio must be on-device |
| 2026-06-15 | Aesthetic = "Contemplative Epic" | Epic imagery at thresholds, not during sits |
| 2026-06-15 | Grok Imagine + style bible | Consistent look; all assets curated at build time |
| 2026-06-15 | **All visuals pre-built in R2** | No runtime image gen; zero latency, fixed catalog |
| 2026-06-15 | Audience via guide + local profile | No onboarding fork; LLM context from device-owned file |
| 2026-06-15 | Session = summary only | No cross-session chat log; `guideMemory` is continuity |
| 2026-06-15 | Session end = cold start + `end_session` | Backgrounding does not wipe |
| 2026-06-15 | Mid-session auto-compress | Cheap API; UI thread intact until session ends |
| 2026-06-15 | **Cloudflare Workers** for chat proxy | Free tier for dev; ~$5/mo paid for prod; LLM is the real cost |
| 2026-06-15 | **Grok ≠ guide** | Grok Imagine = build-time images only; guide uses premium LLM |
| 2026-06-15 | **Claude Sonnet + Haiku** | Sonnet for guide/tools; Haiku for session compression |
| 2026-06-15 | Text-only v1 | Voice deferred until core loop works |
| 2026-06-15 | ~~Scripted open~~ → **Dynamic session open** | Sonnet composes every cold-start greeting from profile context |
| 2026-06-15 | `profile.json` on disk | expo-file-system; single file, exportable |
| 2026-06-15 | Network required v1 | Offline overlay blocks app; degrade later if needed |
| 2026-06-15 | Rate limits = deviceId + IP | Worker caps; deviceId generated at first launch |
| 2026-06-15 | Experiment + publish | Ship to stores; free v1; icon/splash before submit |
| 2026-06-15 | App name → **Look Inside** ✅ | Store subtitle for discoverability; domain meditationsguide.com |
| 2026-06-15 | App name → **Inward** | Simpler, direct name (previous "Look Inside" rejected by user) |
| 2026-06-15 | Web = PWA | Expo web export on meditationsguide.com; add to home screen |
| 2026-06-15 | Quick-reply chips via `show_chips` | Optional; guide-driven; free text always |
| 2026-06-15 | Practice mode auto + escape | Fullscreen on timer; end early returns to chat, no guilt |
| 2026-06-15 | Audio: bookends v1, voice guidance later | User toggles via chat → `profile.json` |
| 2026-06-15 | Profile schema migrations | `schemaVersion` + sequential migrations on every load; never crash on old JSON |
| 2026-06-15 | Sonnet from day 1 | Worker holds `ANTHROPIC_API_KEY`; client uses `EXPO_PUBLIC_API_URL` only |
| 2026-06-15 | Worker deployed | `api.meditationsguide.com` — `/health`, `/chat` streaming |

---

## Progress log

| Date | What happened |
|------|---------------|
| 2026-06-15 | Project planning doc created. Fresh Expo template. |
| 2026-06-15 | Visual direction: Contemplative Epic + Grok Imagine pipeline |
| 2026-06-15 | Worker deployed to api.meditationsguide.com | `/health` + `/chat` Sonnet streaming live |
| 2026-06-15 | Dynamic session open (revised #9/#10) | No scripted greetings; Sonnet every cold start |

---

## Grill-me decisions

> Resolved during design interviews. One question at a time.

| # | Question | Answer | Date |
|---|----------|--------|------|
| 1 | Runtime vs pre-built imagery? | **Pre-built only** — Grok at build time, R2 + manifest at runtime | 2026-06-15 |
| 2 | Fixed audience vs branching paths? | **Guide discovers via chat** — writes `profile.json` locally; app injects into every LLM request | 2026-06-15 |
| 3 | Chat history across sessions? | **Drop it** — new session = profile + `guideMemory` only | 2026-06-15 |
| 4 | What ends a session? | **Cold start OR `end_session`**; backgrounding preserves session | 2026-06-15 |
| 5 | Long within-session context? | **Auto-compress** — summarize old turns to `sessionSummary`; UI keeps messages; API gets window only | 2026-06-15 |
| 6 | Chat API backend? | **Cloudflare Workers** — thin proxy; provider-agnostic | 2026-06-15 |
| 7 | Guide LLM provider? | **Claude Sonnet** (guide) + **Claude Haiku** (summarization) | 2026-06-15 |
| 8 | Voice for v1? | **Text-only** — voice after tool-calling loop is proven | 2026-06-15 |
| 9 | First open experience? | ~~Scripted~~ → **Dynamic** — see #10 | 2026-06-15 |
| 10 | Returning user / session open? | **Always Sonnet** — context-driven opening from profile; situational playbooks in system prompt, not flat copy | 2026-06-15 |
| 11 | Local profile storage? | **Single JSON file** (`expo-file-system`) — exportable, debuggable | 2026-06-15 |
| 12 | Offline behavior? | **Hard block** — no-network overlay; internet required for v1 | 2026-06-15 |
| 13 | API abuse protection? | **Device ID + IP rate limits** on Worker; `deviceId` in `profile.json` | 2026-06-15 |
| 14 | Experiment vs publish? | **Both** — experiment mindset, but ship to stores + web; icon/splash required | 2026-06-15 |
| 15 | App name? | **Inward** | 2026-06-15 |
| 16 | Lock name? | **A — Inward** ✅ (previous "Look Inside" rejected) | 2026-06-15 |
| 17 | Web strategy? | **PWA** — same app at meditationsguide.com, installable | 2026-06-15 |
| 18 | Quick-reply chips? | **B — `show_chips` tool** when guide offers choices; text always available | 2026-06-15 |
| 19 | Timer UX? | **B — auto practice mode** on `show_timer`/`show_breath`; **escape always available** | 2026-06-15 |
| 20 | Sound during sits? | **B — bookends v1**; voice guidance during sit post-v1; toggle via `update_profile` in chat | 2026-06-15 |
| 21 | Phase 1 approach? | **Sonnet from day 1** — Worker proxy; no mock guide | 2026-06-15 |
| 22 | API key location? | **Worker secret only** — never in Expo client | 2026-06-15 |

---

## Next actions (suggested)

1. **Grill-me** — resolve open product questions (in progress)
2. ~~**Pick guide LLM**~~ ✅ Sonnet + Haiku
3. **Phase 1 vertical slice** — scripted 5s timer via fake tool call
4. **R2 bucket + CDN** setup on Cloudflare
5. **Mood board sprint** — batch Grok prompts, curate ~20, upload to R2

---

## Brand assets (icon & splash)

> **App name:** *Inward* · Domain: meditationsguide.com

| Asset | Direction |
|-------|-----------|
| **Icon** | Minimal, dark ink (`#0a0b0f`); symbolic — eye as horizon, doorway of light, or inward circle; not literal clipart |
| **Splash** | Ink background, subtle mark; fast fade to hero scene |
| **Store subtitle** | e.g. *"A meditation guide"* — (optional) |
| **iOS / Android / Web** | Replace Expo template assets in `app.json` before store submit |

**Name notes:** "Inward" — simple, direct. Bundle ID stays `com.meditationguide.app`. Technical identifiers (slug, package) kept as meditation-guide for now.

---

## Visual direction — mood board

> Drop curated R2 URLs or local refs here once generated. These become the north star.

| ID | Scene | Image | Keep? |
|----|-------|-------|-------|
| | `threshold_dawn` | | |
| | `threshold_shore` | | |
| | `forest_cathedral` | | |
| | | | |

---

## References

- [Expo v56 docs](https://docs.expo.dev/versions/v56.0.0/)
- [Cloudflare R2](https://developers.cloudflare.com/r2/)
- Domain: meditationsguide.com
