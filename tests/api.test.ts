import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import {
  Client,
  day,
  DEMO_PASSWORD,
  GOOD,
  listItem,
  newMember,
  PIN,
  startServer,
  TINY_JPEG,
  type TestServer,
} from "./helpers.ts";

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

describe("accounts and sessions", () => {
  test("only campus emails can sign up", async () => {
    const client = new Client(server.url);
    const reply = await client.post("/api/auth/signup", {
      firstName: "Eve",
      email: "eve@gmail.com",
      password: "long enough password",
      area: "On campus",
    });
    assert.equal(reply.status, 400);
    assert.equal(reply.body.error.details.field, "email");
  });

  test("short passwords and unknown areas are rejected", async () => {
    const client = new Client(server.url);
    const short = await client.post("/api/auth/signup", {
      firstName: "Eve",
      email: "eve@algomau.ca",
      password: "short",
      area: "On campus",
    });
    assert.equal(short.status, 400);
    const area = await client.post("/api/auth/signup", {
      firstName: "Eve",
      email: "eve@algomau.ca",
      password: "long enough password",
      area: "12 Private Street",
    });
    assert.equal(area.status, 400);
  });

  test("sign up, read own profile, sign out, sign in again", async () => {
    const client = new Client(server.url);
    const email = "robin@algomau.ca";
    const signUp = await client.post("/api/auth/signup", {
      firstName: "Robin",
      email,
      password: "a perfectly fine password",
      area: "Downtown Brampton",
    });
    assert.equal(signUp.status, 201);
    assert.equal(signUp.body.canBorrow, false);
    assert.equal(signUp.body.password_hash, undefined);

    const oldCookie = client.sessionCookie;
    assert.equal((await client.get("/api/me")).status, 200);
    assert.equal((await client.post("/api/auth/signout")).status, 204);

    // The old session is dead on the server, not just forgotten by the browser.
    client.sessionCookie = oldCookie;
    assert.equal((await client.get("/api/me")).status, 401);

    const wrong = await client.post("/api/auth/signin", { email, password: "not the password" });
    assert.equal(wrong.status, 401);
    const unknown = await client.post("/api/auth/signin", {
      email: "nobody@algomau.ca",
      password: "not the password",
    });
    assert.equal(unknown.status, 401);
    assert.equal(unknown.body.error.message, wrong.body.error.message);

    const ok = await client.post("/api/auth/signin", { email, password: "a perfectly fine password" });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.firstName, "Robin");
  });

  test("an email can only be registered once", async () => {
    const client = new Client(server.url);
    const body = {
      firstName: "Dee",
      email: "dee@algomau.ca",
      password: "a perfectly fine password",
      area: "On campus",
    };
    assert.equal((await client.post("/api/auth/signup", body)).status, 201);
    const again = await new Client(server.url).post("/api/auth/signup", { ...body, email: "DEE@algomau.ca" });
    assert.equal(again.status, 409);
    assert.equal(again.body.error.code, "email_taken");
  });

  test("sample members cannot be signed in to", async () => {
    const client = new Client(server.url);
    const reply = await client.post("/api/auth/signin", { email: "maya@sample.invalid", password: "locked" });
    assert.equal(reply.status, 401);
  });

  test("passwords are stored as salted scrypt hashes", () => {
    const row = server.app.ctx.db.get<{ password_hash: string }>(
      "SELECT password_hash FROM users WHERE email = 'robin@algomau.ca'",
    );
    assert.match(row!.password_hash, /^scrypt\$\d+\$8\$1\$/);
    assert.ok(!row!.password_hash.includes("perfectly"));
  });

  test("every protected endpoint refuses a visitor who is not signed in", async () => {
    const visitor = new Client(server.url);
    const calls: [string, string][] = [
      ["GET", "/api/me"],
      ["GET", "/api/me/summary"],
      ["GET", "/api/items"],
      ["GET", "/api/items/mine"],
      ["GET", "/api/items/1"],
      ["GET", "/api/items/by-code/ABCD2345"],
      ["POST", "/api/items"],
      ["PUT", "/api/items/1"],
      ["POST", "/api/items/1/status"],
      ["GET", "/api/loans"],
      ["GET", "/api/loans/1"],
      ["POST", "/api/loans"],
      ["POST", "/api/loans/1/approve"],
      ["POST", "/api/loans/1/decline"],
      ["POST", "/api/loans/1/cancel"],
      ["POST", "/api/loans/1/pickup"],
      ["POST", "/api/loans/1/return"],
      ["POST", "/api/loans/1/confirm-return"],
      ["GET", "/api/chain"],
      ["GET", "/api/notifications"],
      ["POST", "/api/notifications/read"],
      ["POST", "/api/photos"],
      ["GET", "/api/photos/abcdefghijkl"],
    ];
    for (const [method, path] of calls) {
      const reply = await visitor.call(method, path, method === "GET" ? undefined : {});
      assert.equal(reply.status, 401, `${method} ${path}`);
    }
  });

  test("state-changing requests need the app's header and its own origin", async () => {
    const member = await newMember(server, "Csrf");
    const noHeader = await fetch(`${server.url}/api/items`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: member.sessionCookie },
      body: "{}",
    });
    assert.equal(noHeader.status, 403);
    const foreign = await member.post("/api/auth/signout", {}, { origin: "https://evil.example" });
    assert.equal(foreign.status, 403);
    assert.equal((await member.get("/api/me")).status, 200, "still signed in");
  });
});

