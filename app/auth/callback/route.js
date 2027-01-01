import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabaseServer";

import {
  PASSWORD_SETUP_COOKIE,
  createPasswordSetupToken,
  passwordSetupCookieOptions,
} from "@/lib/passwordSetup";

export async function GET(request) {
  const url = new URL(request.url);

  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");

  function failed() {
    const response = NextResponse.redirect(
      new URL("/auth/set-password?error=invalid_link", url.origin)
    );

    response.cookies.delete(PASSWORD_SETUP_COOKIE);

    return response;
  }

  if (!tokenHash || !["invite", "recovery"].includes(type)) {
    return failed();
  }

  try {
    const supabase = await createSupabaseServer();

    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });

    if (error || !data.user || !data.session) {
      return failed();
    }

    const { data: verified, error: claimsError } =
      await supabase.auth.getClaims(data.session.access_token);

    const claims = verified?.claims;

    if (
      claimsError ||
      !claims?.session_id ||
      claims.sub !== data.user.id
    ) {
      return failed();
    }

    const permission = createPasswordSetupToken(
      data.user.id,
      claims.session_id
    );

    const response = NextResponse.redirect(
      new URL("/auth/set-password", url.origin)
    );

    response.cookies.set(
      PASSWORD_SETUP_COOKIE,
      permission,
      passwordSetupCookieOptions
    );

    return response;
  } catch {
    return failed();
  }
}