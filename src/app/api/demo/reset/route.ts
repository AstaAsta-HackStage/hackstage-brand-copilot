/** POST /api/demo/reset — hidden "Reset Demo" button in the topbar (owner: P1). TODO: rpc('reset_demo'). */
import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ ok: true, todo: "call reset_demo() RPC" });
}