describe("the list-before-you-borrow rule", () => {
  test("a newcomer must list an item before requesting one", async () => {
    const owner = await newMember(server, "Olive");
    const itemId = await listItem(owner, "Stapler");
    const newcomer = await newMember(server, "Nico");

    const detail = await newcomer.get(`/api/items/${itemId}`);
    assert.equal(detail.body.request.allowed, false);
    assert.equal(detail.body.request.blockedBy, "need_listing");

    const blocked = await newcomer.post("/api/loans", requestBody(itemId));
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.error.code, "need_listing");

    await listItem(newcomer, "Kettle");
    assert.equal((await newcomer.get("/api/me")).body.canBorrow, true);
    const allowed = await newcomer.post("/api/loans", requestBody(itemId));
    assert.equal(allowed.status, 201);
    assert.equal(allowed.body.status, "requested");
  });

  test("someone who is borrowing cannot withdraw their only listing", async () => {
    const owner = await newMember(server, "Odette");
    const itemId = await listItem(owner, "Ladder");
    const borrower = await newMember(server, "Bruno");
    const ownItem = await listItem(borrower, "Blender");
    assert.equal((await borrower.post("/api/loans", requestBody(itemId))).status, 201);

    for (const status of ["paused", "removed"]) {
      const reply = await borrower.post(`/api/items/${ownItem}/status`, { status });
      assert.equal(reply.status, 409, status);
      assert.equal(reply.body.error.code, "last_listing");
    }
  });

  test("a person can have at most three borrows open", async () => {
    const owner = await newMember(server, "Opal");
    const ids = [];
    for (const title of ["Item A", "Item B", "Item C", "Item D"]) ids.push(await listItem(owner, title));
    const borrower = await newMember(server, "Basil");
    await listItem(borrower, "Whisk");
    for (const id of ids.slice(0, 3)) {
      assert.equal((await borrower.post("/api/loans", requestBody(id))).status, 201);
    }
    const fourth = await borrower.post("/api/loans", requestBody(ids[3]!));
    assert.equal(fourth.status, 409);
    assert.equal(fourth.body.error.code, "too_many_open");
  });
});

