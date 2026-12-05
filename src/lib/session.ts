import { randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { users } from "./mongo";
import type { Role, UserDoc } from "./types";

export const SESSION_COOKIE = "wr_uid";
/** Long-lived per-browser id. Survives log out so a student gets their own account back. */
export const DEVICE_COOKIE = "wr_dev";

export async function getCurrentUser(): Promise<UserDoc | null> {
  const store = await cookies();
  const id = store.get(SESSION_COOKIE)?.value;
  if (!id) return null;
  const u = await (await users()).findOne({ _id: id });
  return u ?? null;
}

export function homeFor(role: Role) {
  return role === "teacher" ? "/teacher" : role === "ta" ? "/ta" : "/student";
}

/** Redirects to login when signed out, or to the user's own home when the role doesn't match. */
export async function requireUser(role?: Role): Promise<UserDoc> {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (role && user.role !== role) redirect(homeFor(user.role));
  return user;
}

export function makeReturnCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
  let out = "";
  for (let i = 0; i < 8; i++) out += alphabet[randomInt(alphabet.length)];
  return out;
}

/** The student's return code, creating one for accounts made before codes existed. */
export async function ensureReturnCode(user: UserDoc): Promise<string> {
  if (user.returnCode) return user.returnCode;
  const col = await users();
  for (;;) {
    try {
      const doc = await col.findOneAndUpdate(
        { _id: user._id, returnCode: { $exists: false } },
        { $set: { returnCode: makeReturnCode() } },
        { returnDocument: "after" },
      );
      // null = another request set it first
      const code = doc?.returnCode ?? (await col.findOne({ _id: user._id }))?.returnCode;
      if (code) return code;
    } catch (e) {
      if ((e as { code?: number })?.code !== 11000) throw e; // code collision: try another
    }
  }
}
