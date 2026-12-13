import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { realtimeTopicSchema } from "./realtime-token-schema.js";

const offerTopic = "offer:00000000-0000-4000-8000-000000000001";

describe("Realtime token topic contract", () => {
  it("uses the runtime validator in OpenAPI", () => {
    const document = JSON.parse(readFileSync(
      new URL("../../../../docs/api/openapi.yaml", import.meta.url), "utf8",
    ));
    const generated = z.toJSONSchema(realtimeTopicSchema, { io: "input" });
    delete generated.$schema;
    const parameter = document.paths["/api/v1/realtime/token"].get.parameters
      .find((entry: { name: string }) => entry.name === "topic");
    expect(parameter).toMatchObject({ in: "query", required: true, schema: generated });
  });

  it("accepts only offer or trip topics with the full lowercase UUID shape", () => {
    expect(realtimeTopicSchema.safeParse(offerTopic).success).toBe(true);
    expect(realtimeTopicSchema.safeParse(offerTopic.replace("offer:", "trip:")).success).toBe(true);
    for (const topic of [
      "order:00000000-0000-4000-8000-000000000001",
      "offer:00000000-0000-4000-8000-00000000000g",
      "offer:00000000-0000-4000-8000-000000000001-extra",
      offerTopic.toUpperCase(),
    ]) expect(realtimeTopicSchema.safeParse(topic).success).toBe(false);
  });
});
