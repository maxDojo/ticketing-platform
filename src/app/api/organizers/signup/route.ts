import { z } from "zod";
import { getAuth } from "@/modules/auth/server";
import { AccessError } from "@/modules/auth/access";
import { checkOrigin, readJson, failure } from "@/modules/auth/http";
import { consumeLimit } from "@/modules/auth/throttle";
import { getPool } from "@/db/client";
import { env } from "@/config/server";
import {
  signupInput,
  emailInput,
  localSignupEnabled,
} from "@/modules/onboarding/input";

const input = z.discriminatedUnion("action", [
  signupInput.extend({ action: z.literal("signup") }),
  emailInput.extend({ action: z.literal("resend") }),
  z
    .object({ action: z.literal("verify"), token: z.string().min(1).max(4000) })
    .strict(),
]);
export async function POST(request: Request) {
  try {
    if (!localSignupEnabled(env.APP_URL))
      throw new AccessError(503, "Organizer signup is not available yet.");
    checkOrigin(request);
    const parsed = input.safeParse(await readJson(request));
    if (!parsed.success)
      throw new AccessError(
        400,
        "Check your details. Passwords must contain 14–128 characters.",
      );
    const body = parsed.data;
    const pool = getPool();
    if (!(await consumeLimit(pool, "signup-global", 30, 60)))
      throw new AccessError(429, "Too many attempts. Try again later.");
    if (
      body.action !== "verify" &&
      !(await consumeLimit(pool, `signup:${body.email}`, 5, 900))
    )
      throw new AccessError(429, "Too many attempts. Try again later.");
    const auth = getAuth();
    // Never accept role, verification flags, callback URLs or session fields from callers.
    // Do not forward incoming cookies: verification never signs in or switches an account.
    const response =
      body.action === "signup"
        ? await auth.api.signUpEmail({
            body: {
              name: body.name,
              email: body.email,
              password: body.password,
            },
            asResponse: true,
          })
        : body.action === "resend"
          ? await auth.api.sendVerificationEmail({
              body: { email: body.email },
              asResponse: true,
            })
          : await auth.api.verifyEmail({
              query: { token: body.token },
              asResponse: true,
            });
    if (!response.ok)
      throw new AccessError(
        body.action === "verify" ? 400 : 503,
        body.action === "verify"
          ? "This verification link is invalid or expired. Request a new link."
          : "Unable to complete signup. Please try again shortly.",
      );
    // Same response for new/existing addresses. Never expose the auth user or token.
    return Response.json(
      { success: true },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return failure(error);
  }
}
