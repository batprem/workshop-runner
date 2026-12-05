import Link from "next/link";
import { redirect } from "next/navigation";
import Header from "@/components/Header";
import Window from "@/components/Window";
import { joinByCode, normalizeCode } from "@/lib/join";
import { getCurrentUser, homeFor } from "@/lib/session";
import LoginForm from "../../LoginForm";

/** Landing page for the join QR code: signs the visitor in if needed, then joins them. */
export default async function JoinPage({ params }: PageProps<"/join/[code]">) {
  const code = normalizeCode((await params).code);
  if (!code) redirect("/");
  const user = await getCurrentUser();

  if (user) {
    if (user.role === "teacher") redirect(homeFor(user.role));
    const res = await joinByCode(user, code);
    if ("dest" in res) redirect(res.dest);
    return (
      <>
        <Header user={user} />
        <main className="mx-auto w-full max-w-md px-4 py-12">
          <Window title="Join" bodyClassName="p-5">
            <p className="badge bg-cherry text-white">! {res.error}</p>
            <p className="mt-4">
              <Link href={homeFor(user.role)} className="btn">Back to my page</Link>
            </p>
          </Window>
        </main>
      </>
    );
  }

  return (
    <>
      <Header user={null} />
      <main className="mx-auto w-full max-w-md px-4 py-12">
        <Window title="Join" bodyClassName="p-5">
          <p className="mb-5 text-sm">
            You are joining with code <span className="joincode rounded-[5px] border-2 border-ink bg-sun px-2 py-0.5">{code}</span>. Sign in to continue.
          </p>
          <LoginForm needsPin={Boolean(process.env.STAFF_PASSWORD)} joinCode={code} />
        </Window>
      </main>
    </>
  );
}
