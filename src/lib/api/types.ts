import type { PracticeProfile, SessionContext } from '@/lib/profile';

export type ChatKind = 'session_open' | 'chat';

export type TextContentBlock = {
  type: 'text';
  text: string;
};

export type ToolUseContentBlock = {
  type: 'tool_use';
  id: string;
  name: string;
  input: Record<string, unknown>;
};

export type ToolResultContentBlock = {
  type: 'tool_result';
  tool_use_id: string;
  content: string;
};

export type ContentBlock =
  | TextContentBlock
  | ToolUseContentBlock
  | ToolResultContentBlock;

export type ApiMessage = {
  role: 'user' | 'assistant';
  content: string | ContentBlock[];
};

export type ChatRequest = {
  kind: ChatKind;
  profile: PracticeProfile;
  messages?: ApiMessage[];
  deviceId: string;
  sessionContext?: SessionContext;
};

export type StreamTextDelta = {
  type: 'text_delta';
  text: string;
};

export type StreamToolUseStart = {
  type: 'tool_use_start';
  id: string;
  name: string;
};

export type StreamToolUseDelta = {
  type: 'tool_use_delta';
  id: string;
  partialJson: string;
};

export type StreamToolUseEnd = {
  type: 'tool_use_end';
  id: string;
  name: string;
  input: Record<string, unknown>;
};

export type StreamMessageEnd = {
  type: 'message_end';
  stopReason: string | null;
};

export type StreamError = {
  type: 'error';
  message: string;
};

export type StreamEvent =
  | StreamTextDelta
  | StreamToolUseStart
  | StreamToolUseDelta
  | StreamToolUseEnd
  | StreamMessageEnd
  | StreamError;