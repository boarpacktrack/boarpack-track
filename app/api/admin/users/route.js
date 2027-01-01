import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabaseServer";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const allowedRoles = [
  "super_admin",
  "club_admin",
  "chairman",
  "coaching_coordinator",
  "safeguarding_officer",
  "head_coach",
  "assistant_coach",
  "team_manager",
  "parent",
];

const clubAdminRoles = ["club_admin", "chairman"];

const coachRoles = [
  "head_coach",
  "assistant_coach",
  "team_manager"
];



export async function POST(request) {
  let createdAuthUserId = null;
  let profileCreated = false;
  let assignmentCreated = false;

  try {
    const authenticatedClient = await createSupabaseServer();

    const {
      data: { user: currentUser },
      error: currentUserError,
    } = await authenticatedClient.auth.getUser();

    if (currentUserError || !currentUser) {
      return NextResponse.json(
        { error: "Your login session is invalid or has expired." },
        { status: 401 }
      );
    }

    const { data: currentProfile, error: currentProfileError } =
      await supabaseAdmin
        .from("user_profiles")
        .select("id, role, club_id, is_active")
        .eq("id", currentUser.id)
        .maybeSingle();

    if (currentProfileError || !currentProfile) {
      console.error(
        "Current profile lookup error:",
        currentProfileError
      );

      return NextResponse.json(
        { error: "Your user profile could not be verified." },
        { status: 403 }
      );
    }

    if (currentProfile.is_active !== true) {
      return NextResponse.json(
        { error: "Your account is inactive." },
        { status: 403 }
      );
    }

    const isSuperAdmin =
      currentProfile.role === "super_admin";

    const isClubAdmin = clubAdminRoles.includes(
      currentProfile.role
    );

    if (!isSuperAdmin && !isClubAdmin) {
      return NextResponse.json(
        { error: "You do not have permission to create users." },
        { status: 403 }
      );
    }

    let body;

try {
  body = await request.json();
} catch {
  return NextResponse.json(
    { error: "Invalid JSON request." },
    { status: 400 }
  );
}

if (!body || typeof body !== "object" || Array.isArray(body)) {
  return NextResponse.json(
    { error: "The request body must be a valid object." },
    { status: 400 }
  );
}

    for (const field of ["full_name", "email", "phone", "role"]) {
  if (body[field] != null && typeof body[field] !== "string") {
    return NextResponse.json(
      { error: `Invalid value for ${field}.` },
      { status: 400 }
    );
  }
}

const fullName = (body.full_name || "").trim();
const email = (body.email || "").trim().toLowerCase();
const phone = (body.phone || "").trim();
const role = (body.role || "").trim();

if (
  fullName.length > 150 ||
  email.length > 254 ||
  phone.length > 30 ||
  role.length > 50
) {
  return NextResponse.json(
    { error: "One or more fields exceed the maximum allowed length." },
    { status: 400 }
  );
}

const parseId = (value) => {
  if (value == null || value === "") return null;

  if (
    typeof value !== "number" &&
    (typeof value !== "string" || !/^\d+$/.test(value))
  ) {
    return NaN;
  }

  const id = Number(value);

  return Number.isSafeInteger(id) && id > 0 ? id : NaN;
};

const requestedClubId = parseId(body.club_id);
const requestedSquadId = parseId(body.squad_id);

if (Number.isNaN(requestedClubId)) {
  return NextResponse.json(
    { error: "Invalid club ID." },
    { status: 400 }
  );
}

if (Number.isNaN(requestedSquadId)) {
  return NextResponse.json(
    { error: "Invalid squad ID." },
    { status: 400 }
  );
}

    if (!fullName) {
      return NextResponse.json(
        { error: "Full name is required." },
        { status: 400 }
      );
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "A valid email address is required." },
        { status: 400 }
      );
    }

    if (!allowedRoles.includes(role)) {
      return NextResponse.json(
        { error: "The selected role is not valid." },
        { status: 400 }
      );
    }

  if (
  !isSuperAdmin &&
  ["super_admin", "club_admin", "chairman"].includes(role)
) {
  return NextResponse.json(
    {
      error:
        "Only a Super Admin can create senior administrator accounts.",
    },
    { status: 403 }
  );
}

    let clubId = requestedClubId;
    let squadId = requestedSquadId;

   if (isClubAdmin) {
  clubId = currentProfile.club_id;

  if (!clubId) {
    return NextResponse.json(
      { error: "Your account is not assigned to a club." },
      { status: 403 }
    );
  }

  const { data: assignment, error: assignmentError } =
    await supabaseAdmin
      .from("user_assignments")
      .select("id")
      .eq("user_id", currentUser.id)
      .eq("club_id", clubId)
      .eq("role", currentProfile.role)
      .is("squad_id", null)
      .limit(1)
      .maybeSingle();

  if (assignmentError || !assignment) {
    return NextResponse.json(
      { error: "Your club administrator assignment could not be verified." },
      { status: 403 }
    );
  }

  if (
    body.club_id != null &&
    body.club_id !== "" &&
    requestedClubId !== Number(clubId)
  ) {
    return NextResponse.json(
      { error: "You cannot create users for another club." },
      { status: 403 }
    );
  }
}
    if (role === "super_admin") {
      clubId = null;
      squadId = null;
    }

    if (role !== "super_admin" && !clubId) {
      return NextResponse.json(
        { error: "A club must be selected for this user." },
        { status: 400 }
      );
    }

    if (coachRoles.includes(role) && !squadId) {
      return NextResponse.json(
        { error: "Coaches must be assigned to a squad." },
        { status: 400 }
      );
    }

    if (!coachRoles.includes(role)) {
      squadId = null;
    }

    if (clubId) {
      const { data: club, error: clubError } =
        await supabaseAdmin
          .from("clubs")
          .select("id, Name, is_active")
          .eq("id", clubId)
          .maybeSingle();

      if (clubError || !club) {
        console.error("Club lookup error:", clubError);

        return NextResponse.json(
          { error: "The selected club could not be found." },
          { status: 400 }
        );
      }

      if (club.is_active !== true) {
        return NextResponse.json(
          { error: "The selected club is not active." },
          { status: 400 }
        );
      }
    }

    if (squadId) {
      const { data: squad, error: squadError } =
        await supabaseAdmin
          .from("teams")
          .select("*")
          .eq("id", squadId)
          .maybeSingle();

      if (squadError || !squad) {
        console.error("Squad lookup error:", squadError);

        return NextResponse.json(
          { error: "The selected squad could not be found." },
          { status: 400 }
        );
      }

    if (
  squad.club_id == null ||
  Number(squad.club_id) !== Number(clubId)
) {
        return NextResponse.json(
          {
            error:
              "The selected squad does not belong to this club.",
          },
          { status: 400 }
        );
      }
    }

    let page = 1;
