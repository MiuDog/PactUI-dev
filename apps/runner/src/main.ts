import { buildCli } from "./cli.js";

try {
  await buildCli().parseAsync(process.argv);
} catch (err) {
  console.error(`pactui: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
