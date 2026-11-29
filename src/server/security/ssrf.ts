import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Server-side request forgery protection. Every URL the scanner may touch is
 * validated here: scheme, port, hostname, and every address the name resolves
 * to. Enforced in the network layer (the browser route handler and the link
 * checker), never only in the UI.
 */

export const ALLOWED_PORTS = new Set([80, 443, 8080, 8443]);

export class BlockedTargetError extends Error {
  constructor(
    public code: "scheme" | "port" | "host" | "private-address" | "resolve" | "credentials" | "invalid",
    message: string,
  ) {
    super(message);
  }
}

/**
 * Never reachable, in any mode (including the development private-target mode):
 * unspecified, link-local (cloud metadata lives at 169.254.169.254 / fd00:ec2::254), multicast and reserved.
 */
export function isNeverAllowedAddress(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number) as [number, number];
    return a === 0 || (a === 169 && b === 254) || (a === 100 && b === 100) || a >= 224;
  }
  if (v === 6) {
    const x = ip.toLowerCase();
    if (x === "::") return true;
    if (x.startsWith("::ffff:")) { const t = x.slice(7); return isIP(t) === 4 ? isNeverAllowedAddress(t) : true; }
    return x.startsWith("fe8") || x.startsWith("fe9") || x.startsWith("fea") || x.startsWith("feb") || x.startsWith("ff") || x === "fd00:ec2::254";
  }
  return true;
}

/** True for loopback, private, link-local, CGNAT, multicast, reserved and cloud-metadata addresses. */
export function isPrivateAddress(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const p = ip.split(".").map(Number) as [number, number, number, number];
    const [a, b] = p;
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 0) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  if (v === 6) {
    const x = ip.toLowerCase();
    if (x === "::" || x === "::1") return true;
    if (x.startsWith("::ffff:")) {
      const tail = x.slice(7);
      if (isIP(tail) === 4) return isPrivateAddress(tail);
      return true; // hex-form mapped addresses: refuse
    }
    return x.startsWith("fc") || x.startsWith("fd") || x.startsWith("fe8") || x.startsWith("fe9") || x.startsWith("fea") || x.startsWith("feb") || x.startsWith("ff") || x.startsWith("64:ff9b") || x.startsWith("2001:db8");
  }
  return true;
}

const BLOCKED_HOSTNAMES = [/^localhost$/i, /\.localhost$/i, /\.local$/i, /\.internal$/i, /^metadata\.google\.internal$/i, /\.localdomain$/i];

export interface GuardOptions {
  /** Development/test only: permit private and loopback targets. Never enabled by default. */
  allowPrivate?: boolean;
  resolver?: (host: string) => Promise<string[]>;
}

export const defaultResolver = async (host: string): Promise<string[]> => (await lookup(host, { all: true, verbatim: true })).map((r) => r.address);

export interface ValidatedTarget {
  url: URL;
  addresses: string[];
}

/** Validates syntax, scheme, port and resolved addresses. Throws BlockedTargetError. */
export async function validateTarget(input: string, opts: GuardOptions = {}): Promise<ValidatedTarget> {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new BlockedTargetError("invalid", "Not a valid URL.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new BlockedTargetError("scheme", `Scheme ${url.protocol} is not allowed. Only http and https.`);
  if (url.username || url.password) throw new BlockedTargetError("credentials", "URLs with embedded credentials are not allowed.");
  const port = url.port ? Number(url.port) : url.protocol === "https:" ? 443 : 80;
  if (!opts.allowPrivate && !ALLOWED_PORTS.has(port)) throw new BlockedTargetError("port", `Port ${port} is not on the allowlist (${[...ALLOWED_PORTS].join(", ")}).`);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (/^(metadata\.google\.internal|metadata|instance-data)$/i.test(host)) throw new BlockedTargetError("host", `Host ${host} is a cloud metadata name.`);
  if (!opts.allowPrivate && BLOCKED_HOSTNAMES.some((r) => r.test(host))) throw new BlockedTargetError("host", `Host ${host} is an internal name.`);
  // Reject numeric forms browsers accept ("2130706433", "0x7f.1") by requiring the WHATWG-normalised hostname to be an IP or a dotted name.
  let addresses: string[];
  if (isIP(host)) addresses = [host];
  else {
    try {
      addresses = await (opts.resolver ?? defaultResolver)(host);
    } catch {
      throw new BlockedTargetError("resolve", `Could not resolve ${host}.`);
    }
    if (addresses.length === 0) throw new BlockedTargetError("resolve", `No addresses for ${host}.`);
  }
  for (const a of addresses) {
    if (isNeverAllowedAddress(a)) throw new BlockedTargetError("private-address", `${host} resolves to ${a}, a link-local, metadata, multicast or unspecified address. These are refused in every mode.`);
  }
  if (!opts.allowPrivate) {
    for (const a of addresses) {
      if (isPrivateAddress(a)) throw new BlockedTargetError("private-address", `${host} resolves to ${a}, a private, loopback, link-local or reserved address.`);
    }
  }
  return { url, addresses };
}

export function guardOptionsFromEnv(): GuardOptions {
  return { allowPrivate: process.env.REPROPACK_ALLOW_PRIVATE_TARGETS === "1" };
}
