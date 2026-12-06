import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { AuthForm, SignOut } from "@/components/admin/auth-form";
import { AccountSecurity } from "@/components/admin/account-security";
import { ApplicationForm } from "@/components/organizers/application-form";
import { requireApplicant } from "@/modules/onboarding/http";
import { AccessError } from "@/modules/auth/access";
import { applicationStatus } from "@/modules/onboarding/service";
import { getPool } from "@/db/client";

export default async function Apply() {
  const actor = await requireApplicant(await headers(), true).catch((error) => {
    if (error instanceof AccessError) redirect("/admin/sign-in");
    throw error;
  });
  const protectedSession = actor.twoFactorEnabled && actor.mfaVerified;
  const application = protectedSession
    ? await applicationStatus(getPool(), actor)
    : null;
  if (application?.status === "approved") redirect("/admin/events");
  const labels: Record<string, [string, string]> = {
    pending: [
      "Application under review",
      "Your application has been submitted. You can check its status here. Event management becomes available after approval.",
    ],
    rejected: [
      "Application not approved",
      "Your application was reviewed and was not approved. Contact the platform maintainer if you need clarification.",
    ],
    suspended: [
      "Organizer access suspended",
      "Event management is unavailable. Contact the platform maintainer to resolve the review.",
    ],
  };
  const label = application ? labels[application.status] : undefined;
  return (
    <main id="main" className="auth-page">
      <Brand />
      <div className="panel stack">
        {!protectedSession ? (
          <AuthForm enrollment enabled={actor.twoFactorEnabled} applicant />
        ) : application?.status === "draft" ? (
          <ApplicationForm />
        ) : (
          <section className="stack">
            <h1>{label?.[0]}</h1>
            <p role="status">{label?.[1]}</p>
            <details>
              <summary>Your submitted details</summary>
              <p>{application?.profileUrl}</p>
              <p>{application?.eventPlans}</p>
            </details>
          </section>
        )}
        {protectedSession && (
          <details>
            <summary>Account security</summary>
            <AccountSecurity applicant />
          </details>
        )}
        <SignOut />
      </div>
    </main>
  );
}
