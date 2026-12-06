import Link from "next/link";
import { connection } from "next/server";
import { Brand } from "@/components/brand";
import { SignupForm } from "@/components/organizers/signup-form";
import { env } from "@/config/server";
import { localSignupEnabled } from "@/modules/onboarding/input";
export default async function Signup() {
  await connection();
  return (
    <main id="main" className="auth-page">
      <Brand />
      <div className="panel">
        {localSignupEnabled(env.APP_URL) ? (
          <SignupForm />
        ) : (
          <div className="stack">
            <h1>Organizer signup is coming soon</h1>
            <p>Applications are not open yet.</p>
            <Link href="/admin/sign-in">Sign in</Link>
          </div>
        )}
      </div>
    </main>
  );
}