describe("items", () => {
  test("only the owner can edit, pause or remove an item", async () => {
    const owner = await newMember(server, "Ona");
    const itemId = await listItem(owner, "Projector screen");
    const other = await newMember(server, "Otto");
    await listItem(other, "Mug");

    const edit = await other.put(`/api/items/${itemId}`, {
      title: "Hijacked",
      description: "",
      category: "other",
      pickupSpot: "Main lobby",
      maxDays: 1,
      photoId: null,
    });
    assert.equal(edit.status, 403);
    for (const status of ["paused", "removed"]) {
      assert.equal((await other.post(`/api/items/${itemId}/status`, { status })).status, 403);
    }
    const detail = await owner.get(`/api/items/${itemId}`);
    assert.equal(detail.body.title, "Projector screen");
    assert.equal(detail.body.status, "listed");

    const denied = server.app.ctx.db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM audit_log WHERE action = 'denied'",
    );
    assert.ok(denied!.n >= 3, "refused attempts are recorded");
  });

  test("listing input is validated and unknown fields are ignored", async () => {
    const owner = await newMember(server, "Vera");
    const bad = await owner.post("/api/items", {
      title: "x",
      category: "weapons",
      pickupSpot: "My flat, 3rd floor",
      maxDays: 365,
    });
    assert.equal(bad.status, 400);

    const ok = await owner.post("/api/items", {
      title: "  Bike pump  ",
      description: "<script>alert(1)</script>",
      category: "other",
      pickupSpot: "Main lobby",
      maxDays: 2,
      photoId: null,
      owner_id: 1,
      status: "removed",
    });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.title, "Bike pump");
    assert.equal(ok.body.status, "listed");
    assert.equal(ok.body.isMine, true);
    // Stored as plain text; the client renders it as text, never as markup.
    assert.equal(ok.body.description, "<script>alert(1)</script>");
  });

  test("search treats wildcards and quotes as plain text", async () => {
    const owner = await newMember(server, "Sana");
    await listItem(owner, "100% cotton picnic blanket");
    const hit = await owner.get(`/api/items?q=${encodeURIComponent("100%")}`);
    assert.equal(hit.body.length, 1);
    const injection = await owner.get(`/api/items?q=${encodeURIComponent("' OR 1=1 --")}`);
    assert.equal(injection.status, 200);
    assert.equal(injection.body.length, 0);
    const all = await owner.get(`/api/items?q=${encodeURIComponent("%")}`);
    assert.equal(all.body.length, 1, "a bare % matches only titles containing %");
  });

  test("search matches each word, in any order, ignoring plurals", async () => {
    const owner = await newMember(server, "Remy");
    await listItem(owner, "Compact luggage scale");
    for (const words of ["luggage scales", "scale luggage", "LUGGAGE"]) {
      const found = await owner.get(`/api/items?q=${encodeURIComponent(words)}`);
      assert.ok(
        found.body.some((item: { title: string }) => item.title === "Compact luggage scale"),
        `"${words}" should find it`,
      );
    }
    const miss = await owner.get(`/api/items?q=${encodeURIComponent("luggage drill")}`);
    assert.ok(!miss.body.some((item: { title: string }) => item.title === "Compact luggage scale"));
  });

  test("profiles never expose email addresses", async () => {
    const owner = await newMember(server, "Priv");
    const itemId = await listItem(owner, "Tripod");
    const other = await newMember(server, "Peek");
    const detail = await other.get(`/api/items/${itemId}`);
    const text = JSON.stringify(detail.body);
    assert.ok(!text.includes("@"), "no email in item detail");
    assert.equal(detail.body.code, null, "tag code is for the owner only");
    assert.deepEqual(Object.keys(detail.body.owner).sort(), ["area", "firstName", "id"]);
  });
});

