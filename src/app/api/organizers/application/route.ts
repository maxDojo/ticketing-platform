import { getPool } from "@/db/client";
import { requireApplicant } from "@/modules/onboarding/http";
import {
  OnboardingError,
  submitApplication,
} from "@/modules/onboarding/service";
import { AccessError } from "@/modules/auth/access";
import { checkOrigin, readJson, failure } from "@/modules/auth/http";
import { consumeLimit } from "@/modules/auth/throttle";

export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const actor = await requireApplicant(request.headers);
    if (!(await consumeLimit(getPool(), `application:${actor.userId}`, 5, 900)))
      throw new AccessError(429, "Too many attempts. Try again later.");
    await submitApplication(getPool(), actor, await readJson(request));
    return Response.json(
      { success: true },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return failure(
      error instanceof OnboardingError
        ? new AccessError(error.status, error.message)
        : error,
    );
  }
}
