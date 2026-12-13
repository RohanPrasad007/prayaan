import { z } from "zod";

export const realtimeTopicSchema = z.string().regex(
  /^(offer|trip):[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
);
