import { ExecutionContext } from '../types';

const TEMPLATE_REGEX = /\{\{\s*([a-zA-Z0-9_-]+)\.output(?:\.([^}]+))?\s*\}\}/g;

function getPathValue(value: unknown, path?: string): unknown {
  if (!path) {
    return value;
  }
  const parts = path.split('.').filter(Boolean);
  let current: unknown = value;
  for (const part of parts) {
    if (current == null || typeof current !== 'object') {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

export function resolveTemplate(text: string, context: ExecutionContext): string {
  return text.replace(TEMPLATE_REGEX, (_match, nodeId: string, path?: string) => {
    const output = context[nodeId]?.output;
    const value = getPathValue(output, path);
    if (value === undefined || value === null) {
      return '';
    }
    if (typeof value === 'string') {
      return value;
    }
    return JSON.stringify(value);
  });
}
