import { buildServer } from "./app.js";
import { loadConfig } from "./config.js";

const config = loadConfig();
const { app } = await buildServer(config);

if (config.profile === "team" && config.host !== "127.0.0.1") {
  // F-30 AC-2 (P1) will refuse to start without TLS / a trusted proxy; for now only warn.
  app.log.warn("team profile without TLS termination: put PactUI behind a TLS reverse proxy");
}

const shutdown = async (signal: string) => {
  app.log.info({ signal }, "shutting down");
  await app.close();
  process.exit(0);
};
process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

try {
  await app.listen({ host: config.host, port: config.port });
  app.log.info({ profile: config.profile, dataDir: config.dataDir }, "PactUI server ready");
} catch (err) {
  app.log.error({ err }, "failed to start");
  process.exit(1);
}
