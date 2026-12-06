import type { Pool, PoolClient } from "pg";
import { applicationInput, reviewInput } from "./input";

export class OnboardingError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export type ApplicantActor = { userId: string; sessionId: string };
export async function applicantAccount(
  pool: Pool | PoolClient,
  actor: ApplicantActor,
  enrollment = false,
) {
  const {
    rows: [row],
  } = await pool.query(
    `SELECT u.name,u."twoFactorEnabled",s."mfaVerified"
    FROM organizer_applicants a JOIN auth_user u ON u.id=a.user_id JOIN auth_session s ON s."userId"=u.id
    WHERE u.id=$1 AND s.id=$2 AND s."expiresAt">now() AND u."emailVerified"=true`,
    [actor.userId, actor.sessionId],
  );
  if (!row)
    throw new OnboardingError(403, "Verify your email before continuing.");
  if (!enrollment && (!row.twoFactorEnabled || !row.mfaVerified))
    throw new OnboardingError(
      403,
      "Complete two-factor verification to continue.",
    );
  return {
    ...actor,
    name: row.name as string,
    twoFactorEnabled: !!row.twoFactorEnabled,
    mfaVerified: !!row.mfaVerified,
  };
}
export async function applicationStatus(pool: Pool, actor: ApplicantActor) {
  await applicantAccount(pool, actor);
  const {
    rows: [row],
  } = await pool.query(
    `SELECT a.profile_url,a.event_plans,
    CASE WHEN (SELECT decision FROM organizer_reviews r WHERE r.user_id=a.user_id ORDER BY id DESC LIMIT 1)='approved'
      AND NOT EXISTS(SELECT 1 FROM organizers o WHERE o.user_id=a.user_id AND o.active=true) THEN 'suspended'
      ELSE COALESCE((SELECT decision FROM organizer_reviews r WHERE r.user_id=a.user_id ORDER BY id DESC LIMIT 1),'pending') END AS status
    FROM organizer_applications a WHERE a.user_id=$1`,
    [actor.userId],
  );
  return row
    ? {
        status: row.status as string,
        profileUrl: row.profile_url as string,
        eventPlans: row.event_plans as string,
      }
    : { status: "draft", profileUrl: "", eventPlans: "" };
}
export async function submitApplication(
  pool: Pool,
  actor: ApplicantActor,
  input: unknown,
) {
  const parsed = applicationInput.safeParse(input);
  if (!parsed.success)
    throw new OnboardingError(
      400,
      "Enter a public HTTPS profile and 20–2,000 characters about your events.",
    );
  await applicantAccount(pool, actor);
  // One immutable submission per individual. Retries cannot overwrite reviewed evidence.
  const result = await pool.query(
    `INSERT INTO organizer_applications(user_id,profile_url,event_plans)
    VALUES ($1,$2,$3) ON CONFLICT(user_id) DO NOTHING`,
    [actor.userId, parsed.data.profileUrl, parsed.data.eventPlans],
  );
  if (!result.rowCount)
    throw new OnboardingError(
      409,
      "Your application has already been submitted.",
    );
}

// Only a maintenance process may call this: the runtime role cannot write reviews or organizers.
export async function reviewApplication(pool: Pool, input: unknown) {
  const parsed = reviewInput.safeParse(input);
  if (!parsed.success)
    throw new OnboardingError(
      400,
      "Provide a decision, reviewer identity, and a 10–500 character reason.",
    );
  const { userId, decision, reviewer, reason } = parsed.data;
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    await db.query("SET LOCAL lock_timeout = '3s'");
    const {
      rows: [application],
    } = await db.query(
      "SELECT user_id FROM organizer_applications WHERE user_id=$1 FOR UPDATE",
      [userId],
    );
    if (!application) throw new OnboardingError(404, "Application not found.");
    const {
      rows: [previous],
    } = await db.query(
      "SELECT decision FROM organizer_reviews WHERE user_id=$1 ORDER BY id DESC LIMIT 1",
      [userId],
    );
    const state = previous?.decision ?? "pending";
    const allowed =
      decision === "approved"
        ? ["pending", "suspended"]
        : decision === "rejected"
          ? ["pending"]
          : ["approved"];
    if (!allowed.includes(state))
      throw new OnboardingError(
        409,
        "That decision is not valid for the current application state.",
      );
    if (decision === "approved") {
      const {
        rows: [user],
      } = await db.query(
        'SELECT "emailVerified","twoFactorEnabled" FROM auth_user WHERE id=$1 FOR UPDATE',
        [userId],
      );
      if (!user?.emailVerified || !user.twoFactorEnabled)
        throw new OnboardingError(
          409,
          "Verified email and an enrolled authenticator are required.",
        );
      await db.query(
        "INSERT INTO organizers(user_id) VALUES($1) ON CONFLICT(user_id) DO UPDATE SET active=true",
        [userId],
      );
    } else {
      await db.query("UPDATE organizers SET active=false WHERE user_id=$1", [
        userId,
      ]);
    }
    await db.query(
      "INSERT INTO organizer_reviews(user_id,decision,reviewer,reason) VALUES($1,$2,$3,$4)",
      [userId, decision, reviewer, reason],
    );
    await db.query('DELETE FROM auth_session WHERE "userId"=$1', [userId]);
    await db.query("COMMIT");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}
