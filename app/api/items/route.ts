import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { list, save } from "@/lib/records";

const cookie = "lead-board-session";

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function handle(request: NextRequest) {
  const read = request.method === "GET";
  const token = request.cookies.get(cookie)?.value;
  const valid = token && /^[a-f0-9]{64}$/.test(token);
  if (!read && (!valid || request.headers.get("content-type") !== "application/json")) {
    return json({ error: "session" }, 403);
  }
  const session = valid ? token : randomBytes(32).toString("hex");
  const owner = createHash("sha256").update(session).digest("hex");
  try {
    if (!read) {
      const body = await request.text();
      if (body.length > 180000) return json({ error: "size" }, 413);
      const changed = await save(owner, JSON.parse(body));
      if (!changed) return json({ error: "conflict" }, 409);
    }
    const response = json(await list(owner));
    if (!valid) {
      response.cookies.set(cookie, session, {
        httpOnly: true, sameSite: "lax", maxAge: 2592000,
        secure: request.headers.get("x-forwarded-proto") === "https",
        path: process.env.NEXT_PUBLIC_BASE_PATH || "/",
      });
    }
    return response;
  } catch (error) {
    if (error instanceof ZodError || error instanceof SyntaxError) return json({ error: "invalid" }, 400);
    if (error instanceof Error && "code" in error && error.code === "P2002") return json({ error: "conflict" }, 409);
    return json({ error: "unavailable" }, 503);
  }
}

export { handle as GET, handle as POST };
