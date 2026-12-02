import type { CategoryId } from "../../shared/constants.ts";
import { hashPassword, UNUSABLE_PASSWORD } from "../lib/password.ts";
import { localDate, randomItemCode } from "../lib/util.ts";
import type { Ctx } from "../services/context.ts";
import { existsSync, readFileSync } from "node:fs";
import { deleteAllPhotos, savePhoto } from "../services/photos.ts";

// Real photos of the sample items (Unsplash License; see seed-photos/CREDITS.md),
// named after the item title, e.g. "Cordless drill" -> cordless-drill.jpg.
const SEED_PHOTOS = new URL("./seed-photos/", import.meta.url);
const seedPhoto = (title: string): Buffer | null => {
  const file = new URL(`${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.jpg`, SEED_PHOTOS);
  return existsSync(file) ? readFileSync(file) : null;
};

/**
 * Sample data. Everyone and everything here is fictional (P1: "sample data
 * only", and a new platform would otherwise open empty). Sample members cannot
 * sign in; the simulator acts for them.
 */

interface SeedItem {
  title: string;
  category: CategoryId;
  description: string;
  spot: string;
  maxDays: number;
}

interface SeedPerson {
  firstName: string;
  area: string;
  items: SeedItem[];
}

const SAMPLE_MEMBERS: SeedPerson[] = [
  {
    firstName: "Daniel",
    area: "North Brampton",
    items: [
      {
        title: "Cordless drill",
        category: "tools",
        description:
          "18V drill with a charged battery and a small set of bits. Good for shelves, curtain rods and flat-pack furniture.",
        spot: "Library entrance",
        maxDays: 2,
      },
      {
        title: "Tape measure and level",
        category: "tools",
        description: "5 m tape measure and a 60 cm spirit level. Handy for hanging frames straight.",
        spot: "Library entrance",
        maxDays: 3,
      },
    ],
  },
  {
    firstName: "Maya",
    area: "On campus",
    items: [
      {
        title: "Two-person tent",
        category: "outdoors",
        description: "Lightweight dome tent with pegs and a carry bag. Sets up in about ten minutes.",
        spot: "Residence lobby",
        maxDays: 5,
      },
      {
        title: "Sleeping bag",
        category: "outdoors",
        description: "Three-season sleeping bag, washed after every loan. Rolls into its own sack.",
        spot: "Residence lobby",
        maxDays: 5,
      },
    ],
  },
  {
    firstName: "James",
    area: "Downtown Brampton",
    items: [
      {
        title: "Folding hand truck",
        category: "moving",
        description: "Folds flat and carries up to 70 kg. Makes moving boxes between floors much easier.",
        spot: "Main lobby",
        maxDays: 2,
      },
      {
        title: "Settlers board game",
        category: "games",
        description: "Classic trading and building game for 3–4 players. All pieces counted and bagged.",
        spot: "Student lounge",
        maxDays: 3,
      },
    ],
  },
  {
    firstName: "Aisha",
    area: "On campus",
    items: [
      {
        title: "Carry-on suitcase",
        category: "travel",
        description: "Hard-shell cabin bag with four wheels. Fits most airline carry-on limits.",
        spot: "Residence lobby",
        maxDays: 7,
      },
      {
        title: "Travel adapter set",
        category: "travel",
        description: "Plug adapters for the UK, Europe, Australia and Asia in a small pouch.",
        spot: "Student lounge",
        maxDays: 7,
      },
    ],
  },
  {
    firstName: "Chen",
    area: "East Brampton",
    items: [
      {
        title: "Waffle maker",
        category: "kitchen",
        description: "Makes two waffles at a time. Non-stick plates, wiped clean after each use.",
        spot: "Cafeteria seating area",
        maxDays: 2,
      },
      {
        title: "Scientific calculator",
        category: "study",
        description: "Exam-approved scientific calculator with fresh batteries.",
        spot: "Library entrance",
        maxDays: 3,
      },
    ],
  },
  {
    firstName: "Sofia",
    area: "South Brampton",
    items: [
      {
        title: "Word-guessing party game",
        category: "games",
        description: "Team word game for 4–8 players. Quick to learn, good for a study break.",
        spot: "Student lounge",
        maxDays: 3,
      },
      {
        title: "Folding table",
        category: "moving",
        description: "1.2 m folding table with a carry handle. Useful for club booths and bake sales.",
        spot: "Main lobby",
        maxDays: 2,
      },
    ],
  },
  {
    firstName: "Liam",
    area: "West Brampton",
    items: [
      {
        title: "Steam iron",
        category: "other",
        description: "Steam iron for interview-day shirts. Comes with a small heat-proof mat.",
        spot: "Residence lobby",
        maxDays: 1,
      },
      {
        title: "Screwdriver set",
        category: "tools",
        description: "Twelve-piece screwdriver set with flat, Phillips and precision heads.",
        spot: "Library entrance",
        maxDays: 3,
      },
      {
        title: "Compact luggage scale",
        category: "travel",
        description: "Digital handheld scale up to 50 kg with a strap for suitcase handles.",
        spot: "Student lounge",
        maxDays: 2,
      },
    ],
  },
];

