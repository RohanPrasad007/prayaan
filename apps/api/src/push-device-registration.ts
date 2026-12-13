import { transaction } from "./db.js";

export async function registerDriverPushDevice(driverId: string, deviceId: string, expoToken: string):
  Promise<{ id: string; device_id: string; created_at: Date; updated_at: Date }> {
  return transaction(async (client) => {
    // A reinstall can change the local device ID while Expo keeps its token.
    // Serialize transfers of that token across simultaneous API instances.
    await client.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [`expo-push:${expoToken}`]);
    await client.query(
      `update app.driver_push_tokens set revoked_at=now(),updated_at=now()
       where driver_id=$1 and expo_token=$2 and device_id<>$3 and revoked_at is null`,
      [driverId, expoToken, deviceId],
    );
    const result = await client.query<{ id: string; device_id: string;
      created_at: Date; updated_at: Date }>(
      `insert into app.driver_push_tokens(driver_id,device_id,expo_token) values($1,$2,$3)
       on conflict(driver_id,device_id) do update set expo_token=excluded.expo_token,
         revoked_at=null,updated_at=now()
       returning id,device_id,created_at,updated_at`,
      [driverId, deviceId, expoToken],
    );
    if (!result.rows[0]) throw new Error("Push device registration returned no row");
    return result.rows[0];
  });
}
