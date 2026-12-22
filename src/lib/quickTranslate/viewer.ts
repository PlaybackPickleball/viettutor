import { createHash, randomBytes } from "node:crypto";
import { getIdentity, type VerifiedIdentity } from "../../../cursor/identity";

export const TRANSLATE_VIEWER_COOKIE = "ami_qt_viewer";

export function translateClientIp(request: Request): string {
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const xf = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (xf) return xf;
  return "unknown";
}

/** Daily Google budget key that a new device cookie cannot reset. */
export function translateIpKey(request: Request): string {
  return createHash("sha256").update(`qt-ip:${translateClientIp(request)}`).digest("hex").slice(0, 24);
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [rawKey, ...rest] = part.trim().split("=");
    if (rawKey === name) {
      const value = rest.join("=").trim();
      return value || null;
    }
  }
  return null;
}

export function newViewerId(): string {
  return randomBytes(16).toString("hex");
}

export async function optionalTranslateIdentity(
  request: Request,
): Promise<VerifiedIdentity | null> {
  const identity = await getIdentity(request);
  return identity.verified ? identity : null;
}

/** Stable cache and quota key. Signed-in id, else the device cookie, else a hashed IP. */
export function translateViewerKey(
  request: Request,
  identity: VerifiedIdentity | null,
  cookieId: string | null,
): string {
  if (identity) {
    if (identity.kind === "person" && identity.userId) return `u:${identity.userId}`;
    return `k:${identity.idp.sub}`;
  }
  if (cookieId && /^[a-f0-9]{32}$/.test(cookieId)) return `d:${cookieId}`;
  const hash = createHash("sha256").update(`qt:${translateClientIp(request)}`).digest("hex").slice(0, 24);
  return `anon:${hash}`;
}

export function viewerCookieHeader(id: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${TRANSLATE_VIEWER_COOKIE}=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}`;
}