const daysAgo = (days: number, hour = 12): string => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

export function isSeeded(ctx: Ctx): boolean {
  return (ctx.db.get<{ n: number }>("SELECT COUNT(*) AS n FROM users")?.n ?? 0) > 0;
}

/** Empties every table and the uploads folder. */
export function wipe(ctx: Ctx): void {
  ctx.db.tx(() => {
    for (const table of [
      "notifications",
      "condition_checks",
      "loans",
      "items",
      "photos",
      "sessions",
      "audit_log",
      "users",
    ]) {
      ctx.db.exec(`DELETE FROM ${table}`);
    }
    ctx.db.run("DELETE FROM settings WHERE key IN ('last_chain_condition', 'simulator')");
  });
  deleteAllPhotos(ctx);
}

export async function seed(ctx: Ctx): Promise<void> {
  const demoHash = ctx.config.seedDemoAccounts
    ? await hashPassword(ctx.config.seedDemoPassword, ctx.config.scryptN)
    : null;

  ctx.db.tx(() => {
    const userIds = new Map<string, number>();
    const itemIds = new Map<string, number>();

    const addUser = (
      firstName: string,
      area: string,
      email: string,
      hash: string,
      sample: boolean,
      joinedDaysAgo: number,
    ) => {
      const { lastId } = ctx.db.run(
        `INSERT INTO users (email, password_hash, first_name, area, show_chain, is_sample, created_at)
         VALUES (?, ?, ?, ?, 1, ?, ?)`,
        email,
        hash,
        firstName,
        area,
        sample ? 1 : 0,
        daysAgo(joinedDaysAgo),
      );
      userIds.set(firstName, lastId);
    };

    const addItem = (owner: string, item: SeedItem, listedDaysAgo: number) => {
      const stamp = daysAgo(listedDaysAgo);
      const { lastId } = ctx.db.run(
        `INSERT INTO items (public_code, owner_id, title, description, category, pickup_spot,
                            max_days, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'listed', ?, ?)`,
        randomItemCode(),
        userIds.get(owner)!,
        item.title,
        item.description,
        item.category,
        item.spot,
        item.maxDays,
        stamp,
        stamp,
      );
      itemIds.set(item.title, lastId);
      const photo = seedPhoto(item.title);
      if (photo) {
        ctx.db.run("UPDATE items SET photo_id = ? WHERE id = ?", savePhoto(ctx, userIds.get(owner)!, photo), lastId);
      }
    };

    SAMPLE_MEMBERS.forEach((person, index) => {
      // The ".invalid" domain can never receive mail or pass the sign-up check.
      addUser(
        person.firstName,
        person.area,
        `${person.firstName.toLowerCase()}@sample.invalid`,
        UNUSABLE_PASSWORD,
        true,
        60 - index,
      );
      person.items.forEach((item, n) => addItem(person.firstName, item, 40 - index * 3 - n));
    });

    if (demoHash) {
      // Two development-only accounts for cross-user demos (docs/DEMO_GUIDE.md).
      const domain = ctx.config.allowedEmailDomains[0] ?? "algomau.ca";
      addUser("Priya", "On campus", `priya@${domain}`, demoHash, false, 30);
      addUser("Sam", "Downtown Brampton", `sam@${domain}`, demoHash, false, 3);
      addItem(
        "Priya",
        {
          title: "Digital luggage scale",
          category: "travel",
          description: "Hook it on your bag handle and lift. Shows weight in kg or lb.",
          spot: "Student lounge",
          maxDays: 2,
        },
        28,
      );
    }

    /** A finished loan: picked up `start` days ago and returned `length` days later. */
    const addPastLoan = (itemTitle: string, borrower: string, start: number, length: number) => {
      const itemId = itemIds.get(itemTitle);
      const borrowerId = userIds.get(borrower);
      if (itemId === undefined || borrowerId === undefined) return;
      const end = start - length;
      const { lastId } = ctx.db.run(
        `INSERT INTO loans (item_id, borrower_id, start_date, end_date, message, status,
                            requested_at, decided_at, picked_up_at, returned_at, completed_at, updated_at)
         VALUES (?, ?, ?, ?, '', 'completed', ?, ?, ?, ?, ?, ?)`,
        itemId,
        borrowerId,
        localDate(-start),
        localDate(-end),
        daysAgo(start + 1, 9),
        daysAgo(start + 1, 15),
        daysAgo(start, 10),
        daysAgo(end, 16),
        daysAgo(end, 18),
        daysAgo(end, 18),
      );
      const ownerId = ctx.db.get<{ owner_id: number }>(
        "SELECT owner_id FROM items WHERE id = ?",
        itemId,
      )!.owner_id;
      const check = (stage: string, by: number, at: string) =>
        ctx.db.run(
          `INSERT INTO condition_checks (loan_id, stage, by_user_id, condition, created_at)
           VALUES (?, ?, ?, 'good', ?)`,
          lastId,
          stage,
          by,
          at,
        );
      check("pickup", borrowerId, daysAgo(start, 10));
      check("return", borrowerId, daysAgo(end, 16));
      check("received", ownerId, daysAgo(end, 18));
    };

    // The chain from the P1 proposal: Priya borrowed Daniel's drill; later
    // Priya's scale helped Maya, Maya's tent helped James, and so on.
    addPastLoan("Cordless drill", "Priya", 22, 1);
    addPastLoan("Digital luggage scale", "Maya", 15, 1);
    addPastLoan("Two-person tent", "James", 11, 3);
    addPastLoan("Folding hand truck", "Sofia", 6, 1);
    addPastLoan("Carry-on suitcase", "Chen", 18, 5);
    addPastLoan("Steam iron", "Daniel", 9, 0);
    addPastLoan("Settlers board game", "Aisha", 4, 2);

    // Two loans in progress, so Browse shows "On loan" and "Reserved" states.
    const stamp = daysAgo(1, 11);
    const waffle = ctx.db.run(
      `INSERT INTO loans (item_id, borrower_id, start_date, end_date, message, status,
                          requested_at, decided_at, picked_up_at, updated_at)
       VALUES (?, ?, ?, ?, '', 'on_loan', ?, ?, ?, ?)`,
      itemIds.get("Waffle maker")!,
      userIds.get("Liam")!,
      localDate(-1),
      localDate(1),
      daysAgo(2, 9),
      daysAgo(2, 14),
      stamp,
      stamp,
    );
    ctx.db.run(
      `INSERT INTO condition_checks (loan_id, stage, by_user_id, condition, created_at)
       VALUES (?, 'pickup', ?, 'good', ?)`,
      waffle.lastId,
      userIds.get("Liam")!,
      stamp,
    );
    ctx.db.run(
      `INSERT INTO loans (item_id, borrower_id, start_date, end_date, message, status,
                          requested_at, decided_at, updated_at)
       VALUES (?, ?, ?, ?, '', 'approved', ?, ?, ?)`,
      itemIds.get("Word-guessing party game")!,
      userIds.get("Aisha")!,
      localDate(0),
      localDate(1),
      daysAgo(1, 9),
      daysAgo(1, 13),
      daysAgo(1, 13),
    );
  });
}
