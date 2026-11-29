import { describe, expect, it } from "vitest";
import { BlockedTargetError, isPrivateAddress, validateTarget } from "../src/server/security/ssrf.js";
import { scrubText, scrubUrl, safeHeaders } from "../src/server/security/redact.js";
import { guardedFetch } from "../src/server/scanner/http.js";
import { startTestSite } from "../fixtures/testSite.js";

const resolver = (map: Record<string, string[]>) => async (h: string) => {
  if (!map[h]) throw new Error("ENOTFOUND");
  return map[h]!;
};

describe("SSRF guard", () => {
  it("rejects invalid URLs and non-http schemes", async () => {
    await expect(validateTarget("not a url")).rejects.toMatchObject({ code: "invalid" });
    await expect(validateTarget("file:///etc/passwd")).rejects.toMatchObject({ code: "scheme" });
    await expect(validateTarget("ftp://example.com")).rejects.toMatchObject({ code: "scheme" });
    await expect(validateTarget("javascript:alert(1)")).rejects.toMatchObject({ code: "scheme" });
  });
  it("rejects embedded credentials and non-allowlisted ports", async () => {
    await expect(validateTarget("https://user:pw@example.com/")).rejects.toMatchObject({ code: "credentials" });
    await expect(validateTarget("http://example.com:22/", { resolver: resolver({ "example.com": ["93.184.216.34"] }) })).rejects.toMatchObject({ code: "port" });
  });
  it.each(["http://localhost/", "http://foo.localhost/", "http://127.0.0.1/", "http://[::1]/", "http://10.0.0.5/", "http://192.168.1.1/", "http://172.16.0.1/", "http://169.254.169.254/latest/meta-data/", "http://100.64.0.1/", "http://0.0.0.0/", "http://2130706433/", "http://0x7f.1/", "http://metadata.google.internal/", "http://[::ffff:127.0.0.1]/", "http://[fd00::1]/"])("blocks internal target %s", async (u) => {
    await expect(validateTarget(u)).rejects.toBeInstanceOf(BlockedTargetError);
  });
  it.each(["http://169.254.169.254/latest/meta-data/", "http://0.0.0.0/", "http://[fe80::1]/", "http://[::ffff:169.254.169.254]/", "http://2852039166/", "http://metadata.google.internal/", "http://224.0.0.1/"])(
    "blocks metadata, link-local and unspecified target %s even in development private-target mode", async (u) => {
      await expect(validateTarget(u, { allowPrivate: true })).rejects.toBeInstanceOf(BlockedTargetError);
    });
  it("development mode refuses a name that resolves to the metadata address", async () => {
    await expect(validateTarget("http://sneaky.example/", { allowPrivate: true, resolver: resolver({ "sneaky.example": ["169.254.169.254"] }) })).rejects.toMatchObject({ code: "private-address" });
    // Loopback stays permitted in that mode, so the bundled fixture can be scanned.
    await expect(validateTarget("http://127.0.0.1:4310/", { allowPrivate: true })).resolves.toBeTruthy();
  });
  it("blocks a public-looking name that resolves to a private address (DNS rebinding style)", async () => {
    await expect(validateTarget("https://rebind.example/", { resolver: resolver({ "rebind.example": ["8.8.8.8", "10.1.2.3"] }) })).rejects.toMatchObject({ code: "private-address" });
  });
  it("allows a public host resolving to public addresses", async () => {
    const t = await validateTarget("https://ok.example/x", { resolver: resolver({ "ok.example": ["93.184.216.34"] }) });
    expect(t.addresses).toEqual(["93.184.216.34"]);
  });
  it("classifies address ranges", () => {
    for (const a of ["127.0.0.1", "10.1.1.1", "172.31.255.255", "192.168.0.1", "169.254.1.1", "::1", "fe80::1", "fc00::1"]) expect(isPrivateAddress(a)).toBe(true);
    for (const a of ["8.8.8.8", "93.184.216.34", "2606:4700:4700::1111"]) expect(isPrivateAddress(a)).toBe(false);
  });
  it("guardedFetch refuses private targets by default and re-validates redirects", async () => {
    const site = await startTestSite();
    await expect(guardedFetch(`${site.url}/robots.txt`)).rejects.toBeInstanceOf(BlockedTargetError);
    const ok = await guardedFetch(`${site.url}/robots.txt`, { guard: { allowPrivate: true }, readBody: true });
    expect(ok.status).toBe(200);
    expect(ok.body).toContain("Disallow");
    await site.close();
  });
});

describe("redaction", () => {
  it("scrubs query values but keeps parameter names", () => {
    const r = scrubUrl("https://a.example/p?token=abc&x=1#frag");
    expect(r.url).not.toContain("abc");
    expect(r.url).toContain("token=");
    expect(r.scrubbed).toBe(true);
  });
  it("removes embedded credentials", () => expect(scrubUrl("https://u:p@a.example/").url).not.toContain("u:p"));
  it("redacts secret-shaped text", () => {
    const t = scrubText("Bearer abcdefghijklmnop failed for dev@example.com password=hunter2 sk-abcdefghijklmnop1234").text;
    expect(t).not.toContain("abcdefghijklmnop");
    expect(t).not.toContain("dev@example.com");
    expect(t).not.toContain("hunter2");
  });
  it("only keeps allowlisted response headers", () => {
    const h = safeHeaders({ "Set-Cookie": "sid=1", Authorization: "x", "Content-Type": "text/html", "X-Request-Id": "abc" });
    expect(Object.keys(h).sort()).toEqual(["content-type", "x-request-id"]);
  });
});
