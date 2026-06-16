import { useCallback, useEffect, useRef, useState } from 'react';

import { streamChat } from '@/lib/api/chat';
import type { ApiMessage, ContentBlock, ToolUseContentBlock } from '@/lib/api/types';
import type { PracticeProfile } from '@/lib/profile';
import { buildSessionContext, recordAppOpen, saveProfile } from '@/lib/profile';
import { recordSitCompletion } from '@/lib/profile/sitProgression';
import { executeToolCall } from '@/lib/tools/executor';
import type { ShowTimerArgs, ToolCall } from '@/lib/tools/types';

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
};

export type PracticeState = {
  seconds: number;
  label?: string;
  toolUseId: string;
  started: boolean;
} | null;

type StreamState = {
  text: string;
  toolCalls: ToolCall[];
};

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function buildAssistantContent(text: string, toolCalls: ToolCall[]): string | ContentBlock[] {
  if (toolCalls.length === 0) {
    return text;
  }

  const blocks: ContentBlock[] = [];
  if (text.trim().length > 0) {
    blocks.push({ type: 'text', text });
  }

  for (const tool of toolCalls) {
    blocks.push({
      type: 'tool_use',
      id: tool.id,
      name: tool.name,
      input: tool.input,
    } satisfies ToolUseContentBlock);
  }

  return blocks;
}