describe("borrowing from request to return", () => {
  test("the full life cycle, with permissions checked at every step", async () => {
    const owner = await newMember(server, "Lena");
    const itemId = await listItem(owner, "Camping stove", 3);
    const borrower = await newMember(server, "Bo");
    await listItem(borrower, "Yoga mat");
    const stranger = await newMember(server, "Stan");
    await listItem(stranger, "Lamp");

    // Own item
    const own = await owner.post("/api/loans", requestBody(itemId));
    assert.equal(own.status, 403);
    assert.equal(own.body.error.code, "own_item");

    // Date rules
    assert.equal((await borrower.post("/api/loans", requestBody(itemId, -3, -2))).status, 400);
    assert.equal((await borrower.post("/api/loans", requestBody(itemId, 2, 1))).status, 400);
    assert.equal((await borrower.post("/api/loans", requestBody(itemId, 0, 5))).status, 400);
    assert.equal(
      (await borrower.post("/api/loans", { ...requestBody(itemId), startDate: "2026-02-31" })).status,
      400,
    );

    const created = await borrower.post("/api/loans", requestBody(itemId, 0, 1));
    assert.equal(created.status, 201);
    const loanId = created.body.id as number;
    assert.equal(created.body.role, "borrower");

    // A second tap on "Send request" does not create a second request.
    const duplicate = await borrower.post("/api/loans", requestBody(itemId, 0, 1));
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.body.error.details.loanId, loanId);

    // Owner is told, and sees it as needing action.
    const ownerSummary = await owner.get("/api/me/summary");
    assert.equal(ownerSummary.body.lendingActionCount, 1);
    assert.equal(ownerSummary.body.unreadCount, 1);

    // Before deciding, the owner sees what the borrower shares and what they already have out.
    const asked = (await owner.get(`/api/loans/${loanId}`)).body.borrower;
    assert.deepEqual(asked.listedTitles, ["Yoga mat"]);
    assert.equal(asked.openBorrowCount, 1);

    // People outside the loan cannot see or act on it.
    assert.equal((await stranger.get(`/api/loans/${loanId}`)).status, 404);
    for (const action of ["approve", "decline", "cancel", "pickup", "return", "confirm-return"]) {
      const reply = await stranger.post(`/api/loans/${loanId}/${action}`, GOOD);
      assert.equal(reply.status, 404, `stranger ${action}`);
    }

    // The borrower cannot approve their own request or skip ahead.
    assert.equal((await borrower.post(`/api/loans/${loanId}/approve`)).status, 403);
    assert.equal((await borrower.post(`/api/loans/${loanId}/confirm-return`, GOOD)).status, 403);
    assert.equal((await borrower.post(`/api/loans/${loanId}/pickup`, GOOD)).status, 409);

    const approved = await owner.post(`/api/loans/${loanId}/approve`);
    assert.equal(approved.status, 200);
    assert.equal(approved.body.status, "approved");
    assert.equal(approved.body.role, "lender");

    // A repeated or stale tap is refused cleanly and changes nothing.
    const again = await owner.post(`/api/loans/${loanId}/approve`);
    assert.equal(again.status, 409);
    assert.equal(again.body.error.code, "already_changed");
    assert.equal((await owner.post(`/api/loans/${loanId}/decline`)).status, 409);

    // Only the borrower confirms pick-up.
    assert.equal((await owner.post(`/api/loans/${loanId}/pickup`, GOOD)).status, 403);
    assert.equal((await borrower.post(`/api/loans/${loanId}/pickup`, { condition: "perfect" })).status, 400);
    const picked = await borrower.post(`/api/loans/${loanId}/pickup`, {
      condition: "worn",
      note: "Small dent on the lid.",
      photoId: null,
    });
    assert.equal(picked.body.status, "on_loan");
    assert.equal(picked.body.checks[0].note, "Small dent on the lid.");

    // Others now see the item as on loan, and it can no longer be cancelled.
    const browse = await stranger.get(`/api/items/${itemId}`);
    assert.equal(browse.body.availability.state, "on_loan");
    assert.equal((await borrower.post(`/api/loans/${loanId}/cancel`)).status, 409);
    assert.equal((await owner.post(`/api/items/${itemId}/status`, { status: "removed" })).status, 409);

    // Return: borrower hands back, owner confirms.
    assert.equal((await owner.post(`/api/loans/${loanId}/return`, GOOD)).status, 403);
    assert.equal((await borrower.post(`/api/loans/${loanId}/return`, GOOD)).body.status, "return_pending");
    assert.equal((await borrower.post(`/api/loans/${loanId}/return`, GOOD)).status, 409);
    const done = await owner.post(`/api/loans/${loanId}/confirm-return`, GOOD);
    assert.equal(done.body.status, "completed");
    assert.equal(done.body.checks.length, 3);
    assert.equal((await owner.post(`/api/loans/${loanId}/confirm-return`, GOOD)).status, 409);

    // Item is free again and the history shows on both sides.
    assert.equal((await stranger.get(`/api/items/${itemId}`)).body.availability.state, "available");
    assert.equal((await owner.get(`/api/loans?role=lender`)).body[0].borrower.returnedCount, 1);
    const chain = await owner.get("/api/chain");
    assert.equal(chain.body.peopleHelped, 1);
    assert.equal(chain.body.given[0].borrowerFirstName, "Bo");
    assert.equal((await borrower.get("/api/chain")).body.received[0].ownerFirstName, "Lena");

    // Every step left an audit record.
    const actions = server.app.ctx.db
      .all<{ action: string }>("SELECT action FROM audit_log WHERE entity = 'loan' AND entity_id = ?", loanId)
      .map((r) => r.action);
    assert.deepEqual(actions, [
      "loan.requested",
      "loan.approved",
      "loan.picked_up",
      "loan.return_started",
      "loan.completed",
    ]);
  });

  test("decline and cancel follow their own rules", async () => {
    const owner = await newMember(server, "Dana");
    const itemId = await listItem(owner, "Cooler box");
    const borrower = await newMember(server, "Cal");
    await listItem(borrower, "Frisbee");

    const first = (await borrower.post("/api/loans", requestBody(itemId))).body.id;
    // An owner answers a new request by declining, not cancelling.
    assert.equal((await owner.post(`/api/loans/${first}/cancel`)).status, 409);
    const declined = await owner.post(`/api/loans/${first}/decline`, { reason: "I need it that day." });
    assert.equal(declined.body.status, "declined");
    assert.equal(declined.body.declineReason, "I need it that day.");

    // After a decline the borrower may ask again; then withdraw.
    const second = (await borrower.post("/api/loans", requestBody(itemId, 1, 1))).body.id;
    const cancelled = await borrower.post(`/api/loans/${second}/cancel`);
    assert.equal(cancelled.body.status, "cancelled");
    assert.equal(cancelled.body.cancelledBy, "borrower");
    assert.equal((await owner.post(`/api/loans/${second}/approve`)).status, 409);

    // An owner can back out of something they approved.
    const third = (await borrower.post("/api/loans", requestBody(itemId, 2, 2))).body.id;
    await owner.post(`/api/loans/${third}/approve`);
    const backedOut = await owner.post(`/api/loans/${third}/cancel`);
    assert.equal(backedOut.body.cancelledBy, "lender");
  });

  test("pausing or removing an item closes its waiting requests", async () => {
    const owner = await newMember(server, "Rhea");
    const itemId = await listItem(owner, "Easel");
    const borrower = await newMember(server, "Remy");
    await listItem(borrower, "Clipboard");
    const loanId = (await borrower.post("/api/loans", requestBody(itemId))).body.id;

    assert.equal((await owner.post(`/api/items/${itemId}/status`, { status: "removed" })).status, 200);
    assert.equal((await borrower.get(`/api/loans/${loanId}`)).body.status, "declined");
    assert.equal((await borrower.get(`/api/items/${itemId}`)).status, 404);
    assert.equal((await borrower.post("/api/loans", requestBody(itemId))).status, 404);
  });
});

