import { expect, it } from "vitest";
import { applicationInput, signupInput, localSignupEnabled } from "./input";
it("accepts minimal signup fields but rejects attempts to assign privileges", () => {
  const input = {
    name: "New organizer",
    email: "NEW@example.test",
    password: "Unique-Synthetic-Password",
  };
  expect(signupInput.parse(input).email).toBe("new@example.test");
  for (const extra of [
    { emailVerified: true },
    { role: "admin" },
    { twoFactorEnabled: true },
    { callbackURL: "https://external.test" },
  ])
    expect(signupInput.safeParse({ ...input, ...extra }).success).toBe(false);
});
it("rejects unsafe public profiles and excess application fields", () => {
  const input = {
    profileUrl: "https://example.test/organizer",
    eventPlans: "Small music events in Lagos every month.",
  };
  expect(applicationInput.safeParse(input).success).toBe(true);
  for (const profileUrl of [
    "javascript:alert(1)",
    "http://example.test",
    "https://user:pass@example.test",
    "https://localhost",
  ])
    expect(applicationInput.safeParse({ ...input, profileUrl }).success).toBe(
      false,
    );
  expect(
    applicationInput.safeParse({ ...input, decision: "approved" }).success,
  ).toBe(false);
  expect(
    applicationInput.safeParse({ ...input, eventPlans: "x".repeat(2001) })
      .success,
  ).toBe(false);
});
it("keeps signup closed outside the private local email preview environment", () => {
  expect(localSignupEnabled("http://localhost:3000")).toBe(true);
  expect(localSignupEnabled("http://127.0.0.1:3100")).toBe(true);
  for (const origin of [
    "https://ticketsquare.example",
    "http://127.0.0.1.evil.test",
    "http://user:pass@localhost",
    "http://localhost/path",
    "invalid",
  ])
    expect(localSignupEnabled(origin)).toBe(false);
});
