# ctrim-cli

Conversation JSON often carries more history than a model call needs. `ctrim-cli` estimates a lightweight token count, removes the oldest non-system messages, and keeps the newest context under a requested ceiling.

## Quick start

```sh
node --experimental-strip-types src/cli.ts chat.json --max-tokens 3000 --output chat.trimmed.json
```

The command writes the trimmed conversation object to `--output`; without it the object goes to stdout. A short accounting line goes to stderr.

## Flags

| Flag | Value | Default | Behaviour |
| --- | --- | --- | --- |
| `--max-tokens` | positive integer | required | Token ceiling for the retained messages. |
| `--output` | path | stdout | Destination for the trimmed JSON. |
| `--pretty` | flag | off | Indent the emitted JSON by two spaces. |
| `--help` | flag | off | Print usage and exit with code 0. |

## Token model

The estimator is deliberately simple and dependency-free: each word, number, or punctuation mark counts as one token, and every message adds a four-token envelope. This is an approximation, not a model tokenizer.

System messages are pinned. The trimmer removes the oldest non-system messages first and always keeps the final message, even when that message alone exceeds the ceiling.

## Sample input

```json
{"messages":[{"role":"system","content":"Be brief."},{"role":"user","content":"Summarize the archive log for Monday."},{"role":"assistant","content":"No incidents were recorded."}]}
```

## Sample output

```json
{"messages":[{"role":"system","content":"Be brief."},{"role":"assistant","content":"No incidents were recorded."}]}
```

The stderr summary reports original and final estimates plus the number of removed messages.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Trimmed conversation is at or below the ceiling. |
| `1` | Only pinned or final messages remain and the ceiling is still exceeded. |
| `2` | Invalid arguments, unreadable input, or malformed JSON. |

## Tests

```sh
npm test
```

The test suite uses `node:test` and temporary files only. No network access or external packages are involved.
