// app/api/catalogue/check-serial/route.ts
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const serial = (body?.serial ?? "").toString().trim();

    if (!serial) {
      return NextResponse.json({ error: "Missing serial" }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();

    const { data, error } = await supabase
      .from("catalogue_entries")
      .select("id, serial_number")
      .eq("serial_number", serial)
      .maybeSingle();

    if (error) {
      console.error("Serial check DB error:", error);
      return NextResponse.json({ error: "DB error" }, { status: 500 });
    }

    return NextResponse.json({ exists: !!data, entryId: data?.id ?? null });
  } catch (err: any) {
    console.error("Serial check failed:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
