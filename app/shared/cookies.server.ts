const fourHundredDays = 60 * 60 * 24 * 400;

function isSecure(request: Request) {
  const forwarded = request.headers.get("X-Forwarded-Proto");
  return (
    forwarded?.split(",")[0]?.trim() === "https" ||
    new URL(request.url).protocol === "https:"
  );
}

// `__Host-` pins the cookie to this exact host over HTTPS, so the community domain can never
// read or overwrite it. Plain-HTTP local development cannot use that prefix.
function hostName(request: Request, name: string) {
  return isSecure(request) ? `__Host-${name}` : name;
}

export function readHostCookie(request: Request, name: string) {
  const prefix = `${hostName(request, name)}=`;
  return request.headers
    .get("Cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length);
}

/** A cookie scripts cannot read, for this host only. An empty value deletes it. */
export function hostCookie(request: Request, name: string, value: string) {
  const age = value ? fourHundredDays : 0;
  const secure = isSecure(request) ? "; Secure" : "";
  return `${hostName(request, name)}=${value}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${secure}`;
}