describe("double booking and simultaneous actions", () => {
  test("approving one request settles the others for the same days", async () => {
    const owner = await newMember(server, "Hana");
    const itemId = await listItem(owner, "Sewing kit", 3);
    const a = await newMember(server, "Ari");
    const b = await newMember(server, "Bea");
    const c = await newMember(server, "Cy");
    for (const m of [a, b, c]) await listItem(m, "Pen");

    const loanA = (await a.post("/api/loans", requestBody(itemId, 0, 1))).body.id;
    const loanB = (await b.post("/api/loans", requestBody(itemId, 1, 2))).body.id;
    const loanC = (await c.post("/api/loans", requestBody(itemId, 5, 6))).body.id;

    assert.equal((await owner.post(`/api/loans/${loanA}/approve`)).status, 200);
    const bNow = await b.get(`/api/loans/${loanB}`);
    assert.equal(bNow.body.status, "declined", "overlapping request is closed");
    assert.match(bNow.body.declineReason, /someone else/);
    assert.equal((await c.get(`/api/loans/${loanC}`)).body.status, "requested", "other dates untouched");

    // Booked days are refused for new requests, with the reason.
    const d = await newMember(server, "Dov");
    await listItem(d, "Cup");
    const clash = await d.post("/api/loans", requestBody(itemId, 1, 1));
    assert.equal(clash.status, 409);
    assert.equal(clash.body.error.code, "dates_taken");
    const detail = await d.get(`/api/items/${itemId}`);
    assert.deepEqual(detail.body.bookedRanges, [{ startDate: day(0), endDate: day(1) }]);
  });

  test("two approvals racing for the same days: exactly one wins", async () => {
    const owner = await newMember(server, "Iris");
    const itemId = await listItem(owner, "Tent pegs", 2);
    const a = await newMember(server, "Abe");
    const b = await newMember(server, "Bix");
    for (const m of [a, b]) await listItem(m, "Cap");
    const loanA = (await a.post("/api/loans", requestBody(itemId))).body.id;
    const loanB = (await b.post("/api/loans", requestBody(itemId))).body.id;

    const [ra, rb] = await Promise.all([
      owner.post(`/api/loans/${loanA}/approve`),
      owner.post(`/api/loans/${loanB}/approve`),
    ]);
    assert.deepEqual([ra.status, rb.status].sort(), [200, 409]);
    const approved = server.app.ctx.db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM loans WHERE item_id = ? AND status = 'approved'",
      itemId,
    );
    assert.equal(approved!.n, 1);
  });

  test("ten simultaneous taps on Send request create one request", async () => {
    const owner = await newMember(server, "Jo");
    const itemId = await listItem(owner, "Glue gun");
    const borrower = await newMember(server, "Kit");
    await listItem(borrower, "Ruler");
    const replies = await Promise.all(
      Array.from({ length: 10 }, () => borrower.post("/api/loans", requestBody(itemId))),
    );
    assert.equal(replies.filter((r) => r.status === 201).length, 1);
    assert.equal(replies.filter((r) => r.status === 409).length, 9);
  });

  test("the database itself refuses impossible states", () => {
    const db = server.app.ctx.db;
    const loan = db.get<{ id: number; item_id: number }>(
      "SELECT id, item_id FROM loans WHERE status = 'completed' LIMIT 1",
    )!;
    assert.throws(() => db.run("UPDATE loans SET status = 'on_loan' WHERE id = ?", loan.id), /invalid_transition/);
    assert.throws(
      () =>
        db.run(
          `INSERT INTO loans (item_id, borrower_id, start_date, end_date, status, requested_at, updated_at)
           SELECT item_id, borrower_id, start_date, end_date, 'stolen', 'x', 'x' FROM loans WHERE id = ?`,
          loan.id,
        ),
      /CHECK|constraint/i,
    );

    const ownerId = db.get<{ owner_id: number }>("SELECT owner_id FROM items WHERE id = ?", loan.item_id)!.owner_id;
    assert.throws(
      () =>
        db.run(
          `INSERT INTO loans (item_id, borrower_id, start_date, end_date, requested_at, updated_at)
           VALUES (?, ?, '2026-01-01', '2026-01-02', 'x', 'x')`,
          loan.item_id,
          ownerId,
        ),
      /own_item/,
    );
    assert.throws(
      () =>
        db.run(
          `INSERT INTO loans (item_id, borrower_id, start_date, end_date, requested_at, updated_at)
           VALUES (?, 999999, '2026-01-01', '2026-01-02', 'x', 'x')`,
          loan.item_id,
        ),
      /FOREIGN KEY/i,
    );
  });
});

