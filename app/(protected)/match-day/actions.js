"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabaseServer";

export async function createFixture(previousState, formData) {
  const supabase = await createSupabaseServer();

  const {
    data: { user },
    error: authError
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const clubId = String(formData.get("club_id") || "");
  const teamId = String(formData.get("team_id") || "");

  if (
    !/^[1-9]\d{0,17}$/.test(clubId) ||
    !/^[1-9]\d{0,17}$/.test(teamId)
  ) {
    return { error: "Invalid club or squad." };
  }

  const { data: allowed, error: permissionError } =
    await supabase.rpc("can_manage_matchday", {
      p_club_id: clubId,
      p_team_id: teamId
    });

  if (permissionError || allowed !== true) {
    return { error: "You cannot create fixtures for this squad." };
  }

  const opponent = String(formData.get("opponent") || "").trim();
  const matchDate = String(formData.get("match_date") || "");
  const venue = String(formData.get("venue") || "").trim();
  const homeAway = String(formData.get("home_away") || "");
  const kickoffTime = String(formData.get("kickoff_time") || "");
  const competition = String(formData.get("competition") || "").trim();

  if (
    !opponent ||
    opponent.length > 120 ||
    !matchDate ||
    !venue ||
    venue.length > 200 ||
    !["home", "away", "neutral"].includes(homeAway) ||
    competition.length > 100
  ) {
    return { error: "Please complete the required fixture details." };
  }

  let badgePath = null;

  const badge = formData.get("opposition_badge");

  if (badge && typeof badge !== "string" && badge.size > 0) {
    const extensions = {
      "image/png": "png",
      "image/jpeg": "jpg",
      "image/webp": "webp"
    };

    const extension = extensions[badge.type];

    if (!extension || badge.size > 750 * 1024) {
      return {
        error: "Choose a PNG, JPEG or WebP badge under 750 KB."
      };
    }

    const buffer = Buffer.from(await badge.arrayBuffer());

    const isPng =
      buffer.subarray(0, 8).toString("hex") ===
      "89504e470d0a1a0a";

    const isJpeg =
      buffer.subarray(0, 3).toString("hex") === "ffd8ff";

    const isWebp =
      buffer.subarray(0, 4).toString() === "RIFF" &&
      buffer.subarray(8, 12).toString() === "WEBP";

    if (
      !(extension === "png" && isPng) &&
      !(extension === "jpg" && isJpeg) &&
      !(extension === "webp" && isWebp)
    ) {
      return { error: "The selected file is not a supported image." };
    }

    badgePath = `${clubId}/${teamId}/${randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("fixture-badges")
      .upload(badgePath, buffer, {
        contentType: badge.type,
        upsert: false
      });

    if (uploadError) {
      return { error: "Unable to upload the opposition badge." };
    }
  }

  const { data: matchId, error: fixtureError } =
    await supabase.rpc("create_scheduled_fixture", {
      p_club_id: clubId,
      p_team_id: teamId,
      p_opponent: opponent,
      p_match_date: matchDate,
      p_venue: venue,
      p_home_away: homeAway,
      p_kickoff_time: kickoffTime || null,
      p_competition: competition || null,
      p_opposition_badge_path: badgePath
    });

  if (fixtureError || !matchId) {
    if (badgePath) {
      await supabase.storage
        .from("fixture-badges")
        .remove([badgePath]);
    }

    return { error: "Unable to create the fixture. Please try again." };
  }

  revalidatePath("/match-day");

  const query = new URLSearchParams({
    club_id: clubId,
    team_id: teamId,
    match_id: String(matchId)
  });

  redirect(`/match-day?${query.toString()}`);
}