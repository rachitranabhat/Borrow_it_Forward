import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { simulatorTick } from "../server/services/simulator.ts";
import { Client, day, GOOD, listItem, newMember, PIN, startServer, type TestServer } from "./helpers.ts";

// Own server and database: these tests depend on which sample members are free.
let server: TestServer;
before(async () => {
  server = await startServer();
});
after(async () => {
  await server.stop();
});

const requestBody = (itemId: number, from = 0, to = 0) => ({
  itemId,
  startDate: day(from),
  endDate: day(to),
  message: "",
});

describe("the sample community", () => {
  const tick = () => simulatorTick(server.app.ctx);

  test("a participant can borrow and return alone", async () => {
    const me = await newMember(server, "Solo");
    await listItem(me, "Phone tripod");
    const drill = (await me.get("/api/items?q=Cordless")).body[0];
    const loanId = (await me.post("/api/loans", requestBody(drill.id))).body.id;

    tick();
    assert.equal((await me.get(`/api/loans/${loanId}`)).body.status, "approved");
    assert.equal((await me.get("/api/me/summary")).body.borrowingActionCount, 1);
    await me.post(`/api/loans/${loanId}/pickup`, GOOD);
    await me.post(`/api/loans/${loanId}/return`, GOOD);
    tick();
    assert.equal((await me.get(`/api/loans/${loanId}`)).body.status, "completed");
  });

  test("a participant's first listing is requested, borrowed, returned and passed on", async () => {
    const me = await newMember(server, "Lend");
    await listItem(me, "Picnic basket");
    tick();
    const incoming = (await me.get("/api/loans?role=lender")).body;
    assert.equal(incoming.length, 1);
    assert.equal(incoming[0].status, "requested");
    assert.ok(incoming[0].borrower.lentCount >= 0);

    await me.post(`/api/loans/${incoming[0].id}/approve`);
    tick(); // picks up
    tick(); // hands back
    assert.equal((await me.get(`/api/loans/${incoming[0].id}`)).body.status, "return_pending");
    await me.post(`/api/loans/${incoming[0].id}/confirm-return`, GOOD);
    tick(); // the favour moves on

    const chain = (await me.get("/api/chain")).body;
    assert.equal(chain.given.length, 1);
    assert.equal(chain.given[0].onward.length, 1, "an onward link appears");
    assert.equal(chain.onwardCount, 1);
  });

  test("it can be switched off and reset turns it back on", async () => {
    const pin = { "x-facilitator-pin": PIN };
    const facilitator = new Client(server.url);
    await facilitator.post("/api/facilitator/settings", { simulator: false }, pin);
    const me = await newMember(server, "Quiet");
    await listItem(me, "Hammock");
    assert.equal(tick(), 0);
    assert.equal((await me.get("/api/loans?role=lender")).body.length, 0);

    const reset = await facilitator.post("/api/facilitator/reset", {}, pin);
    assert.equal(reset.body.simulator, true);
  });

  test("a sample-owned luggage scale auto-approves for Task 1", async () => {
    const me = await newMember(server, "Traveler");
    await listItem(me, "Board game");
    const scales = (await me.get("/api/items?q=Compact+luggage+scale")).body;
    assert.equal(scales.length, 1);
    const loanId = (await me.post("/api/loans", requestBody(scales[0].id))).body.id;
    tick();
    assert.equal((await me.get(`/api/loans/${loanId}`)).body.status, "approved");
  });

  test("declining an incoming request brings a fresh request from another sample member", async () => {
    const me = await newMember(server, "Decliner");
    await listItem(me, "Folding chair");
    tick();
    const first = (await me.get("/api/loans?role=lender")).body;
    assert.equal(first.length, 1);
    await me.post(`/api/loans/${first[0].id}/decline`, { reason: "Busy today" });

    tick();
    const second = (await me.get("/api/loans?role=lender")).body;
    assert.equal(second.length, 2);
    const newest = second.find((l: { status: string }) => l.status === "requested");
    assert.ok(newest);
    assert.notEqual(newest.borrower.id, first[0].borrower.id);
  });
});