describe("item tags (QR codes)", () => {
  test("a code finds its item and nothing more", async () => {
    const owner = await newMember(server, "Quin");
    const itemId = await listItem(owner, "Label maker");
    const code = (await owner.get(`/api/items/${itemId}`)).body.code as string;
    assert.match(code, /^[2-9A-Z]{8}$/);

    const other = await newMember(server, "Zed");
    const found = await other.get(`/api/items/by-code/${code.toLowerCase()}`);
    assert.deepEqual(found.body, { id: itemId });
    const dashed = await other.get(`/api/items/by-code/${code.slice(0, 4)}-${code.slice(4)}`);
    assert.equal(dashed.body.id, itemId);

    // Knowing the code grants no rights: the rule and permissions still apply.
    assert.equal((await other.post("/api/loans", requestBody(itemId))).status, 403);
    assert.equal((await other.post(`/api/items/${itemId}/status`, { status: "removed" })).status, 403);
  });

  test("invalid and unknown codes are rejected", async () => {
    const member = await newMember(server, "Yan");
    for (const code of ["ZZZZ9999", "short", "'; DROP TABLE items;--", "00000000"]) {
      const reply = await member.get(`/api/items/by-code/${encodeURIComponent(code)}`);
      assert.equal(reply.status, 409, code);
      assert.equal(reply.body.error.code, "unknown_code");
    }
    assert.ok(server.app.ctx.db.get("SELECT 1 FROM items LIMIT 1"));
  });
});

