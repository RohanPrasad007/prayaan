import { randomUUID } from "node:crypto";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function safeRequestId(supplied: string | undefined): string {
  return supplied && uuid.test(supplied) ? supplied.toLowerCase() : randomUUID();
}
