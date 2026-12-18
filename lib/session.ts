import { cookies } from "next/headers";
import { seal, unseal, defaults } from "iron-webcrypto";
import { db } from "./db";
const key = () =>
  process.env.SESSION_SECRET || db().get<string>("meta", "secret")!;
export async function session() {
  const token = (await cookies()).get("ridge")?.value;
  if (token)
    try {
      const id = await unseal(
        crypto as unknown as Parameters<typeof seal>[0],
        token,
        key(),
        defaults,
      );
      if (typeof id === "string") return { id, user: db().actor(id) };
    } catch {}
  return { id: "", user: undefined };
}
export async function assign(owner: string, old: string) {
  const s = db();
  if (old) s.run("DELETE FROM sessions WHERE id=?", old);
  const id = s.session(owner);
  (await cookies()).set(
    "ridge",
    await seal(
      crypto as unknown as Parameters<typeof seal>[0],
      id,
      key(),
      defaults,
    ),
    {
      httpOnly: true,
      secure: process.env.SITE_ORIGIN?.startsWith("https://"),
      sameSite: "lax",
      maxAge: 2592000,
      path: "/",
    },
  );
}
