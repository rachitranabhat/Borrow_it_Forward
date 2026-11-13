import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { createApp, type App } from "../server/app.ts";
import { loadConfig } from "../server/config.ts";

export const PIN = "246810";
export const DEMO_PASSWORD = "test-demo-password";

export interface TestServer {
  app: App;
  url: string;
  stop: () => Promise<void>;
}

/** Starts the real application on a free port with its own throwaway database. */
export async function startServer(): Promise<TestServer> {
  const dataDir = mkdtempSync(path.join(tmpdir(), "bif-test-"));
  const app = await createApp(
    loadConfig({
      dataDir,
      facilitatorPin: PIN,
      seedDemoPassword: DEMO_PASSWORD,
      seedDemoAccounts: true,
      // Tests drive the sample community by hand, with no waiting.
      simulatorEnabled: true,
      simulatorReplySeconds: 0,
      // A lighter hash keeps the suite quick; the algorithm and code path are the same.
      scryptN: 2 ** 14,
      rateLimit: false,
      clientDir: path.join(dataDir, "no-client"),
    }),
  );
  const server = app.express.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    app,
    url: `http://127.0.0.1:${port}`,
    stop: async () => {
      await new Promise((resolve) => server.close(resolve));
      app.close();
      rmSync(dataDir, { recursive: true, force: true });
    },
  };
}

export interface Reply<T = any> {
  status: number;
  body: T;
}

/** A browser-like client: keeps its own session cookie between calls. */
export class Client {
  private cookie = "";
  constructor(private readonly base: string) {}

  async call<T = any>(
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ): Promise<Reply<T>> {
    const isBinary = Buffer.isBuffer(body);
    const response = await fetch(this.base + path, {
      method,
      headers: {
        ...(method === "GET" ? {} : { "x-requested-with": "borrow-it-forward" }),
        ...(body !== undefined && !isBinary ? { "content-type": "application/json" } : {}),
        ...(this.cookie ? { cookie: this.cookie } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : isBinary ? new Uint8Array(body) : JSON.stringify(body),
    });
    const setCookie = response.headers.get("set-cookie");
    if (setCookie) this.cookie = setCookie.split(";")[0] ?? "";
    const text = await response.text();
    let parsed: unknown = text;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      // not JSON (for example an image)
    }
    return { status: response.status, body: parsed as T };
  }

  get = <T = any>(path: string) => this.call<T>("GET", path);
  post = <T = any>(path: string, body?: unknown, headers?: Record<string, string>) =>
    this.call<T>("POST", path, body ?? {}, headers);
  put = <T = any>(path: string, body?: unknown) => this.call<T>("PUT", path, body ?? {});

  get sessionCookie(): string {
    return this.cookie;
  }
  set sessionCookie(value: string) {
    this.cookie = value;
  }
}

let counter = 0;

/** Registers a new member and returns a signed-in client for them. */
export async function newMember(server: TestServer, firstName: string): Promise<Client> {
  counter += 1;
  const client = new Client(server.url);
  const reply = await client.post("/api/auth/signup", {
    firstName,
    email: `${firstName.toLowerCase()}${counter}@algomau.ca`,
    password: "correct horse battery",
    area: "On campus",
  });
  if (reply.status !== 201) throw new Error(`sign-up failed: ${JSON.stringify(reply.body)}`);
  return client;
}

export async function listItem(client: Client, title = "Umbrella", maxDays = 3): Promise<number> {
  const reply = await client.post("/api/items", {
    title,
    description: "A test item.",
    category: "other",
    pickupSpot: "Main lobby",
    maxDays,
    photoId: null,
  });
  if (reply.status !== 201) throw new Error(`listing failed: ${JSON.stringify(reply.body)}`);
  return reply.body.id as number;
}

export function day(offset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const GOOD = { condition: "good", note: "", photoId: null };

/** Smallest thing that starts like a JPEG file. */
export const TINY_JPEG = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00]),
  Buffer.alloc(64, 1),
  Buffer.from([0xff, 0xd9]),
]);
