import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabaseServer";

import {
  PASSWORD_SETUP_COOKIE,
  verifyPasswordSetupToken,
} from "@/lib/passwordSetup";

async function checkPermission(request, supabase) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data, error } = await supabase.auth.getClaims();

  if (
    error ||
    !data?.claims?.session_id ||
    data.claims.sub !== user.id
  ) {
    return null;
  }

  const token = request.cookies.get(
    PASSWORD_SETUP_COOKIE
  )?.value;

  const allowed = verifyPasswordSetupToken(
    token,
    user.id,
    data.claims.session_id
  );

  return allowed ? user : null;
}

export async function GET(request) {
  try {
    const supabase = await createSupabaseServer();
    const user = await checkPermission(request, supabase);

    return NextResponse.json(
      {
        allowed: Boolean(user),
        email: user?.email || null,
      },
      {
        status: user ? 200 : 403,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch {
    return NextResponse.json(
      { allowed: false },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    if (
      request.headers.get("origin") !==
      new URL(request.url).origin
    ) {
      return NextResponse.json(
        { error: "Invalid request origin." },
        { status: 403 }
      );
    }

    const supabase = await createSupabaseServer();
    const user = await checkPermission(request, supabase);

    if (!user) {
      return NextResponse.json(
        {
          error:
            "Your password setup permission is invalid or has expired. Please request a new link.",
        },
        { status: 403 }
      );
    }

    const { password } = await request.json();

    if (
      typeof password !== "string" ||
      password.length < 8 ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      return NextResponse.json(
        { error: "Password does not meet the requirements." },
        { status: 400 }
      );
    }

    const { error } = await supabase.auth.updateUser({
      password,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    const response = NextResponse.json({
      success: true,
    });

    response.cookies.delete(PASSWORD_SETUP_COOKIE);

    return response;
  } catch {
    return NextResponse.json(
      { error: "Unable to update your password." },
      { status: 500 }
    );
  }
}