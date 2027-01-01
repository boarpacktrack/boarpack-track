import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export const PASSWORD_SETUP_COOKIE = "bpt_password_setup";

export const PASSWORD_SETUP_DURATION = 15 * 60;

function sign(value) {
  const secret = process.env.PASSWORD_SETUP_SECRET;

  if (!secret || secret.length < 64) {
    throw new Error("Password setup secret is missing or invalid.");
  }

  return createHmac("sha256", secret)
    .update(value)
    .digest("hex");
}

export function createPasswordSetupToken(userId, sessionId) {
  if (!userId || !sessionId) {
    throw new Error("Invalid password setup session.");
  }

  const payload = Buffer.from(
    JSON.stringify({
      userId,
      sessionId,
      expiresAt: Date.now() + PASSWORD_SETUP_DURATION * 1000,
    })
  ).toString("base64url");

  return `${payload}.${sign(payload)}`;
}

export function verifyPasswordSetupToken(token, userId, sessionId) {
  try {
    if (!token || !userId || !sessionId) {
      return false;
    }

    const parts = token.split(".");

    if (parts.length !== 2) {
      return false;
    }

    const [payload, signature] = parts;

    const expected = Buffer.from(sign(payload), "hex");
    const received = Buffer.from(signature, "hex");

    if (expected.length !== received.length) {
      return false;
    }

    if (!timingSafeEqual(expected, received)) {
      return false;
    }

    const data = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    );

    return (
      data.userId === userId &&
      data.sessionId === sessionId &&
      Number.isFinite(data.expiresAt) &&
      data.expiresAt > Date.now()
    );
  } catch {
    return false;
  }
}

export const passwordSetupCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: PASSWORD_SETUP_DURATION,
};