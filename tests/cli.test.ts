import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { main, parseCli } from '../src/cli.ts';

test('parseCli rejects a missing token ceiling', () => {
  assert.throws(() => parseCli(['chat.json']), /max-tokens/);
});

test('parseCli accepts flags and a positional input', () => {
  const options = parseCli(['chat.json', '--max-tokens', '12', '--pretty']);
  assert.equal(options?.input, 'chat.json');
  assert.equal(options?.maxTokens, 12);
  assert.equal(options?.pretty, true);
});

test('main writes trimmed JSON to an output file', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ctrim-'));
  try {
    const input = join(dir, 'chat.json');
    const output = join(dir, 'trimmed.json');
    const conversation = {
      messages: [
        { role: 'system', content: 'Keep this.' },
        { role: 'user', content: 'old archived question with many words' },
        { role: 'assistant', content: 'old archived answer with many words' },
        { role: 'user', content: 'latest' },
      ],
    };
    await writeFile(input, JSON.stringify(conversation), 'utf8');
    const code = await main([input, '--max-tokens', '24', '--output', output]);
    assert.equal(code, 0);
    const trimmed = JSON.parse(await readFile(output, 'utf8')) as { messages: unknown[] };
    assert.ok(trimmed.messages.length < conversation.messages.length);
    assert.equal(trimmed.messages.length, 2);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
