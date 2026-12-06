import { Brand } from "@/components/brand";
import { AuthForm } from "@/components/admin/auth-form";
import { connection } from "next/server";
import Link from "next/link";
import { env } from "@/config/server";
import { localSignupEnabled } from "@/modules/onboarding/input";
export default async function SignIn() {
  await connection();
  return (
    <main id="main" className="auth-page">
      <Brand />
      <div className="panel">
        <AuthForm />
        {localSignupEnabled(env.APP_URL) && (
          <p>
            <Link href="/organizers/signup">Apply to become an organizer</Link>
          </p>
        )}
      </div>
    </main>
  );
}
