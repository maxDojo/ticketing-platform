import { loadEnvConfig } from "@next/env";
import { Pool } from "pg";
import { databaseConfig } from "../src/config/database";
import {
  reviewApplication,
  OnboardingError,
} from "../src/modules/onboarding/service";
loadEnvConfig(process.cwd());
async function main() {
  const [action, userId, reviewer, reason, ...extra] = process.argv.slice(2);
  if (
    extra.length ||
    !action ||
    !["list", "show", "approve", "reject", "suspend"].includes(action)
  )
    throw new Error(
      "Usage: pnpm organizer:review list | show user-id | approve|reject|suspend user-id reviewer reason",
    );
  const pool = new Pool(databaseConfig(process.env.MIGRATION_DATABASE_URL));
  try {
    if (action === "list") {
      const { rows } =
        await pool.query(`SELECT a.user_id,u.name,u.email,a.created_at,
        COALESCE((SELECT decision FROM organizer_reviews r WHERE r.user_id=a.user_id ORDER BY id DESC LIMIT 1),'pending') AS status
        FROM organizer_applications a JOIN auth_user u ON u.id=a.user_id ORDER BY a.created_at DESC LIMIT 100`);
      console.log(JSON.stringify(rows, null, 2));
    } else if (action === "show") {
      const { rows } = await pool.query(
        `SELECT a.user_id,u.name,u.email,u."emailVerified",u."twoFactorEnabled",a.profile_url,a.event_plans,a.created_at
        FROM organizer_applications a JOIN auth_user u ON u.id=a.user_id WHERE a.user_id=$1`,
        [userId],
      );
      if (!rows.length)
        throw new OnboardingError(404, "Application not found.");
      const reviews = await pool.query(
        "SELECT decision,reviewer,reason,database_role,created_at FROM organizer_reviews WHERE user_id=$1 ORDER BY id DESC LIMIT 100",
        [userId],
      );
      console.log(
        JSON.stringify(
          { application: rows[0], reviews: reviews.rows },
          null,
          2,
        ),
      );
    } else {
      const decision = {
        approve: "approved",
        reject: "rejected",
        suspend: "suspended",
      }[action];
      await reviewApplication(pool, { userId, decision, reviewer, reason });
      console.log(
        "Review recorded and account sessions signed out. The applicant can sign in to see the decision.",
      );
    }
  } finally {
    await pool.end();
  }
}
main().catch((error) => {
  console.error(
    error instanceof OnboardingError
      ? error.message
      : "Review failed. Check command arguments, maintenance credentials and connectivity.",
  );
  process.exitCode = 1;
});
