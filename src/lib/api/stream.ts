import type { StreamEvent } from './types';

type SsePayload = {
  type?: string;
  delta?: {
    type?: string;
    text?: string;
    partial_json?: string;
  };
  content_block?: {
    type?: string;
    id?: string;
    name?: string;
  };
  index?: number;
  message?: {
    stop_reason?: string | null;
  };
};

type ToolAccumulator = {
  id: string;
  name: string;
  partialJson: string;
};

export async function* parseAnthropicSseStream(
  body: ReadableStream<Uint8Array> | null,
): AsyncGenerator<StreamEvent> {
  if (!body) {
    yield { type: 'error', message: 'Empty response stream' };
    return;
  }

  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const toolBlocks = new Map<number, ToolAccumulator>();

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;

        const data = trimmed.slice(5).trim();
        if (!data || data === '[DONE]') continue;

        let payload: SsePayload;
        try {
          payload = JSON.parse(data) as SsePayload;
        } catch {
          continue;
        }

        const events = mapSsePayload(payload, toolBlocks);
        for (const event of events) {
          yield event;
        }
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Stream read failed';
    yield { type: 'error', message };
  } finally {
    reader.releaseLock();
  }
}

function mapSsePayload(
  payload: SsePayload,
  toolBlocks: Map<number, ToolAccumulator>,
): StreamEvent[] {
  const events: StreamEvent[] = [];

  if (payload.type === 'content_block_start' && payload.content_block) {
    const index = payload.index ?? 0;
    if (payload.content_block.type === 'tool_use' && payload.content_block.id) {
      const tool: ToolAccumulator = {
        id: payload.content_block.id,
        name: payload.content_block.name ?? 'unknown',
        partialJson: '',
      };
      toolBlocks.set(index, tool);
      events.push({
        type: 'tool_use_start',
        id: tool.id,
        name: tool.name,
      });
    }
  }

  if (payload.type === 'content_block_delta' && payload.delta) {
    const index = payload.index ?? 0;
    if (payload.delta.type === 'text_delta' && payload.delta.text) {
      events.push({ type: 'text_delta', text: payload.delta.text });
    }
    if (payload.delta.type === 'input_json_delta' && payload.delta.partial_json) {
      const tool = toolBlocks.get(index);
      if (tool) {
        tool.partialJson += payload.delta.partial_json;
        events.push({
          type: 'tool_use_delta',
          id: tool.id,
          partialJson: payload.delta.partial_json,
        });
      }
    }
  }

  if (payload.type === 'content_block_stop') {
    const index = payload.index ?? 0;
    const tool = toolBlocks.get(index);
    if (tool) {
      let input: Record<string, unknown> = {};
      try {
        input = JSON.parse(tool.partialJson || '{}') as Record<string, unknown>;
      } catch {
        input = {};
      }
      events.push({
        type: 'tool_use_end',
        id: tool.id,
        name: tool.name,
        input,
      });
      toolBlocks.delete(index);
    }
  }

  if (payload.type === 'message_delta' && payload.message) {
    events.push({
      type: 'message_end',
      stopReason: payload.message.stop_reason ?? null,
    });
  }

  if (payload.type === 'message_stop') {
    events.push({ type: 'message_end', stopReason: 'end_turn' });
  }

  return events;
}