import { connection } from "next/server";
import { Brand } from "@/components/brand";
import { VerifyEmail } from "@/components/organizers/verify-email";
export default async function Verify() {
  await connection();
  return (
    <main id="main" className="auth-page">
      <Brand />
      <div className="panel">
        <VerifyEmail />
      </div>
    </main>
  );
}
