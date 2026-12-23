export type Payload =
  | { kind: 'empty' }
  | { kind: 'json'; text: string; summary: string }
  | { kind: 'text'; text: string; summary: string }
  | { kind: 'bytes'; size: number; summary: string };

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Finds the sentence a person wrote in a JSON payload, if there is one. */
function summarize(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    const fields = value as Record<string, unknown>;
    for (const name of ['text', 'fact', 'content', 'name', 'title']) {
      if (typeof fields[name] === 'string') return fields[name];
    }
  }
  return JSON.stringify(value);
}

/** A payload is any bytes. This shows JSON and text as such, and gives the size of the rest. */
export function decodePayload(base64: string): Payload {
  if (base64 === '') return { kind: 'empty' };
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return { kind: 'bytes', size: bytes.length, summary: `${bytes.length} bytes` };
  }
  try {
    const value: unknown = JSON.parse(text);
    return { kind: 'json', text: JSON.stringify(value, null, 2), summary: oneLine(summarize(value)) };
  } catch {
    return { kind: 'text', text, summary: oneLine(text) };
  }
}
