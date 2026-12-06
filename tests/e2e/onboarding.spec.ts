import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile, unlink } from "node:fs/promises";
import { loadEnvFile } from "node:process";
import { join } from "node:path";
import { Pool } from "pg";
import { URI } from "otpauth";
import { databaseConfig } from "../../src/config/database";
import { reviewApplication } from "../../src/modules/onboarding/service";
if (existsSync(".env.local")) loadEnvFile(".env.local");
const url = process.env.MIGRATION_DATABASE_URL,
  origin = "http://127.0.0.1:3100";
if (
  !url ||
  !["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname)
)
  throw new Error("Local browser database required");
const pool = new Pool(databaseConfig(url));
test.afterAll(() => pool.end());
test("organizer applies publicly, verifies email and MFA, then needs manual approval", async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  page.setDefaultTimeout(15000);
  const email = `applicant-${randomUUID()}@example.test`,
    password = `Synthetic-${randomUUID()}`;
  const directory = join(process.cwd(), ".local", "organizer-mail");
  let userId: string | undefined;
  const previews: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const post = (path: string, data: object) =>
    context.request.post(path, { data, headers: { Origin: origin } });
  const signup = {
    action: "signup",
    name: "Public applicant",
    email,
    password,
  };
  const review = (decision: string) =>
    reviewApplication(pool, {
      userId,
      decision,
      reviewer: "maintainer@example.test",
      reason: "Reviewed the public profile and event plans.",
    });
  const signIn = async (backupCode?: string) => {
    await page.goto("/admin/sign-in");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    if (backupCode) {
      await page
        .getByRole("button", { name: "Use a recovery code", exact: true })
        .click();
      await page.getByLabel("Recovery code", { exact: true }).fill(backupCode);
      await page.getByRole("button", { name: "Verify and continue" }).click();
    }
  };
  try {
    expect(
      (
        await context.request.post("/api/organizers/signup", {
          data: signup,
          headers: { Origin: "https://outsider.example.test" },
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await post("/api/organizers/signup", {
          ...signup,
          emailVerified: true,
          role: "organizer",
        })
      ).status(),
    ).toBe(400);
    expect(
      (
        await context.request.get("/api/auth/verify-email?token=invalid")
      ).status(),
    ).toBe(404);
    await page.goto("/");
    await page
      .getByRole("link", { name: "Become an organizer", exact: true })
      .click();
    await page.getByLabel("Your name", { exact: true }).fill(signup.name);
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page
      .getByRole("button", { name: "Create account", exact: true })
      .click();
    await expect(page.getByRole("status")).toContainText("verification link");
    userId = (
      await pool.query("SELECT id FROM auth_user WHERE email=$1", [email])
    ).rows[0]?.id;
    expect(userId).toBeTruthy();
    expect(
      (await pool.query("SELECT * FROM organizers WHERE user_id=$1", [userId]))
        .rowCount,
    ).toBe(0);
    const duplicate = await post("/api/organizers/signup", signup);
    expect(duplicate.status()).toBe(200);
    expect(await duplicate.json()).toEqual({ success: true });
    expect(
      (await post("/api/auth/sign-in/email", { email, password })).status(),
    ).toBe(403);
    expect((await post("/api/admin/events", {})).status()).toBe(401);
    expect(
      (
        await post("/api/organizers/signup", {
          action: "verify",
          token: "invalid",
        })
      ).status(),
    ).toBe(400);
    let link = "";
    await expect
      .poll(async () => {
        for (const file of await readdir(directory).catch(
          () => [] as string[],
        )) {
          if (!file.endsWith(".html")) continue;
          const path = join(directory, file),
            html = await readFile(path, "utf8");
          if (html.includes(email)) {
            if (!previews.includes(path)) previews.push(path);
            link = html.match(/href="([^"]+)"/)?.[1] ?? "";
          }
        }
        return !!link;
      })
      .toBe(true);
    await page.goto(link);
    await page
      .getByRole("button", { name: "Verify email", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Email verified", exact: true }),
    ).toBeVisible();
    expect(new URL(page.url()).hash).toBe("");
    expect((await post("/api/admin/events", {})).status()).toBe(401);
    await signIn();
    await expect(
      page.getByRole("heading", { name: "Protect your account", exact: true }),
    ).toBeVisible();
    expect(
      (
        await post("/api/organizers/application", {
          profileUrl: "https://example.test/profile",
          eventPlans: "Small community music events in Lagos.",
        })
      ).status(),
    ).toBe(403);
    await page.getByLabel("Password", { exact: true }).fill(password);
    const enrollmentResponse = page.waitForResponse((r) =>
      r.url().endsWith("/two-factor/enable"),
    );
    await page.getByRole("button", { name: "Set up authenticator" }).click();
    const enrollment = await (await enrollmentResponse).json();
    await page
      .getByLabel("Authenticator code", { exact: true })
      .fill(URI.parse(enrollment.totpURI).generate());
    await page.getByRole("button", { name: "Verify and continue" }).click();
    await expect(
      page.getByRole("heading", {
        name: "Your organizer application",
        exact: true,
      }),
    ).toBeVisible();
    expect((await post("/api/admin/events", {})).status()).toBe(403);
    await page
      .getByLabel("Public website or social profile", { exact: true })
      .fill("https://example.test/profile");
    await page
      .getByLabel("Planned events", { exact: false })
      .fill("Small community music events in Lagos every month.");
    await page.getByRole("button", { name: "Submit for review" }).click();
    await expect(
      page.getByRole("heading", { name: "Application under review" }),
    ).toBeVisible();
    expect((await post("/api/admin/events", {})).status()).toBe(403);
    await page.screenshot({
      path: test.info().outputPath("application-pending.png"),
      fullPage: true,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await review("approved");
    expect((await post("/api/admin/events", {})).status()).toBe(401);
    await signIn(enrollment.backupCodes[0]);
    await expect(
      page.getByRole("heading", { name: "Your events", exact: true }),
    ).toBeVisible();
    await review("suspended");
    expect((await post("/api/admin/events", {})).status()).toBe(401);
    await signIn(enrollment.backupCodes[1]);
    await expect(
      page.getByRole("heading", {
        name: "Organizer access suspended",
        exact: true,
      }),
    ).toBeVisible();
    expect((await post("/api/admin/events", {})).status()).toBe(403);
    expect(errors).toEqual([]);
  } finally {
    if (!userId)
      userId = (
        await pool.query("SELECT id FROM auth_user WHERE email=$1", [email])
      ).rows[0]?.id;
    if (userId) {
      await pool.query("DELETE FROM admin_audit WHERE actor_id=$1", [userId]);
      await pool.query("DELETE FROM organizers WHERE user_id=$1", [userId]);
      for (const table of ["auth_two_factor", "auth_session", "auth_account"])
        await pool.query(`DELETE FROM ${table} WHERE "userId"=$1`, [userId]);
      await pool.query("DELETE FROM auth_user WHERE id=$1", [userId]);
    }
    for (const file of previews) await unlink(file).catch(() => {});
  }
});
