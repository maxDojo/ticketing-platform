import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { afterAll, beforeAll, expect, it } from "vitest";
import { databaseConfig } from "../../src/config/database";
import {
  applicantAccount,
  applicationStatus,
  submitApplication,
  reviewApplication,
} from "../../src/modules/onboarding/service";
if (existsSync(".env.local")) loadEnvFile(".env.local");
const testUrl = process.env.TEST_DATABASE_URL;
if (
  !testUrl ||
  !["localhost", "127.0.0.1", "[::1]"].includes(new URL(testUrl).hostname)
)
  throw new Error("Disposable local database required");
const admin = new Pool(databaseConfig(testUrl));
const name = `onboarding_test_${randomUUID().replaceAll("-", "")}`;
const url = new URL(testUrl);
url.pathname = `/${name}`;
const pool = new Pool(databaseConfig(url.toString()));
let created = false;
beforeAll(async () => {
  await admin.query(`CREATE DATABASE "${name}"`);
  created = true;
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
});
afterAll(async () => {
  await pool.end();
  if (created) await admin.query(`DROP DATABASE "${name}"`);
  await admin.end();
});
const evidence = {
  profileUrl: "https://example.test/organizer",
  eventPlans: "Small community music events in Lagos.",
};
async function fixture(verified = true, mfa = true) {
  const userId = randomUUID(),
    sessionId = randomUUID();
  await pool.query(
    'INSERT INTO auth_user(id,name,email,"emailVerified","twoFactorEnabled") VALUES($1,\'Applicant\',$2,$3,$4)',
    [userId, `${userId}@example.test`, verified, mfa],
  );
  await pool.query("INSERT INTO organizer_applicants(user_id) VALUES($1)", [
    userId,
  ]);
  await pool.query(
    'INSERT INTO auth_session(id,token,"userId","expiresAt","mfaVerified") VALUES($1,$2,$3,now()+interval \'1 hour\',$4)',
    [sessionId, randomUUID(), userId, mfa],
  );
  return { userId, sessionId };
}
const review = (userId: string, decision: string) =>
  reviewApplication(pool, {
    userId,
    decision,
    reviewer: "maintainer@example.test",
    reason: "Reviewed the public profile and event plans.",
  });
