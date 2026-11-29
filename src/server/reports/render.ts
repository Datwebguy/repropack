import { readFile } from "node:fs/promises";
import { render, formatDiagnostics, type Diagnostic } from "@hyper-elements/react";
import { renderPdf } from "@hyper-elements/react/pdf";
import { renderImage, layoutImage } from "@hyper-elements/react/image";
import { checkLayout, sniffImage } from "@hyper-elements/react/template";
import { emailClients } from "@hyper-elements/email-clients";
import { validate } from "@hyper-elements/react";
import EmailTemplate from "./templates/email.js";
import PageTemplate from "./templates/page.js";
import DocumentTemplate from "./templates/document.js";
import CanvasTemplate from "./templates/canvas.js";
import type { ReportViewModel } from "./viewModel.js";
import { canvasValues, documentValues, emailValues, pageValues } from "./toValues.js";

const fontPath = (name: string) => new URL(`../../../assets/fonts/${name}`, import.meta.url);
let fontCache: { family: string; src: Uint8Array; weight: number }[] | null = null;
async function fonts() {
  fontCache ??= await Promise.all(
    [
      ["Inter", "Inter-400.woff", 400],
      ["Inter", "Inter-600.woff", 600],
      ["Inter", "Inter-700.woff", 700],
      ["JetBrains Mono", "JetBrainsMono-400.woff", 400],
    ].map(async ([family, file, weight]) => ({ family: family as string, src: new Uint8Array(await readFile(fontPath(file as string))), weight: weight as number })),
  );
  return fontCache;
}

export class ReportError extends Error {
  constructor(
    message: string,
    public diagnostics: readonly Diagnostic[],
  ) {
    super(message);
  }
}

export interface RenderedDiagnostics {
  errors: number;
  warnings: number;
  notes: number;
  messages: string[];
}

function summarise(diagnostics: readonly Diagnostic[]): RenderedDiagnostics {
  return {
    errors: diagnostics.filter((d) => d.severity === "error").length,
    warnings: diagnostics.filter((d) => d.severity === "warning").length,
    notes: diagnostics.filter((d) => d.severity === "info").length,
    messages: diagnostics.map((d) => `${d.severity} ${d.code} ${d.path}: ${d.message}`),
  };
}

function must<T extends { valid: boolean; diagnostics: readonly Diagnostic[]; snapshots: Record<string, unknown> }>(name: string, checked: T): T {
  const errors = checked.diagnostics.filter((d) => d.severity === "error");
  if (!checked.valid || errors.length) throw new ReportError(`${name} template check failed:\n${formatDiagnostics(errors)}`, errors);
  return checked;
}

export async function renderEmailReport(vm: ReportViewModel) {
  const checked = must("Email", EmailTemplate.check(emailValues(vm) as never));
  const snapshot = (checked.snapshots as Record<string, never>).default!;
  const clientDiagnostics = validate(snapshot, { plugins: [await emailClients()] }).diagnostics;
  const { html, text, diagnostics } = await render(snapshot);
  return { html, text, checks: summarise([...checked.diagnostics, ...diagnostics, ...clientDiagnostics]), rules: checked.rules };
}

export async function renderPageReport(vm: ReportViewModel) {
  const checked = must("Page", PageTemplate.check(pageValues(vm) as never));
  const snapshot = (checked.snapshots as Record<string, never>).default!;
  const { html, diagnostics } = await render(snapshot);
  return { html, checks: summarise([...checked.diagnostics, ...diagnostics]), rules: checked.rules };
}

export async function renderDocumentReport(vm: ReportViewModel, format: "a4" | "letter" = "a4") {
  const checked = must("Document", DocumentTemplate.check(documentValues(vm) as never, { format }));
  const snapshot = (checked.snapshots as Record<string, never>)[format]!;
  const { pdf, diagnostics } = await renderPdf(snapshot, { fonts: await fonts(), date: new Date(vm.generatedAtIso) });
  return { pdf, checks: summarise([...checked.diagnostics, ...diagnostics]), rules: checked.rules };
}

export async function renderCanvasReport(vm: ReportViewModel, opts: { format?: "png" | "svg"; scale?: number } = {}) {
  const values = canvasValues(vm);
  const checked = must("Canvas", CanvasTemplate.check(values as never, { format: "card" }));
  const snapshot = (checked.snapshots as Record<string, never>).card!;
  const f = await fonts();
  // Measure first: the Canvas's required measured rules (overflow, glyphs, fitted text) must pass.
  const layout = await layoutImage(snapshot, { fonts: f, images: {}, scale: opts.scale ?? 2 });
  const measured = checkLayout(CanvasTemplate as never, checked.values as never, { format: "card", layout, files: {}, checked } as never);
  const measuredErrors = measured.diagnostics.filter((d) => d.severity === "error");
  if (measuredErrors.length) throw new ReportError(`Canvas layout check failed:\n${formatDiagnostics(measuredErrors)}`, measuredErrors);
  const { image, width, height, diagnostics } = await renderImage(snapshot, { fonts: f, images: {}, format: opts.format ?? "png", scale: opts.scale ?? 2 });
  return { image, width, height, checks: summarise([...checked.diagnostics, ...measured.diagnostics, ...diagnostics]), rules: measured.rules };
}

export { sniffImage };
