import { createHash } from "node:crypto";
import { getIdentity, type VerifiedIdentity } from "../../../cursor/identity";
import { newViewerId, readCookie } from "@/lib/quickTranslate/viewer";

export const MY_KARAOKE_VIEWER_COOKIE = "ami_mk_viewer";

const COOKIE_ID = /^[a-f0-9]{32}$/;

export type MyKaraokeViewer = {
  viewerKey: string;
  /** True when this request did not present the viewer cookie. */
  unbound: boolean;
  issuedCookie: string | null;
  existingCookie: string | null;
};

function identityKey(identity: VerifiedIdentity): string {
  if (identity.kind === "person" && identity.userId) return `u:${identity.userId}`;
  return `k:${identity.idp.sub}`;
}

export function myKaraokeCookieHeader(id: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${MY_KARAOKE_VIEWER_COOKIE}=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}`;
}

export function hashViewerKey(prefix: string, value: string): string {
  return createHash("sha256").update(`${prefix}:${value}`).digest("hex").slice(0, 24);
}

/**
 * Stable karaoke viewer. Signed-in id, else the HttpOnly cookie.
 * Client-supplied forwarding headers are ignored.
 */
export async function resolveMyKaraokeViewer(request: Request): Promise<MyKaraokeViewer> {
  const identity = await getIdentity(request);
  const existing = readCookie(request, MY_KARAOKE_VIEWER_COOKIE);
  const existingCookie = existing && COOKIE_ID.test(existing) ? existing : null;
  if (identity.verified) {
    return {
      viewerKey: identityKey(identity),
      unbound: false,
      issuedCookie: existingCookie ? null : newViewerId(),
      existingCookie,
    };
  }
  if (existingCookie) {
    return {
      viewerKey: `d:${existingCookie}`,
      unbound: false,
      issuedCookie: null,
      existingCookie,
    };
  }
  const issuedCookie = newViewerId();
  return {
    viewerKey: `d:${issuedCookie}`,
    unbound: true,
    issuedCookie,
    existingCookie: null,
  };
}

export function withMyKaraokeCookie<T extends Response>(response: T, viewer: MyKaraokeViewer): T {
  if (!viewer.existingCookie && viewer.issuedCookie) {
    response.headers.append("set-cookie", myKaraokeCookieHeader(viewer.issuedCookie));
  }
  return response;
}
