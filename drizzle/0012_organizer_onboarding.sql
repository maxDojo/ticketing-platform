CREATE TABLE "organizer_applicants" (
	"user_id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organizer_applications" (
	"user_id" text PRIMARY KEY NOT NULL,
	"profile_url" text NOT NULL,
	"event_plans" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "application_profile_length" CHECK (char_length("organizer_applications"."profile_url") BETWEEN 10 AND 500),
	CONSTRAINT "application_plans_length" CHECK (char_length("organizer_applications"."event_plans") BETWEEN 20 AND 2000)
);
--> statement-breakpoint
CREATE TABLE "organizer_reviews" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "organizer_reviews_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"decision" text NOT NULL,
	"reviewer" text NOT NULL,
	"reason" text NOT NULL,
	"database_role" text DEFAULT current_user NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organizer_review_decision" CHECK ("organizer_reviews"."decision" IN ('approved','rejected','suspended')),
	CONSTRAINT "organizer_review_reviewer" CHECK (char_length("organizer_reviews"."reviewer") BETWEEN 3 AND 200),
	CONSTRAINT "organizer_review_reason" CHECK (char_length("organizer_reviews"."reason") BETWEEN 10 AND 500)
);
--> statement-breakpoint
ALTER TABLE "organizer_applicants" ADD CONSTRAINT "organizer_applicants_user_id_auth_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organizer_applications" ADD CONSTRAINT "organizer_applications_user_id_organizer_applicants_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."organizer_applicants"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organizer_reviews" ADD CONSTRAINT "organizer_reviews_user_id_organizer_applications_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."organizer_applications"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "organizer_reviews_user" ON "organizer_reviews" USING btree ("user_id","id");
--> statement-breakpoint
-- Explicit grants override local default privileges. The web process cannot approve
-- applications, change submitted evidence or rewrite review history.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='ticketsquare_app') THEN
    REVOKE ALL ON organizer_applicants,organizer_applications,organizer_reviews FROM ticketsquare_app;
    GRANT SELECT ON organizer_applicants,organizer_applications,organizer_reviews TO ticketsquare_app;
    GRANT INSERT (user_id) ON organizer_applicants TO ticketsquare_app;
    GRANT INSERT (user_id,profile_url,event_plans) ON organizer_applications TO ticketsquare_app;
    REVOKE ALL ON SEQUENCE organizer_reviews_id_seq FROM ticketsquare_app;
  END IF;
END $$;