describe("photos", () => {
  test("only real JPEG data is accepted, and only signed-in people may upload", async () => {
    const member = await newMember(server, "Pia");
    const upload = (data: Buffer, type = "image/jpeg") =>
      member.call("POST", "/api/photos", data, { "content-type": type });

    assert.equal((await upload(Buffer.from("<html><script>alert(1)</script></html>"))).status, 400);
    assert.equal((await upload(Buffer.from("MZ\x90\x00 not an image"))).status, 400);
    assert.equal((await upload(TINY_JPEG, "text/html")).status, 400);
    assert.equal((await upload(Buffer.concat([TINY_JPEG, Buffer.alloc(3 * 1024 * 1024)]))).status, 413);

    const ok = await upload(TINY_JPEG);
    assert.equal(ok.status, 201);
    assert.match(ok.body.id, /^[A-Za-z0-9_-]{10,40}$/);
  });

  test("a photo is visible only where it belongs", async () => {
    const owner = await newMember(server, "Gus");
    const photoId = (await owner.call("POST", "/api/photos", TINY_JPEG, { "content-type": "image/jpeg" })).body.id;
    const other = await newMember(server, "Hal");

    assert.equal((await owner.get(`/api/photos/${photoId}`)).status, 200);
    assert.equal((await other.get(`/api/photos/${photoId}`)).status, 404, "not attached to anything yet");
    assert.equal((await other.get("/api/photos/..%2F..%2Fborrow-it-forward.db")).status, 404);

    // Someone else's photo cannot be attached to my item.
    const steal = await other.post("/api/items", {
      title: "Borrowed photo",
      description: "",
      category: "other",
      pickupSpot: "Main lobby",
      maxDays: 1,
      photoId,
    });
    assert.equal(steal.status, 409);

    await owner.post("/api/items", {
      title: "Desk fan",
      description: "",
      category: "other",
      pickupSpot: "Main lobby",
      maxDays: 1,
      photoId,
    });
    assert.equal((await other.get(`/api/photos/${photoId}`)).status, 200, "item photos are public to members");
  });

  test("sample items get their real photo, and items without one keep the icon", async () => {
    const viewer = await newMember(server, "Pic");
    const items: { title: string; photoId: string | null }[] = (await viewer.get("/api/items")).body;
    const drill = items.find((item) => item.title === "Cordless drill");
    assert.ok(drill?.photoId, "the drill has a seeded photo");
    const photo = await viewer.get(`/api/photos/${drill.photoId}`);
    assert.equal(photo.status, 200);
    assert.equal(items.find((item) => item.title === "Compact luggage scale")?.photoId, null);
  });
});