it("requires verified email, a live own session and MFA before accepting evidence", async () => {
  const unverified = await fixture(false),
    unenrolled = await fixture(true, false),
    other = await fixture();
  await expect(
    submitApplication(pool, unverified, evidence),
  ).rejects.toMatchObject({ status: 403 });
  await expect(
    submitApplication(pool, unenrolled, evidence),
  ).rejects.toMatchObject({ status: 403 });
  await expect(
    applicantAccount(pool, { ...other, sessionId: unverified.sessionId }),
  ).rejects.toMatchObject({ status: 403 });
  expect((await applicantAccount(pool, unenrolled, true)).mfaVerified).toBe(
    false,
  );
  await pool.query(
    "UPDATE auth_session SET \"expiresAt\"=now()-interval '1 second' WHERE id=$1",
    [other.sessionId],
  );
  await expect(submitApplication(pool, other, evidence)).rejects.toMatchObject({
    status: 403,
  });
});
it("keeps applications pending and immutable without granting organizer access", async () => {
  const actor = await fixture();
  await submitApplication(pool, actor, evidence);
  expect((await applicationStatus(pool, actor)).status).toBe("pending");
  expect(
    (
      await pool.query("SELECT * FROM organizers WHERE user_id=$1", [
        actor.userId,
      ])
    ).rowCount,
  ).toBe(0);
  await expect(
    submitApplication(pool, actor, {
      ...evidence,
      eventPlans: "Changed details for a different event.",
    }),
  ).rejects.toMatchObject({ status: 409 });
  await expect(
    submitApplication(pool, await fixture(), {
      ...evidence,
      userId: actor.userId,
    }),
  ).rejects.toMatchObject({ status: 400 });
  const other = await fixture();
  expect((await applicationStatus(pool, other)).status).toBe("draft");
});
it("approves only eligible applicants and records one review while revoking sessions", async () => {
  const actor = await fixture();
  await submitApplication(pool, actor, evidence);
  await pool.query('UPDATE auth_user SET "emailVerified"=false WHERE id=$1', [
    actor.userId,
  ]);
  await expect(review(actor.userId, "approved")).rejects.toMatchObject({
    status: 409,
  });
  expect(
    (
      await pool.query("SELECT * FROM organizer_reviews WHERE user_id=$1", [
        actor.userId,
      ])
    ).rowCount,
  ).toBe(0);
  await pool.query('UPDATE auth_user SET "emailVerified"=true WHERE id=$1', [
    actor.userId,
  ]);
  await review(actor.userId, "approved");
  expect(
    (
      await pool.query("SELECT active FROM organizers WHERE user_id=$1", [
        actor.userId,
      ])
    ).rows[0].active,
  ).toBe(true);
  expect(
    (
      await pool.query('SELECT * FROM auth_session WHERE "userId"=$1', [
        actor.userId,
      ])
    ).rowCount,
  ).toBe(0);
  await expect(review(actor.userId, "approved")).rejects.toMatchObject({
    status: 409,
  });
  expect(
    (
      await pool.query("SELECT * FROM organizer_reviews WHERE user_id=$1", [
        actor.userId,
      ])
    ).rowCount,
  ).toBe(1);
});
it("serializes competing decisions and preserves their review history", async () => {
  const actor = await fixture();
  await submitApplication(pool, actor, evidence);
  const decisions = await Promise.allSettled([
    review(actor.userId, "approved"),
    review(actor.userId, "rejected"),
  ]);
  expect(decisions.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(
    (
      await pool.query("SELECT * FROM organizer_reviews WHERE user_id=$1", [
        actor.userId,
      ])
    ).rowCount,
  ).toBe(1);
});
it("suspends and restores organizer access without changing event ownership", async () => {
  const actor = await fixture();
  await submitApplication(pool, actor, evidence);
  await review(actor.userId, "approved");
  const eventId = (
    await pool.query(
      "INSERT INTO events(slug,name,venue,timezone,starts_at,organizer_id) VALUES($1,'Synthetic event','Lagos','Africa/Lagos',now()+interval '1 day',$2) RETURNING id",
      [randomUUID(), actor.userId],
    )
  ).rows[0].id;
  await review(actor.userId, "suspended");
  expect(
    (
      await pool.query("SELECT active FROM organizers WHERE user_id=$1", [
        actor.userId,
      ])
    ).rows[0].active,
  ).toBe(false);
  expect(
    (await pool.query("SELECT organizer_id FROM events WHERE id=$1", [eventId]))
      .rows[0].organizer_id,
  ).toBe(actor.userId);
  await review(actor.userId, "approved");
  expect(
    (
      await pool.query(
        "SELECT decision FROM organizer_reviews WHERE user_id=$1 ORDER BY id",
        [actor.userId],
      )
    ).rows.map((r) => r.decision),
  ).toEqual(["approved", "suspended", "approved"]);
});
it("denies review writes and evidence edits even to the runtime database role", async () => {
  const actor = await fixture();
  await submitApplication(pool, actor, evidence);
  const db = await pool.connect();
  try {
    await db.query("SET ROLE ticketsquare_app");
    for (const sql of [
      "INSERT INTO organizers(user_id) VALUES($1)",
      "INSERT INTO organizer_reviews(user_id,decision,reviewer,reason) VALUES($1,'approved','attacker','Unauthorized approval')",
      "UPDATE organizer_reviews SET decision='approved' WHERE user_id=$1",
      "DELETE FROM organizer_reviews WHERE user_id=$1",
      "UPDATE organizer_applications SET event_plans='Changed after review' WHERE user_id=$1",
      "DELETE FROM organizer_applications WHERE user_id=$1",
    ])
      await expect(db.query(sql, [actor.userId])).rejects.toMatchObject({
        code: "42501",
      });
  } finally {
    await db.query("RESET ROLE");
    db.release();
  }
});
