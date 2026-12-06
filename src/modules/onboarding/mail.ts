import { randomUUID } from "node:crypto";
import { join } from "node:path";
import type { Pool } from "pg";
import { previewTransport } from "../delivery/preview";
import { previewOrigin } from "../delivery/worker";

export async function verificationPreview(
  pool: Pool,
  origin: string,
  user: { id: string; email: string },
  token: string,
) {
  const base = previewOrigin(origin);
  // Better Auth invokes signup email delivery after committing account creation.
  // Retrying email delivery also repairs an interrupted applicant registration.
  await pool.query(
    `INSERT INTO organizer_applicants(user_id)
    SELECT id FROM auth_user WHERE id=$1 AND "emailVerified"=false ON CONFLICT DO NOTHING`,
    [user.id],
  );
  const link = `${base}/organizers/verify#${encodeURIComponent(token)}`;
  const escape = (v: string) =>
    v.replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c]!,
    );
  await previewTransport(join(process.cwd(), ".local", "organizer-mail"))({
    id: randomUUID(),
    to: user.email,
    subject: "Verify your TicketSquare email",
    text: `Verify your email within one hour: ${link}`,
    html: `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>Verify your email</title><body><p>LOCAL PREVIEW — no email was sent.</p><p>To: ${escape(user.email)}</p><h1>Verify your email</h1><p><a href="${escape(link)}">Verify email</a></p><p>This link expires in one hour. Email verification does not approve you as an organizer.</p></body></html>`,
  });
}
