import { hostCookie, readHostCookie } from "../../../shared/cookies.server";
import {
  createSessionToken,
  hashSessionToken,
} from "../../../shared/request.server";

// Anonymous, one vote per browser: clearing cookies allows another vote (a product decision).
const cookie = "herald-voter";

/** This browser's voter id (a token hash), if it has voted before. */
export function readVoter(request: Request) {
  return hashSessionToken(readHostCookie(request, cookie));
}

/** The voter id for a vote, creating the browser's cookie on its first vote. */
export function voterFor(request: Request) {
  const existing = readVoter(request);
  if (existing) return { voter: existing };
  const { token, hash } = createSessionToken();
  return { voter: hash, setCookie: hostCookie(request, cookie, token) };
}
