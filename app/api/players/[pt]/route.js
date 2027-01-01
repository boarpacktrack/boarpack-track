import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabaseServer";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const coachFields = [
  "First_name",
  "Last_name",
  "Primary_position",
  "Secondary_position",
  "Joined_date",
  "Strengths",
  "Development",
  "Coach_notes",
  "Captain",
  "Speed",
  "Handling",
  "Passing",
  "Tackling",
  "Game_IQ",
  "Fitness",
  "Leadership",
  "Defence",
  "Kicking",
  "Potential",
];

const adminFields = [
  ...coachFields,
  "Caps",
  "team_id",
];

const ratingFields = [
  "Speed",
  "Handling",
  "Passing",
  "Tackling",
  "Game_IQ",
  "Fitness",
  "Leadership",
  "Defence",
  "Kicking",
  "Potential",
];

function fail(message, status) {
  return NextResponse.json(
    { error: message },
    { status }
  );
}

export async function PATCH(request, { params }) {
  try {
    const origin = request.headers.get("origin");

    if (origin !== new URL(request.url).origin) {
      return fail("Invalid request origin.", 403);
    }

    const { pt } = await params;

    const supabase = await createSupabaseServer();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return fail("Authentication required.", 401);
    }

    const { data: profile, error: profileError } =
      await supabaseAdmin
        .from("user_profiles")
        .select("id, role, is_active")
        .eq("id", user.id)
        .maybeSingle();

    if (profileError || !profile?.is_active) {
      return fail("Access denied.", 403);
    }

    const isSuperAdmin =
      profile.role === "super_admin";

    const { data: player, error: playerError } =
      await supabaseAdmin
        .from("Players")
        .select("id, Pt_number, team_id")
        .eq("Pt_number", pt)
        .maybeSingle();

    if (playerError || !player) {
      return fail("Player unavailable.", 404);
    }

    const { data: team, error: teamError } =
      await supabaseAdmin
        .from("teams")
        .select("id, club_id")
        .eq("id", player.team_id)
        .maybeSingle();

    if (teamError || !team) {
      return fail("Player unavailable.", 404);
    }

    if (!isSuperAdmin) {
      const { data: assignments, error: assignmentError } =
        await supabaseAdmin
          .from("user_assignments")
          .select("role")
          .eq("user_id", user.id)
          .eq("club_id", team.club_id)
          .eq("squad_id", team.id)
          .in("role", [
            "head_coach",
            "assistant_coach",
          ]);

      if (
        assignmentError ||
        !assignments?.length
      ) {
        return fail("Player unavailable.", 404);
      }
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return fail("Invalid request data.", 400);
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return fail("Invalid update data.", 400);
    }

    const allowedFields = isSuperAdmin
      ? adminFields
      : coachFields;

    const updates = {};

    for (const [field, value] of Object.entries(body)) {
      if (!allowedFields.includes(field)) {
        return fail(
          `You cannot update ${field}.`,
          403
        );
      }

      if (ratingFields.includes(field)) {
        if (
          !Number.isInteger(value) ||
          value < 0 ||
          value > 100
        ) {
          return fail(
            `${field} must be between 0 and 100.`,
            400
          );
        }
      } else if (field === "Caps") {
        if (
          !Number.isSafeInteger(value) ||
          value < 0 ||
          value > 2147483647
        ) {
          return fail("Invalid career caps.", 400);
        }
      } else if (field === "Captain") {
        if (typeof value !== "boolean") {
          return fail("Invalid captain value.", 400);
        }
      } else if (field === "team_id") {
        if (
          !Number.isSafeInteger(value) ||
          value <= 0
        ) {
          return fail("Invalid squad.", 400);
        }

        const { data: targetTeam, error: targetError } =
          await supabaseAdmin
            .from("teams")
            .select("id, club_id")
            .eq("id", value)
            .maybeSingle();

        if (targetError || !targetTeam) {
          return fail("Invalid squad.", 400);
        }

        if (
          String(targetTeam.club_id) !==
          String(team.club_id)
        ) {
          return fail(
            "Cross-club transfers are not supported here.",
            403
          );
        }
      } else {
        if (
          value !== null &&
          typeof value !== "string"
        ) {
          return fail(`Invalid ${field}.`, 400);
        }

        if (
          typeof value === "string" &&
          value.length > 10000
        ) {
          return fail(`${field} is too long.`, 400);
        }

        if (
          ["First_name", "Primary_position"].includes(field) &&
          !value?.trim()
        ) {
          return fail(`${field} is required.`, 400);
        }

        if (
          field === "Joined_date" &&
          value !== null &&
          !/^\d{4}-\d{2}-\d{2}$/.test(value)
        ) {
          return fail("Invalid join date.", 400);
        }
      }

      updates[field] = value;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({
        success: true,
        message: "No changes required.",
      });
    }

    const { data: updated, error: updateError } =
      await supabaseAdmin
        .from("Players")
        .update(updates)
        .eq("id", player.id)
        .eq("team_id", player.team_id)
        .select("id")
        .maybeSingle();

    if (updateError) {
      console.error(
        "Secure player update error:",
        updateError.message
      );

      return fail("Player could not be updated.", 500);
    }

    if (!updated) {
      return fail(
        "Player assignment changed. Please reload.",
        409
      );
    }

    return NextResponse.json({
      success: true,
      message: "Player updated successfully.",
    });

  } catch (error) {
    console.error(
      "Player API error:",
      error.message
    );

    return fail("An unexpected error occurred.", 500);
  }
}