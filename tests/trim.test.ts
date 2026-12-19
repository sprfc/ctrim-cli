import test from 'node:test';
import assert from 'node:assert/strict';
import {
  conversationTokens,
  estimateTokens,
  parseConversation,
  trimConversation,
} from '../src/trim.ts';

test('estimateTokens counts words and punctuation', () => {
  assert.equal(estimateTokens(''), 0);
  assert.equal(estimateTokens('archive log, Monday.'), 5);
});

test('parseConversation validates message shape', () => {
  assert.throws(() => parseConversation({ messages: [{}] }), /role/);
  assert.throws(() => parseConversation({ messages: [{ role: 'user', content: 4 }] }), /content/);
});

test('trim removes oldest non-system messages first', () => {
  const input = {
    messages: [
      { role: 'system', content: 'You are terse.' },
      { role: 'user', content: 'old question with several words' },
      { role: 'assistant', content: 'old answer with several words' },
      { role: 'user', content: 'latest' },
    ],
  };
  const result = trimConversation(input, 20);
  assert.equal(result.removed, 2);
  assert.equal(result.underCeiling, true);
  assert.deepEqual(
    result.conversation.messages.map((message) => message.role),
    ['system', 'user'],
  );
  assert.equal(result.conversation.messages[1].content, 'latest');
});

test('trim keeps the final message when the ceiling is tight', () => {
  const input = {
    messages: [
      { role: 'system', content: 'Pinned.' },
      { role: 'user', content: 'A very long archived question that cannot fit.' },
    ],
  };
  const result = trimConversation(input, 2);
  assert.equal(result.removed, 0);
  assert.equal(result.underCeiling, false);
  assert.equal(result.conversation.messages.length, 2);
  assert.equal(result.tokens, conversationTokens(result.conversation.messages));
});

test('empty history is already under the ceiling', () => {
  const result = trimConversation({ messages: [] }, 10);
  assert.equal(result.removed, 0);
  assert.equal(result.underCeiling, true);
});
