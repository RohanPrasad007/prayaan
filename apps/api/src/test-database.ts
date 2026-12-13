export function testDatabaseSsl(connectionString: string): false | { rejectUnauthorized: false } {
  const hostname = new URL(connectionString).hostname;
  return ["localhost", "127.0.0.1", "[::1]"].includes(hostname)
    ? false
    : { rejectUnauthorized: false };
}