export function useChatSession(
  profile: PracticeProfile | null,
  onProfileChange?: (profile: PracticeProfile) => void,
) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chips, setChips] = useState<string[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [practice, setPractice] = useState<PracticeState>(null);
  const [hasOpenedSession, setHasOpenedSession] = useState(false);

  const messagesRef = useRef<ChatMessage[]>([]);
  const apiMessagesRef = useRef<ApiMessage[]>([]);
  const profileRef = useRef<PracticeProfile | null>(profile);
  const practiceRef = useRef<PracticeState>(null);
  const runIdRef = useRef(0);
  const runStreamRef = useRef<
    (
      kind: 'session_open' | 'chat',
      runId: number,
      sessionContext?: ReturnType<typeof buildSessionContext>,
    ) => Promise<boolean>
  >(async () => false);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    practiceRef.current = practice;
  }, [practice]);

  const syncMessages = useCallback((next: ChatMessage[]) => {
    messagesRef.current = next;
    setMessages(next);
  }, []);

  const syncApiMessages = useCallback((next: ApiMessage[]) => {
    apiMessagesRef.current = next;
  }, []);

  const processToolCalls = useCallback(
    async (toolCalls: ToolCall[], runId: number) => {
      let currentProfile = profileRef.current;
      if (!currentProfile) return;

      const toolResultBlocks: ContentBlock[] = [];
      let shouldEndSession = false;
      let timerToStart: (ShowTimerArgs & { toolUseId: string }) | null = null;

      for (const tool of toolCalls) {
        if (runIdRef.current !== runId) return;

        const { profile: nextProfile, result } = await executeToolCall(tool, currentProfile);
        currentProfile = nextProfile;
        profileRef.current = nextProfile;

        if (tool.name !== 'show_timer') {
          toolResultBlocks.push({
            type: 'tool_result',
            tool_use_id: result.toolUseId,
            content: result.content,
          });
        }

        for (const effect of result.sideEffects) {
          if (effect.type === 'show_chips') {
            setChips(effect.args.options);
          }
          if (effect.type === 'show_timer') {
            timerToStart = {
              ...effect.args,
              toolUseId: result.toolUseId,
            };
          }
          if (effect.type === 'end_session') {
            shouldEndSession = true;
          }
        }
      }

      if (toolResultBlocks.length > 0) {
        syncApiMessages([
          ...apiMessagesRef.current,
          { role: 'user', content: toolResultBlocks },
        ]);
      }

      if (shouldEndSession) {
        syncMessages([]);
        syncApiMessages([]);
        setChips([]);
      }

      if (timerToStart) {
        setPractice({
          seconds: timerToStart.seconds,
          label: timerToStart.label,
          toolUseId: timerToStart.toolUseId,
          started: false,
        });
        return;
      }

      const nextRunId = ++runIdRef.current;
      await runStreamRef.current('chat', nextRunId);
    },
    [syncApiMessages, syncMessages],
  );

  const runStream = useCallback(
    async (
      kind: 'session_open' | 'chat',
      runId: number,
      sessionContext?: ReturnType<typeof buildSessionContext>,
    ): Promise<boolean> => {
      const currentProfile = profileRef.current;
      if (!currentProfile) return false;

      setIsStreaming(true);
      setError(null);

      const streamState: StreamState = { text: '', toolCalls: [] };
      const pendingTools = new Map<string, { name: string; partialJson: string }>();
      let failed = false;

      try {
        for await (const event of streamChat({
          kind,
          profile: currentProfile,
          messages: apiMessagesRef.current,
          deviceId: currentProfile.deviceId,
          sessionContext,
        })) {
          if (runIdRef.current !== runId) return false;

          if (event.type === 'text_delta') {
            streamState.text += event.text;
            const visibleText = streamState.text.trim();
            if (visibleText.length === 0) continue;

            setMessages((prev) => {
              const withoutStreaming = prev.filter((m) => m.id !== 'streaming');
              return [
                ...withoutStreaming,
                { id: 'streaming', role: 'assistant', text: streamState.text },
              ];
            });
          }

          if (event.type === 'tool_use_start') {
            pendingTools.set(event.id, { name: event.name, partialJson: '' });
          }

          if (event.type === 'tool_use_delta') {
            const pending = pendingTools.get(event.id);
            if (pending) {
              pending.partialJson += event.partialJson;
            }
          }

          if (event.type === 'tool_use_end') {
            pendingTools.delete(event.id);
            streamState.toolCalls.push({
              id: event.id,
              name: event.name,
              input: event.input,
            });
          }

          if (event.type === 'error') {
            setError(event.message);
            failed = true;
            return false;
          }
        }

        if (runIdRef.current !== runId) return false;

        const assistantText = streamState.text.trim();
        const toolCalls = streamState.toolCalls;

        const finalizedMessages = messagesRef.current.filter((m) => m.id !== 'streaming');
        if (assistantText.length > 0) {
          const assistantMessage: ChatMessage = {
            id: createId(),
            role: 'assistant',
            text: assistantText,
          };
          syncMessages([...finalizedMessages, assistantMessage]);
        } else {
          syncMessages(finalizedMessages);
        }

        const assistantApiContent = buildAssistantContent(assistantText, toolCalls);
        syncApiMessages([
          ...apiMessagesRef.current,
          { role: 'assistant', content: assistantApiContent },
        ]);

        if (toolCalls.length > 0) {
          await processToolCalls(toolCalls, runId);
        }

        return !failed;
      } finally {
        if (runIdRef.current === runId) {
          setIsStreaming(false);
        }
      }
    },
    [processToolCalls, syncApiMessages, syncMessages],
  );

  useEffect(() => {
    runStreamRef.current = runStream;
  }, [runStream]);

  const openSession = useCallback(async () => {
    if (!profileRef.current || hasOpenedSession) return;

    const currentProfile = profileRef.current;
    const sessionContext = buildSessionContext(currentProfile);
    const runId = ++runIdRef.current;
    const success = await runStream('session_open', runId, sessionContext);

    const openedProfile = recordAppOpen(currentProfile);
    profileRef.current = openedProfile;
    await saveProfile(openedProfile);
    onProfileChange?.(openedProfile);

    if (success) {
      setHasOpenedSession(true);
    }
  }, [hasOpenedSession, onProfileChange, runStream]);

  const declinePendingPractice = useCallback(() => {
    const pending = practiceRef.current;
    if (!pending || pending.started) return;

    syncApiMessages([
      ...apiMessagesRef.current,
      {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: pending.toolUseId,
            content: JSON.stringify({ status: 'timer_declined', seconds: 0 }),
          },
        ],
      },
    ]);
    setPractice(null);
  }, [syncApiMessages]);

  const startPractice = useCallback(() => {
    setPractice((prev) => (prev && !prev.started ? { ...prev, started: true } : prev));
  }, []);

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || !profileRef.current || isStreaming) return;

      setChips([]);
      setError(null);
      declinePendingPractice();

      const userMessage: ChatMessage = {
        id: createId(),
        role: 'user',
        text: trimmed,
      };

      const nextMessages = [...messagesRef.current.filter((m) => m.id !== 'streaming'), userMessage];
      syncMessages(nextMessages);
      syncApiMessages([...apiMessagesRef.current, { role: 'user', content: trimmed }]);

      const runId = ++runIdRef.current;
      await runStream('chat', runId);
    },
    [declinePendingPractice, isStreaming, runStream, syncApiMessages, syncMessages],
  );

  const completePractice = useCallback(
    async (completed: boolean, seconds: number) => {
      const practiceState = practiceRef.current;
      if (!practiceState?.started) return;

      setPractice(null);

      const currentProfile = profileRef.current;
      if (currentProfile) {
        const updatedProfile = recordSitCompletion(currentProfile, completed, seconds);
        if (updatedProfile !== currentProfile) {
          profileRef.current = updatedProfile;
          await saveProfile(updatedProfile);
          onProfileChange?.(updatedProfile);
        }
      }

      const resultContent = JSON.stringify({
        completed,
        seconds,
        status: completed ? 'timer_completed' : 'timer_ended_early',
      });

      syncApiMessages([
        ...apiMessagesRef.current,
        {
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: practiceState.toolUseId,
              content: resultContent,
            },
          ],
        },
      ]);

      const runId = ++runIdRef.current;
      await runStream('chat', runId);
    },
    [onProfileChange, runStream, syncApiMessages],
  );

  const setProfile = useCallback((next: PracticeProfile) => {
    profileRef.current = next;
  }, []);

  return {
    messages,
    chips,
    isStreaming,
    error,
    practice,
    hasOpenedSession,
    openSession,
    sendMessage,
    startPractice,
    completePractice,
    setProfile,
  };
}