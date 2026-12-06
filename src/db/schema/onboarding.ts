import { sql } from "drizzle-orm";
import { pgTable, text, bigint, check, index } from "drizzle-orm/pg-core";
import { authUser } from "../auth-schema";
import { createdAt } from "./columns";

// Applicant identity never grants organizer membership. Review writes use maintenance credentials.
export const organizerApplicants = pgTable("organizer_applicants", {
  userId: text("user_id")
    .primaryKey()
    .references(() => authUser.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
});
export const organizerApplications = pgTable(
  "organizer_applications",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => organizerApplicants.userId, { onDelete: "cascade" }),
    profileUrl: text("profile_url").notNull(),
    eventPlans: text("event_plans").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    check(
      "application_profile_length",
      sql`char_length(${t.profileUrl}) BETWEEN 10 AND 500`,
    ),
    check(
      "application_plans_length",
      sql`char_length(${t.eventPlans}) BETWEEN 20 AND 2000`,
    ),
  ],
);
export const organizerReviews = pgTable(
  "organizer_reviews",
  {
    id: bigint("id", { mode: "bigint" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    userId: text("user_id")
      .notNull()
      .references(() => organizerApplications.userId, { onDelete: "cascade" }),
    decision: text("decision").notNull(),
    reviewer: text("reviewer").notNull(),
    reason: text("reason").notNull(),
    databaseRole: text("database_role")
      .notNull()
      .default(sql`current_user`),
    createdAt: createdAt(),
  },
  (t) => [
    index("organizer_reviews_user").on(t.userId, t.id),
    check(
      "organizer_review_decision",
      sql`${t.decision} IN ('approved','rejected','suspended')`,
    ),
    check(
      "organizer_review_reviewer",
      sql`char_length(${t.reviewer}) BETWEEN 3 AND 200`,
    ),
    check(
      "organizer_review_reason",
      sql`char_length(${t.reason}) BETWEEN 10 AND 500`,
    ),
  ],
);
