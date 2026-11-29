// Pages whose address is itself the key to a patient's details: a payment link
// (/pay/{token}) and a receipt (/book/receipt/{session}). The code must never
// reach visit statistics. /book/success carries the same receipt code in its
// query string.

const CODED_PREFIXES = ["/pay", "/book/receipt"];

/** "/pay/abc123" → "/pay". Every other path is returned unchanged. */
export function maskPrivatePath(path: string): string {
  return CODED_PREFIXES.find((prefix) => path.startsWith(`${prefix}/`)) ?? path;
}

export function isPrivateLinkPath(path: string): boolean {
  return path === "/book/success" || maskPrivatePath(path) !== path;
}

/** For records saved before codes were removed: hide them as the admin screens read them. */
export function withMaskedPaths<T extends { path: string; referrer?: string }>(event: T): T {
  return {
    ...event,
    path: maskPrivatePath(event.path ?? ""),
    ...(event.referrer ? { referrer: maskPrivatePath(event.referrer) } : {}),
  };
}
