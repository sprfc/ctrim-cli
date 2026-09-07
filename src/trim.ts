export interface ChatMessage {
  role: string;
  content: string;
  [key: string]: unknown;
}

export interface Conversation {
  messages: ChatMessage[];
  [key: string]: unknown;
}

export interface TrimResult {
  conversation: Conversation;
  originalTokens: number;
  tokens: number;
  removed: number;
  underCeiling: boolean;
}

const TOKEN_PATTERN = /[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu;

export function estimateTokens(text: string): number {
  if (text.length === 0) {
    return 0;
  }
  const parts = text.match(TOKEN_PATTERN);
  return parts ? parts.length : 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseConversation(value: unknown): Conversation {
  if (!isRecord(value)) {
    throw new Error('conversation must be a JSON object');
  }
  if (!Array.isArray(value.messages)) {
    throw new Error('conversation.messages must be an array');
  }
  const messages = value.messages.map((entry, index) => {
    if (!isRecord(entry)) {
      throw new Error(`message ${index} must be an object`);
    }
    if (typeof entry.role !== 'string' || entry.role.trim() === '') {
      throw new Error(`message ${index} role must be a non-empty string`);
    }
    if (typeof entry.content !== 'string') {
      throw new Error(`message ${index} content must be a string`);
    }
    return { ...entry, role: entry.role, content: entry.content } as ChatMessage;
  });
  return { ...value, messages };
}

export function messageTokens(message: ChatMessage): number {
  return 4 + estimateTokens(message.role) + estimateTokens(message.content);
}

export function conversationTokens(messages: ChatMessage[]): number {
  return messages.reduce((total, message) => total + messageTokens(message), 0);
}

export function trimConversation(input: unknown, maxTokens: number): TrimResult {
  if (!Number.isInteger(maxTokens) || maxTokens < 1) {
    throw new Error('maxTokens must be a positive integer');
  }
  const conversation = parseConversation(input);
  const messages = conversation.messages.map((message) => ({ ...message }));
  const originalTokens = conversationTokens(messages);
  let removed = 0;
  let tokens = originalTokens;
  while (tokens > maxTokens && messages.length > 1) {
    let dropIndex = -1;
    for (let index = 0; index < messages.length - 1; index += 1) {
      if (messages[index].role !== 'system') {
        dropIndex = index;
        break;
      }
    }
    if (dropIndex === -1) {
      break;
    }
    const dropped = messages.splice(dropIndex, 1)[0];
    tokens -= messageTokens(dropped);
    removed += 1;
  }
  const finalTokens = conversationTokens(messages);
  return {
    conversation: { ...conversation, messages },
    originalTokens,
    tokens: finalTokens,
    removed,
    underCeiling: finalTokens <= maxTokens,
  };
}