describe("the pay-it-forward chain", () => {
  test("the seeded chain matches the proposal's example", async () => {
    const priya = new Client(server.url);
    const signIn = await priya.post("/api/auth/signin", { email: "priya@algomau.ca", password: DEMO_PASSWORD });
    assert.equal(signIn.status, 200);
    const chain = (await priya.get("/api/chain")).body;
    assert.equal(chain.enabled, true);
    assert.equal(chain.given[0].itemTitle, "Digital luggage scale");
    assert.equal(chain.given[0].borrowerFirstName, "Maya");
    assert.equal(chain.given[0].onward[0].itemTitle, "Two-person tent");
    assert.equal(chain.given[0].onward[0].borrowerFirstName, "James");
    assert.equal(chain.given[0].onward[0].onward[0].borrowerFirstName, "Sofia");
    assert.equal(chain.received[0].ownerFirstName, "Daniel");
  });

  test("participants in the no-chain condition get no chain data", async () => {
    const facilitator = new Client(server.url);
    const pin = { "x-facilitator-pin": PIN };
    await facilitator.post("/api/facilitator/settings", { newAccountChain: "off" }, pin);
    const member = await newMember(server, "Noah");
    assert.equal((await member.get("/api/me")).body.showChain, false);
    assert.deepEqual((await member.get("/api/chain")).body, {
      enabled: false,
      given: [],
      received: [],
      peopleHelped: 0,
      onwardCount: 0,
    });

    await facilitator.post("/api/facilitator/settings", { newAccountChain: "alternate" }, pin);
    const one = await newMember(server, "Alt");
    const two = await newMember(server, "Alt");
    const flags = [(await one.get("/api/me")).body.showChain, (await two.get("/api/me")).body.showChain];
    assert.deepEqual(flags.sort(), [false, true]);
    await facilitator.post("/api/facilitator/settings", { newAccountChain: "on" }, pin);
  });
});

describe("facilitator tools", () => {
  test("the PIN is required", async () => {
    const client = new Client(server.url);
    assert.equal((await client.get("/api/facilitator/state")).status, 401);
    const wrong = await client.call("GET", "/api/facilitator/state", undefined, { "x-facilitator-pin": "000000" });
    assert.equal(wrong.status, 401);
    assert.equal((await client.post("/api/facilitator/reset", {}, { "x-facilitator-pin": "" })).status, 401);
  });

  // Runs last: it wipes everything the other tests created.
  test("reset returns the app to the sample data and signs everyone out", async () => {
    const member = await newMember(server, "Temp");
    await listItem(member, "Soon gone");
    const client = new Client(server.url);
    const reply = await client.post("/api/facilitator/reset", {}, { "x-facilitator-pin": PIN });
    assert.equal(reply.status, 200);
    assert.equal(reply.body.counts.accounts, 2, "only the two demo accounts remain");
    assert.equal(reply.body.counts.sampleMembers, 7);
    assert.equal(reply.body.counts.items, 16);
    assert.equal((await member.get("/api/me")).status, 401);
  });
});
