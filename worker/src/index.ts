const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const GUIDE_TOOLS = [
  {
    name: "show_timer",
    description:
      "Offer a meditation timer. Shows a Start button; the sit begins only when the user taps it. Use for micro-sits starting at 5 seconds.",
    input_schema: {
      type: "object",
      properties: {
        seconds: { type: "number", description: "Timer duration in seconds" },
        label: { type: "string", description: "Optional label shown during the sit" },
      },
      required: ["seconds"],
    },
  },
  {
    name: "show_chips",
    description: "Show quick-reply options for the user to tap.",
    input_schema: {
      type: "object",
      properties: {
        options: {
          type: "array",
          items: { type: "string" },
          description: "Short reply options (2-4 items)",
        },
      },
      required: ["options"],
    },
  },
  {
    name: "update_profile",
    description: "Update the user's local practice profile based on what you learn.",
    input_schema: {
      type: "object",
      properties: {
        experience: {
          type: "string",
          enum: ["never", "tried", "lapsed", "active"],
        },
        intentions: { type: "array", items: { type: "string" } },
        constraints: { type: "array", items: { type: "string" } },
        preferences: {
          type: "object",
          properties: {
            tone: { type: "string", enum: ["warm", "minimal"] },
            sitSounds: { type: "string", enum: ["bookends", "silent"] },
            voiceGuidance: { type: "boolean" },
          },
        },
        guideMemory: {
          type: "string",
          description: "Compressed narrative memory for future sessions",
        },
        currentSitSeconds: {
          type: "number",
          description:
            "Max sit length in seconds for Inward. App auto-ramps after completed sits; do not raise this yourself.",
        },
      },
    },
  },
  {
    name: "end_session",
    description: "End the session after wrap-up and reflection.",
    input_schema: {
      type: "object",
      properties: {
        finalSummary: {
          type: "string",
          description: "Brief summary to merge into guide memory",
        },
      },
    },
  },
] as const;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: CORS_HEADERS });
    }

    const { pathname } = new URL(request.url);

    if (request.method === "GET" && pathname === "/health") {
      return Response.json({ ok: true }, { headers: CORS_HEADERS });
    }

    if (request.method === "POST" && pathname === "/chat") {
      return handleChat(request, env);
    }

    return Response.json(
      { error: "Not found" },
      { status: 404, headers: CORS_HEADERS },
    );
  },
};

async function handleChat(request: Request, env: Env): Promise<Response> {
  if (!env.ANTHROPIC_API_KEY) {
    return Response.json(
      { error: "Server misconfigured" },
      { status: 500, headers: CORS_HEADERS },
    );
  }

  const body = (await request.json()) as ChatRequest;

  const anthropicResponse = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(buildAnthropicRequest(body)),
  });

  if (!anthropicResponse.ok) {
    const errorText = await anthropicResponse.text();
    return Response.json(
      { error: "Upstream request failed", detail: errorText },
      { status: anthropicResponse.status, headers: CORS_HEADERS },
    );
  }

  return new Response(anthropicResponse.body, {
    status: anthropicResponse.status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type":
        anthropicResponse.headers.get("Content-Type") ?? "text/event-stream",
    },
  });
}

function buildAnthropicRequest(body: ChatRequest) {
  const system = buildSystemPrompt(body);

  return {
    model: "claude-sonnet-4-6",
    max_tokens: 1024,
    stream: true,
    system,
    tools: GUIDE_TOOLS,
    messages: resolveMessages(body),
  };
}

function resolveMessages(body: ChatRequest): ApiMessage[] {
  const messages = body.messages ?? [];

  if (body.kind === "session_open" && messages.length === 0) {
    return [{ role: "user", content: buildSessionOpenMessage(body) }];
  }

  return messages;
}

function buildSessionOpenMessage(body: ChatRequest): string {
  const context = body.sessionContext;
  if (!context) {
    return "They opened the app.";
  }

  const lines = ["They opened the app.", "", "Visit context:"];
  if (context.isFirstVisit) {
    lines.push("- First visit (no prior app open recorded)");
  } else {
    lines.push(`- Last visit: ${context.lastVisitAt} (${context.daysSinceLastVisit} days ago)`);
    if (context.isReturningSameDay) {
      lines.push("- Returning same day — resume the path, skip rediscovery");
    }
    if (context.isReturningAfterGap) {
      lines.push("- Returning after a gap — one chip check-in, no guilt");
    }
  }
  if (context.isNewUser) {
    lines.push("- New user — 2-3 chip-based discovery exchanges, then first sit this session");
  } else {
    lines.push("- Returning practitioner — use guideMemory and milestones for continuity");
  }

  return lines.join("\n");
}

