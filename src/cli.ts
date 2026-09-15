import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { trimConversation } from './trim.ts';

const HELP = `Usage: ctrim <chat.json> --max-tokens <n> [options]

Options:
  -m, --max-tokens <n>  Token ceiling for retained messages (required)
  -o, --output <path>   Write trimmed JSON to a file instead of stdout
      --pretty          Indent emitted JSON by two spaces
  -h, --help            Show this help text
`;

export interface CliOptions {
  input: string;
  maxTokens: number;
  pretty: boolean;
  output?: string;
}

export function parseCli(argv: string[]): CliOptions | null {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    strict: true,
    options: {
      'max-tokens': { type: 'string', short: 'm' },
      output: { type: 'string', short: 'o' },
      pretty: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    return null;
  }
  if (positionals.length !== 1) {
    throw new Error('expected exactly one conversation file');
  }
  const rawMax = values['max-tokens'];
  if (typeof rawMax !== 'string') {
    throw new Error('--max-tokens is required');
  }
  const maxTokens = Number(rawMax);
  if (!Number.isInteger(maxTokens) || maxTokens < 1) {
    throw new Error('--max-tokens must be a positive integer');
  }
  return {
    input: positionals[0],
    maxTokens,
    pretty: Boolean(values.pretty),
    output: typeof values.output === 'string' ? values.output : undefined,
  };
}

export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  let options: CliOptions | null;
  try {
    options = parseCli(argv);
  } catch (error) {
    console.error(`ctrim: ${(error as Error).message}`);
    return 2;
  }
  if (options === null) {
    process.stdout.write(HELP);
    return 0;
  }
  try {
    const raw = await readFile(options.input, 'utf8');
    const parsed: unknown = JSON.parse(raw);
    const result = trimConversation(parsed, options.maxTokens);
    const body = JSON.stringify(result.conversation, null, options.pretty ? 2 : 0) + '\n';
    if (options.output) {
      await writeFile(options.output, body, 'utf8');
    } else {
      process.stdout.write(body);
    }
    console.error(
      `ctrim: ${result.originalTokens} -> ${result.tokens} tokens, removed ${result.removed} message(s)`,
    );
    return result.underCeiling ? 0 : 1;
  } catch (error) {
    console.error(`ctrim: ${(error as Error).message}`);
    return 2;
  }
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error) => {
      console.error(`ctrim: ${(error as Error).message}`);
      process.exitCode = 2;
    });
}
