const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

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
    model: "claude-sonnet-4-20250514",
    max_tokens: 1024,
    stream: true,
    system,
    messages: body.messages ?? [],
  };
}

function buildSystemPrompt(body: ChatRequest): string {
  const profileSummary = JSON.stringify(body.profile ?? {}, null, 2);

  if (body.kind === "session_open") {
    return [
      "You are a meditation guide. Compose a warm, curious opening for this user.",
      "Do not assume experience level. Offer experiments, not assignments.",
      "Profile context:",
      profileSummary,
    ].join("\n\n");
  }

  return [
    "You are a meditation guide. Be curious, not corrective.",
    "Profile context:",
    profileSummary,
  ].join("\n\n");
}

type ChatRequest = {
  kind: "session_open" | "chat";
  profile?: Record<string, unknown>;
  messages?: Array<{ role: "user" | "assistant"; content: string }>;
  sceneManifest?: string[];
  deviceId?: string;
};
