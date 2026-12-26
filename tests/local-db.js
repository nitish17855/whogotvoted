// The workspace can also contain the live Neon connection. Only test on loopback.
const configured = new URL(process.env.DATABASE_URL);
if (!["127.0.0.1", "localhost", "[::1]"].includes(configured.hostname)) {
  if (!process.env.LOCAL_DB_PASSWORD)
    throw Error("Set LOCAL_DB_PASSWORD for the local Docker database.");
  const local = new URL("postgres://wrapped@127.0.0.1:5447/wrapped");
  local.password = process.env.LOCAL_DB_PASSWORD;
  process.env.DATABASE_URL = local.href;
}