const perPage = 100;
let existingUser = null;

while (true) {
  const { data, error } =
    await supabaseAdmin.auth.admin.listUsers({
      page,
      perPage,
    });

  if (error || !Array.isArray(data?.users)) {
    console.error("Existing user lookup error:", error);

    return NextResponse.json(
      {
        error: "Existing accounts could not be checked. Please try again.",
      },
      { status: 500 }
    );
  }

  existingUser = data.users.find(
    (user) =>
      String(user.email || "").toLowerCase() === email
  );

  if (existingUser) break;

  if (data.users.length < perPage) break;

  page++;
}

if (existingUser) {
  return NextResponse.json(
    {
      error: "A user with this email address already exists.",
    },
    { status: 409 }
  );
}

    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL ||
      "http://localhost:3000";

    const { data: inviteData, error: inviteError } =
      await supabaseAdmin.auth.admin.inviteUserByEmail(
        email,
        {
         redirectTo: `${siteUrl}/auth/callback`,
          data: {
            full_name: fullName,
            role,
            club_id: clubId,
          },
        }
      );

    if (inviteError || !inviteData?.user) {
      console.error("Supabase invite error:", inviteError);

      return NextResponse.json(
  {
    error: "The user invitation could not be created. Please try again.",
  },
  { status: 400 }
);
    }

    createdAuthUserId = inviteData.user.id;

    const { error: profileError } = await supabaseAdmin
      .from("user_profiles")
      .insert({
        id: createdAuthUserId,
        email,
        full_name: fullName,
        role,
        club_id: clubId,
        is_active: false,
        phone: phone || null,
        created_by: currentUser.id,
        updated_at: new Date().toISOString(),
      });

    if (profileError) {
      console.error(
        "User profile creation error:",
        profileError
      );

      throw new Error(
        `The login was created, but the profile could not be saved: ${profileError.message}`
      );
    }

    profileCreated = true;

    const { error: assignmentError } = await supabaseAdmin
      .from("user_assignments")
      .insert({
        user_id: createdAuthUserId,
        club_id: clubId,
        squad_id: squadId,
        role,
      });

    if (assignmentError) {
      console.error(
        "User assignment creation error:",
        assignmentError
      );

      throw new Error(
        `The profile was created, but the assignment could not be saved: ${assignmentError.message}`
      );
    }

    assignmentCreated = true;

const { data: activatedProfile, error: activationError } =
  await supabaseAdmin
    .from("user_profiles")
    .update({
      is_active: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", createdAuthUserId)
    .select("id")
    .single();

if (activationError || !activatedProfile) {
  console.error(
    "User activation error:",
    activationError
  );

  throw new Error("The user account could not be activated.");
}

    return NextResponse.json(
      {
        success: true,
        message:
          "User created and invitation email sent.",
        user: {
          id: createdAuthUserId,
          full_name: fullName,
          email,
          role,
          club_id: clubId,
          squad_id: squadId,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create user route error:", error);

   if (createdAuthUserId) {
  console.error(
    "User provisioning failed. Manual administrator review required.",
    {
      userId: createdAuthUserId,
      profileCreated,
      assignmentCreated,
    }
  );
}

    return NextResponse.json(
  {
    error: "An unexpected error occurred while creating the user. Please try again.",
  },
  { status: 500 }
);
  }
}