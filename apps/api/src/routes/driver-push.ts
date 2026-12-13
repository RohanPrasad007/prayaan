import { Router } from "express";
import { Expo } from "expo-server-sdk";
import { z } from "zod";
import { pool } from "../db.js";
import { registerDriverPushDevice } from "../push-device-registration.js";
import { ApiError, type AuthedRequest, asyncRoute, parse } from "../http.js";
import { requireDriver } from "./fleet.js";
import { registerDriverPushDeviceSchema } from "./driver-push-schema.js";

const router = Router();
const uuid = z.uuid();

router.put("/driver/push-devices/:deviceId", asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const driver = await requireDriver(actor);
  const deviceId = parse(uuid, request.params.deviceId);
  const input = parse(registerDriverPushDeviceSchema, request.body);
  if (!Expo.isExpoPushToken(input.expoPushToken)) throw new ApiError(400, "INVALID_PUSH_TOKEN", "Invalid Expo push token");
  response.json({ data: await registerDriverPushDevice(driver.id, deviceId, input.expoPushToken) });
}));

router.delete("/driver/push-devices/:deviceId", asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const driver = await requireDriver(actor);
  const deviceId = parse(uuid, request.params.deviceId);
  await pool.query("update app.driver_push_tokens set revoked_at=now(),updated_at=now() where driver_id=$1 and device_id=$2", [driver.id, deviceId]);
  response.status(204).end();
}));

export default router;
