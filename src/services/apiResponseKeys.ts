export type ApiResponseRecord = Record<string, unknown>;

function isRecord(value: unknown): value is ApiResponseRecord {
  return Object.prototype.toString.call(value) === '[object Object]';
}

function getContext(context?: string): string {
  return context && context.trim() ? context.trim() : 'apiResponse';
}

function invalidSourceMessage(key: string, context: string): string {
  return `Expected ${context} to be an object when reading required key "${key}"`;
}

function missingKeyMessage(key: string, context: string): string {
  return `Missing required key "${key}" in ${context}`;
}

export function getRequiredApiResponseKey<T = unknown>(
  source: unknown,
  key: string,
  context?: string,
): T {
  const resolvedContext = getContext(context);

  if (!isRecord(source)) {
    throw new Error(invalidSourceMessage(key, resolvedContext));
  }

  if (!Object.prototype.hasOwnProperty.call(source, key)) {
    throw new Error(missingKeyMessage(key, resolvedContext));
  }

  return source[key] as T;
}

export function getOptionalApiResponseKey<T = unknown>(
  source: unknown,
  key: string,
): T | undefined {
  if (!isRecord(source)) {
    return undefined;
  }

  if (!Object.prototype.hasOwnProperty.call(source, key)) {
    return undefined;
  }

  return source[key] as T;
}