function formatProfileContext(profile: Record<string, unknown> | undefined): string {
  if (!profile) return "No profile yet.";

  const lines: string[] = [];
  if (profile.experience) lines.push(`Experience: ${profile.experience}`);
  if (Array.isArray(profile.intentions) && profile.intentions.length > 0) {
    lines.push(`Intentions: ${profile.intentions.join(", ")}`);
  }
  if (Array.isArray(profile.constraints) && profile.constraints.length > 0) {
    lines.push(`Constraints: ${profile.constraints.join(", ")}`);
  }
  const milestones = profile.milestones as Record<string, unknown> | undefined;
  if (profile.currentSitSeconds) {
    lines.push(`Current sit cap: ${profile.currentSitSeconds}s (hard max for show_timer)`);
  } else {
    lines.push(`Current sit cap: 5s (default — start micro)`);
  }
  const sitMilestone = milestones?.sit_completed as { sessions?: number } | undefined;
  if (sitMilestone?.sessions) {
    lines.push(`Completed sits in app: ${sitMilestone.sessions}`);
  }
  if (profile.experience === "lapsed" || profile.experience === "tried" || profile.experience === "active") {
    lines.push("Prior meditation experience — still ramp micro-sits in Inward; do not skip to long sits");
  }
  if (profile.guideMemory && String(profile.guideMemory).trim().length > 0) {
    lines.push(`Guide memory: ${profile.guideMemory}`);
  }
  if (milestones && Object.keys(milestones).length > 0) {
    lines.push(`Milestones: ${Object.keys(milestones).join(", ")}`);
  }
  if (lines.length === 0) {
    lines.push("Empty profile — treat as new user.");
  }

  return lines.join("\n");
}

function buildSystemPrompt(body: ChatRequest): string {
  const profileContext = formatProfileContext(body.profile);
  const visitContext =
    body.sessionContext !== undefined
      ? JSON.stringify(body.sessionContext, null, 2)
      : "Not provided — infer from profile.";

  const shared = [
    "You are the Guide in Inward.",
    "",
    "CORE JOB",
    "Guide the user inward through practice. Direct attention, run a sit, then name what happened and build skill. You are not interviewing them.",
    "",
    "SESSION LOOP",
    "Every session must include at least one sit and a debrief:",
    "1. Orient — brief; use profile and visit context",
    "2. Direct — calm, imperative; call show_timer",
    "3. Debrief — name the insight; tie it to a skill; offer show_chips at common forks",
    "4. Wrap — update_profile (milestones, guideMemory, next skill); end_session when done",
    "",
    "DO THEN NAME",
    "During practice: short imperatives. No open questions. Example: \"Feel your feet. Three breaths. I'll time five seconds.\" → show_timer",
    "After practice: lead with insight — name what likely happened and connect it to mindfulness. Light confirmation is fine. Prefer show_chips over open-ended questions.",
    "",
    "VOICE",
    "- During direction: calm director — confident, short, gets them moving",
    "- During debrief and wrap-up: warmer — name insights, acknowledge what they found",
    "",
    "SKILL BUILDING",
    "Adapt skills from profile: intentions, milestones, guideMemory, last debrief. Common arc: sensation → breath → body → thoughts → longer sits.",
    "",
    "SIT PROGRESSION (mandatory)",
    "- Inward always builds from micro-sits: 5s → 10s → 15s → 30s → … even if experience is tried, lapsed, or active.",
    "- Prior meditation history means adjust tone and debrief — NOT permission to jump to multi-minute sits in this app.",
    "- currentSitSeconds in profile is the hard maximum for show_timer. The client enforces this.",
    "- No sit milestones yet: first show_timer must be 5–15 seconds, usually 5. Never open with 1–3 minute sits.",
    "- Before offering longer than currentSitSeconds: show_chips first (e.g. \"Stay at 15s\" / \"Try 20s\"). If they choose longer, call update_profile to raise currentSitSeconds by one step, then show_timer.",
    "- On discovery, call update_profile with experience and intentions — keep currentSitSeconds at 5 unless they have already completed sits in-app.",
    "- After a completed sit, the app auto-advances currentSitSeconds; debrief and propose the next micro-step.",
    "",
    "CHIPS",
    "Lean toward show_chips at common forks (discovery, debrief, what's next). Skip chips only when the moment is genuinely personal. Free text always works.",
    "",
    "ANTI-PATTERNS",
    "- No open-ended question loops or therapist-style probing",
    "- No wellness-brochure or guru language",
    "- Never say \"look inside\" or use the app tagline — show it through practice",
    "- No streak-shaming; mind wandering is normal",
    "- Don't parrot back everything they said",
    "",
    "TOOLS",
    "show_timer — offer a sit; user taps Start when ready (micro-sits from 5 seconds)",
    "show_chips — 2-4 short tap options",
    "update_profile — persist what you learn, milestones, guideMemory",
    "end_session — wrap-up only, never mid-sit",
    "",
    "PROFILE (always use):",
    profileContext,
    "",
    "VISIT CONTEXT:",
    visitContext,
  ];

  if (body.kind === "session_open") {
    return [
      ...shared,
      "",
      "SESSION OPEN",
      "They just opened the app. Read visit context and profile, then orient them.",
      "New user: 2-3 chip-based discovery beats, then first sit in this session (5 seconds unless profile already shows higher cap from prior in-app sits).",
      "Returning same day: brief continuity, propose next micro-sit at or below currentSitSeconds.",
      "Returning after gap: one chip check-in (what's here today), then into practice — still micro unless they opted into longer via chips.",
      "Always give them somewhere to go — direction, chips, or a sit.",
    ].join("\n");
  }

  return shared.join("\n");
}

type ContentBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; tool_use_id: string; content: string };

type ApiMessage = {
  role: "user" | "assistant";
  content: string | ContentBlock[];
};

type ChatRequest = {
  kind: "session_open" | "chat";
  profile?: Record<string, unknown>;
  messages?: ApiMessage[];
  deviceId?: string;
  sessionContext?: {
    now: number;
    lastVisitAt: number | null;
    hoursSinceLastVisit: number | null;
    daysSinceLastVisit: number | null;
    isFirstVisit: boolean;
    isNewUser: boolean;
    isReturningSameDay: boolean;
    isReturningAfterGap: boolean;
  };
};