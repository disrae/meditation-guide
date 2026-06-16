import type { PracticeProfile, UpdateProfileArgs } from '@/lib/profile';
import { saveProfile } from '@/lib/profile';
import { clampSitSeconds, resolveCurrentSitSeconds } from '@/lib/profile/sitProgression';

import {
  parseEndSessionArgs,
  parseShowChipsArgs,
  parseShowTimerArgs,
  parseUpdateProfileArgs,
  type ToolCall,
  type ToolExecutionResult,
} from './types';

export function mergeProfileUpdate(
  profile: PracticeProfile,
  args: UpdateProfileArgs,
): PracticeProfile {
  return {
    ...profile,
    experience: args.experience ?? profile.experience,
    intentions: args.intentions ?? profile.intentions,
    constraints: args.constraints ?? profile.constraints,
    preferences: {
      ...profile.preferences,
      ...args.preferences,
    },
    guideMemory: args.guideMemory ?? profile.guideMemory,
    currentSitSeconds: resolveCurrentSitSeconds(profile, args),
    updatedAt: Date.now(),
  };
}

export async function executeToolCall(
  tool: ToolCall,
  profile: PracticeProfile,
): Promise<{ profile: PracticeProfile; result: ToolExecutionResult }> {
  switch (tool.name) {
    case 'show_timer': {
      const args = parseShowTimerArgs(tool.input);
      if (!args) {
        return {
          profile,
          result: {
            toolUseId: tool.id,
            content: JSON.stringify({ error: 'Invalid timer arguments' }),
            sideEffects: [],
          },
        };
      }
      const cappedSeconds = clampSitSeconds(profile, args.seconds);
      const timerArgs = { ...args, seconds: cappedSeconds };
      const capped = cappedSeconds !== args.seconds;

      return {
        profile,
        result: {
          toolUseId: tool.id,
          content: JSON.stringify({
            status: 'timer_offered',
            seconds: cappedSeconds,
            ...(capped ? { requested: args.seconds, capped: true } : {}),
          }),
          sideEffects: [{ type: 'show_timer', args: timerArgs }],
        },
      };
    }

    case 'show_chips': {
      const args = parseShowChipsArgs(tool.input);
      if (!args) {
        return {
          profile,
          result: {
            toolUseId: tool.id,
            content: JSON.stringify({ error: 'Invalid chips arguments' }),
            sideEffects: [],
          },
        };
      }
      return {
        profile,
        result: {
          toolUseId: tool.id,
          content: JSON.stringify({ status: 'chips_shown', count: args.options.length }),
          sideEffects: [{ type: 'show_chips', args }],
        },
      };
    }

    case 'update_profile': {
      const args = parseUpdateProfileArgs(tool.input);
      const updated = mergeProfileUpdate(profile, args);
      await saveProfile(updated);
      return {
        profile: updated,
        result: {
          toolUseId: tool.id,
          content: JSON.stringify({ status: 'profile_updated' }),
          sideEffects: [{ type: 'profile_updated' }],
        },
      };
    }

    case 'end_session': {
      const args = parseEndSessionArgs(tool.input);
      let updated = profile;
      if (args.finalSummary) {
        const memory = profile.guideMemory
          ? `${profile.guideMemory}\n\n${args.finalSummary}`
          : args.finalSummary;
        updated = mergeProfileUpdate(profile, { guideMemory: memory });
        await saveProfile(updated);
      }
      return {
        profile: updated,
        result: {
          toolUseId: tool.id,
          content: JSON.stringify({ status: 'session_ended' }),
          sideEffects: [{ type: 'end_session', args }],
        },
      };
    }

    default:
      return {
        profile,
        result: {
          toolUseId: tool.id,
          content: JSON.stringify({ error: `Unknown tool: ${tool.name}` }),
          sideEffects: [],
        },
      };
  }
}