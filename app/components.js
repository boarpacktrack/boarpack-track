"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import AccountControls from "./AccountControls";

function useSquadLink(selectedClubId, selectedTeamId) {
  const searchParams = useSearchParams();

  const clubId =
    selectedClubId ?? searchParams.get("club_id");

  const teamId =
    selectedTeamId ?? searchParams.get("team_id");

  return (path) => {
    if (!clubId || !teamId) {
      return path === "/players" ? "/dashboard" : path;
    }

    const params = new URLSearchParams({
      club_id: String(clubId),
      team_id: String(teamId),
    });

    return `${path}?${params.toString()}`;
  };
}

function HeaderContent({ active, clubId, teamId }) {
  const squadLink = useSquadLink(clubId, teamId);

  const items = [
    ["/", "Dashboard"],
    [squadLink("/players"), "Players"],
    [squadLink("/training"), "Training"],
    [squadLink("/match-day"), "Match Day"],
  ];

  return (
    <header>
      <div className="brand">
        <img
          src="/boarpack-logo.png"
          alt="Boar Pack Track"
          className="boar"
        />

        <div>
          <h1>
            BOARPACK <span className="gold">TRACK</span>
          </h1>

          <div className="tag">
            Built by coaches · For coaches
          </div>
        </div>
      </div>

      <nav className="nav">
        {items.map(([href, label]) => (
          <a
            key={label}
            className={active === label ? "active" : ""}
            href={href}
          >
            {label}
          </a>
        ))}
      </nav>

      <AccountControls />
    </header>
  );
}

export function Header({ active, clubId, teamId }) {
  return (
    <Suspense fallback={null}>
      <HeaderContent
        active={active}
        clubId={clubId}
        teamId={teamId}
      />
    </Suspense>
  );
}

function FooterNavContent({ clubId, teamId }) {
  const squadLink = useSquadLink(clubId, teamId);

  return (
    <nav className="footerNav">
      <a href="/">
        <b>🏠</b>Home
      </a>

      <a href={squadLink("/players")}>
        <b>👥</b>Players
      </a>

      <a href={squadLink("/training")}>
        <b>✅</b>Training
      </a>

      <a href={squadLink("/match-day")}>
        <b>🏉</b>Match
      </a>
    </nav>
  );
}

export function FooterNav({ clubId, teamId }) {
  return (
    <Suspense fallback={null}>
      <FooterNavContent
        clubId={clubId}
        teamId={teamId}
      />
    </Suspense>
  );
}