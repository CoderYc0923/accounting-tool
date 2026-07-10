import type { ActionResult } from '@/composables/useActionResultsFeedback';
import type { ChatResponse } from './index';

export interface ChatStreamEvent {
  type: string;
  content?: string;
  sessionId?: string;
  actionResults?: ActionResult[];
  transactionCreated?: ChatResponse['transactionCreated'];
  ragAvailable?: boolean;
}

export interface ChatStreamCallbacks {
  onSession?: (sessionId: string) => void;
  onToken?: (content: string) => void;
  onDone?: (payload: ChatStreamEvent) => void;
  onError?: (err: Error) => void;
}

const CHAT_STREAM_TIMEOUT_MS = 45000;

function handleUnauthorized(status: number) {
  if (status === 401) {
    localStorage.removeItem('token');
    if (!window.location.pathname.includes('/login')) {
      window.location.href = '/login';
    }
  }
}

function parseSseLines(buffer: string): { events: ChatStreamEvent[]; rest: string } {
  const events: ChatStreamEvent[] = [];
  const parts = buffer.split('\n');
  const rest = parts.pop() ?? '';

  for (const line of parts) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) continue;
    const json = trimmed.slice(5).trim();
    if (!json) continue;
    try {
      events.push(JSON.parse(json) as ChatStreamEvent);
    } catch {
      /* skip malformed chunk */
    }
  }

  return { events, rest };
}

/** POST /api/ai/chat with stream:true — SSE token-by-token assistant reply */
export async function chatStream(
  data: { message: string; sessionId?: string },
  callbacks: ChatStreamCallbacks,
  signal?: AbortSignal,
): Promise<void> {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch('/api/ai/chat', {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...data, stream: true }),
      signal,
    });
  } catch (err) {
    const error = err instanceof Error ? err : new Error('网络错误');
    callbacks.onError?.(error);
    throw error;
  }

  if (!response.ok) {
    handleUnauthorized(response.status);
    const error = new Error(`请求失败 (${response.status})`);
    callbacks.onError?.(error);
    throw error;
  }

  const reader = response.body?.getReader();
  if (!reader) {
    const error = new Error('无法读取流式响应');
    callbacks.onError?.(error);
    throw error;
  }

  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const { events, rest } = parseSseLines(buffer);
      buffer = rest;

      for (const event of events) {
        if (event.type === 'session' && event.sessionId) {
          callbacks.onSession?.(event.sessionId);
        } else if (event.type === 'token' && event.content) {
          callbacks.onToken?.(event.content);
        } else if (event.type === 'done') {
          callbacks.onDone?.(event);
        }
      }
    }
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      const error = new Error('请求超时');
      callbacks.onError?.(error);
      throw error;
    }
    const error = err instanceof Error ? err : new Error('流式读取失败');
    callbacks.onError?.(error);
    throw error;
  }
}

/** chatStream with built-in timeout AbortController */
export function chatStreamWithTimeout(
  data: { message: string; sessionId?: string },
  callbacks: ChatStreamCallbacks,
): { promise: Promise<void>; abort: () => void } {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CHAT_STREAM_TIMEOUT_MS);

  const promise = chatStream(data, callbacks, controller.signal).finally(() => {
    clearTimeout(timeoutId);
  });

  return {
    promise,
    abort: () => {
      clearTimeout(timeoutId);
      controller.abort();
    },
  };
}
