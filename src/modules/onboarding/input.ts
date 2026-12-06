import { z } from "zod";

const readable = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine(
      (v) => !/[\p{Cc}\p{Cf}]/u.test(v.replaceAll("\n", "")),
      "Use plain text.",
    );
export const signupInput = z
  .object({
    name: readable(1, 200),
    email: z
      .email()
      .max(320)
      .transform((v) => v.toLowerCase()),
    password: z.string().min(14).max(128),
  })
  .strict();
export const emailInput = signupInput.pick({ email: true });
export const applicationInput = z
  .object({
    profileUrl: z
      .string()
      .trim()
      .max(500)
      .url()
      .refine((value) => {
        const url = new URL(value);
        return (
          url.protocol === "https:" &&
          !url.username &&
          !url.password &&
          url.hostname.includes(".")
        );
      }, "Use a public HTTPS website or social profile."),
    eventPlans: readable(20, 2000),
  })
  .strict();
export const reviewInput = z
  .object({
    userId: z.string().min(1).max(200),
    decision: z.enum(["approved", "rejected", "suspended"]),
    reviewer: readable(3, 200),
    reason: readable(10, 500),
  })
  .strict();

// A production email transport must be implemented before enabling remote signup.
export function localSignupEnabled(origin: string) {
  if (!URL.canParse(origin)) return false;
  const url = new URL(origin);
  return (
    url.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
    !url.username &&
    !url.password &&
    url.pathname === "/" &&
    !url.search &&
    !url.hash
  );
}
