import "server-only";
import { getAuth } from "../auth/server";
import { AccessError } from "../auth/access";
import { getPool } from "@/db/client";
import { requireStaffAccount } from "../checkin/http";
import { applicantAccount, OnboardingError } from "./service";

export async function requireApplicant(headers: Headers, enrollment = false) {
  const session = await getAuth().api.getSession({ headers });
  if (!session) throw new AccessError(401, "Sign in to continue.");
  try {
    return await applicantAccount(
      getPool(),
      { userId: session.user.id, sessionId: session.session.id },
      enrollment,
    );
  } catch (error) {
    if (error instanceof OnboardingError)
      throw new AccessError(error.status, error.message);
    throw error;
  }
}
export async function requireSecurityAccount(
  headers: Headers,
  enrollment = false,
) {
  try {
    return await requireStaffAccount(headers, enrollment);
  } catch (error) {
    if (!(error instanceof AccessError) || error.status !== 403) throw error;
    return requireApplicant(headers, enrollment);
  }
}
