/** crypto.randomUUID is unavailable on insecure (plain http LAN) origins */
export function v4(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
