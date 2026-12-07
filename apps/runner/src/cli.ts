import { Command } from "commander";
import { API_VERSION } from "@pactui/protocol";

/** CLI version; the server API major it speaks is API_VERSION from @pactui/protocol. */
export const RUNNER_VERSION = "0.0.0";

export const versionString = () => `pactui ${RUNNER_VERSION} (api v${API_VERSION})`;

/**
 * Compatibility check against GET /api/v1/status (spec/07 §1: refuse and say which side must upgrade).
 * Returns null when compatible, otherwise a human-readable reason.
 */
export function checkServerCompat(status: { apiVersion: string; version?: string }): string | null {
  if (status.apiVersion === API_VERSION) return null;
  const server = Number(status.apiVersion);
  const mine = Number(API_VERSION);
  return server > mine
    ? `server speaks API v${status.apiVersion}; upgrade pactui (this is v${API_VERSION})`
    : `server speaks API v${status.apiVersion}; upgrade the PactUI server (pactui needs v${API_VERSION})`;
}

const NOT_YET = "not implemented yet (M2)";

export function buildCli(out: (line: string) => void = (l) => console.log(l)): Command {
  const program = new Command("pactui")
    .description("PactUI host program: Host Runner and editor bridge")
    .version(versionString(), "-v, --version", "print version and supported API version");

  const runner = program.command("runner").description("Host Runner (drives local / ssh execution environments)");
  runner
    .command("pair")
    .description("pair this machine with a PactUI server using a one-time code")
    .requiredOption("--server <url>", "PactUI server URL, e.g. http://localhost:7300")
    .requiredOption("--code <code>", "pairing code from the web UI (valid 10 minutes)")
    .action(() => out(`pactui runner pair: ${NOT_YET}`));
  runner
    .command("start")
    .description("connect to the paired server and wait for work")
    .action(() => out(`pactui runner start: ${NOT_YET}`));

  program
    .command("acp")
    .description("speak ACP over stdio to an editor and bridge it to a PactUI project")
    .requiredOption("--project <id>", "project id (prj_…)")
    .option("--server <url>", "PactUI server URL", "http://localhost:7300")
    .action(() => out(`pactui acp: ${NOT_YET}`));

  return program;
}
