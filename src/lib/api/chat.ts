import { getApiUrl } from './config';
import { parseAnthropicSseStream } from './stream';
import type { ChatRequest, StreamEvent } from './types';

export async function* streamChat(request: ChatRequest): AsyncGenerator<StreamEvent> {
  const apiUrl = getApiUrl();

  let response: Response;
  try {
    response = await fetch(`${apiUrl}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Network request failed';
    yield { type: 'error', message };
    return;
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errorBody = (await response.json()) as { error?: string; detail?: string };
      message = errorBody.error ?? errorBody.detail ?? message;
    } catch {
      // keep default message
    }
    yield { type: 'error', message };
    return;
  }

  yield* parseAnthropicSseStream(response.body);
}