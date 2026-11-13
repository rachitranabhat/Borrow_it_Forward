import { existsSync } from "node:fs";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { createApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { startSimulator } from "./services/simulator.ts";

const config = loadConfig();
const app = await createApp(config);
const stopSimulator = startSimulator(app.ctx);

const server = app.express.listen(config.port, () => {
  const hasClient = existsSync(path.join(config.clientDir, "index.html"));
  const lan = Object.values(networkInterfaces())
    .flat()
    .filter((n) => n && n.family === "IPv4" && !n.internal)
    .map((n) => `http://${n!.address}:${config.port}`);

  console.log("\n  Borrow It Forward — prototype with sample data\n");
  if (hasClient) {
    console.log(`  On this computer:   http://localhost:${config.port}`);
    for (const url of lan) console.log(`  On the same Wi-Fi:  ${url}`);
  } else {
    console.log(`  API only on http://localhost:${config.port} (run "npm run dev" or "npm run build" for the app).`);
  }
  console.log(`\n  Facilitator page:   /facilitator   PIN ${config.facilitatorPin}` +
    (config.facilitatorPinGenerated ? "  (new each start; set FACILITATOR_PIN to fix it)" : ""));
  if (config.seedDemoAccounts) {
    const domain = config.allowedEmailDomains[0];
    console.log(`  Demo accounts:      priya@${domain} / sam@${domain}   password ${config.seedDemoPassword}`);
  }
  console.log("");
});

function shutdown(): void {
  stopSimulator();
  server.close(() => {
    app.close();
    process.exit(0);
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
