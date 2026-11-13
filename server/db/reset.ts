// `npm run db:reset` — returns the database to the sample data.
// Stop the server first; it holds the database open.
import { createApp } from "../app.ts";
import { loadConfig } from "../config.ts";
import { seed, wipe } from "./seed.ts";

const app = await createApp(loadConfig());
wipe(app.ctx);
await seed(app.ctx);
app.close();
console.log("Sample data restored.");
