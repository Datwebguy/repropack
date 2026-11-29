import type { ReactElement } from "react";
import { Circle, Column, Divider, Heading, Line, Rect, Row, Span, Svg, Table, TableCell, TableRow, Text } from "@hyper-elements/react";
import { COLORS, FONT_MONO, SEVERITY_COLOR, SEVERITY_LABEL } from "../brand.js";

export const SOURCE_COLOR: Record<string, string> = { scanner: COLORS.accent, "frontend-sdk": "#7c3aed", "otlp-trace": "#c2410c", "otlp-log": "#8a5a00" };
export const SOURCE_NAME: Record<string, string> = { scanner: "Scanner", "frontend-sdk": "Frontend SDK", "otlp-trace": "OTel traces", "otlp-log": "OTel logs" };
const LANES = ["scanner", "frontend-sdk", "otlp-trace", "otlp-log"];

export const APP_URL = process.env.REPROPACK_PUBLIC_URL ?? "http://repropack.localhost:5173";
export const APP_HOST = new URL(APP_URL).hostname;

export const FONT_FACES = [
  { family: "Inter", src: "../../../../assets/fonts/Inter-400.woff", weight: 400 },
  { family: "Inter", src: "../../../../assets/fonts/Inter-600.woff", weight: 600 },
  { family: "Inter", src: "../../../../assets/fonts/Inter-700.woff", weight: 700 },
  { family: "JetBrains Mono", src: "../../../../assets/fonts/JetBrainsMono-400.woff", weight: 400 },
];

export const labelStyle = (print: boolean) =>
  print
    ? ({ fontSize: 8.5, fontWeight: 600, color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.6 } as const)
    : ({ fontSize: 14, fontWeight: 600, color: COLORS.muted } as const);
export const label = labelStyle(false);

/** Inline severity marker: text plus colour, never colour alone. */
export function SeverityMark({ severity, size = 12 }: { severity: string; size?: number }) {
  return (
    <Span style={{ color: "#ffffff", backgroundColor: SEVERITY_COLOR[severity] ?? COLORS.info, fontWeight: 700, fontSize: size, textTransform: "uppercase" }}>
      {" "}{SEVERITY_LABEL[severity] ?? severity}{" "}
    </Span>
  );
}

export const STATUS_LABEL: Record<string, string> = { open: "Open", investigating: "Investigating", resolved: "Resolved", ignored: "Ignored" };
export const BASIS_LABEL: Record<string, string> = {
  observed: "Observed",
  correlated: "Correlated",
  inferred: "Inferred",
  suggested: "Suggested",
  unknown: "Unknown",
  unavailable: "Unavailable",
  unverified: "Unverified",
};
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Two-column key/value table used by the Page and Document. */
export function FactTable({ rows, keyWidth = 180, pad = [6, 0], size = 14 }: { rows: [string, string][]; keyWidth?: number; pad?: [number, number]; size?: number }) {
  return (
    <Table style={{ cellPadding: pad, rowBorder: { width: 1, style: "solid", color: COLORS.rule }, width: "100%" }}>
      {rows.map(([k, v], i) => (
        <TableRow key={i}>
          <TableCell style={{ width: keyWidth, color: COLORS.muted, fontSize: size }}>{k}</TableCell>
          <TableCell style={{ fontSize: size, color: COLORS.ink }}>{v}</TableCell>
        </TableRow>
      ))}
    </Table>
  );
}

type Block = Record<string, any> & { type: string };

/** A renderable piece of a report section with an estimated print height (px at 96dpi). The Document packs atoms onto pages. */
export interface Atom {
  key: string;
  height: number;
  /** Do not leave this atom as the last item on a page. */
  keepWithNext?: boolean;
  node: ReactElement;
}

const lines = (text: string, perLine: number) => Math.max(1, Math.ceil(text.length / perLine));

/**
 * Turns one report section into atoms. The same atoms serve the Page and the
 * Document (print: smaller type, estimated heights); only density differs.
 */
export function sectionAtoms(block: Block, i: number, opts: { print?: boolean } = {}): Atom[] {
  const print = !!opts.print;
  const fs = print ? 10.5 : 15; // body
  const fsSmall = print ? 9 : 14;
  const lh = print ? 16 : 24;
  const perLine = print ? 105 : 80;
  const lab = labelStyle(print);
  const kid = `s${i}`;
  const out: Atom[] = [];
  const heading = (t: string) =>
    out.push({
      key: `${kid}-h`,
      height: print ? 34 : 36,
      keepWithNext: true,
      node: (
        <Heading key={`${kid}-h`} level={2} style={{ fontSize: print ? 13.5 : 18 }}>
          {t}
        </Heading>
      ),
    });
  const para = (key: string, t: string, style: Record<string, unknown> = {}) =>
    out.push({ key, height: lines(t, perLine) * lh + 4, node: <Text key={key} style={{ fontSize: fs, ...style }}>{t}</Text> });
  const lab_ = (key: string, t: string) => out.push({ key, height: lh + 2, keepWithNext: true, node: <Text key={key} style={{ ...lab }}>{t}</Text> });
  const empty = (key: string, t: string) => para(key, t, { color: COLORS.muted });
  const bullet = (key: string, t: string, ordered?: number) =>
    out.push({
      key,
      height: lines(t, perLine - 8) * lh + 4,
      node: (
        <Row key={key} style={{ gap: 8, alignItems: "start" }}>
          <Text style={{ fontSize: fs, color: COLORS.muted, width: ordered ? 22 : 12 }}>{ordered ? `${ordered}.` : "•"}</Text>
          <Text style={{ fontSize: fs, flex: 1 }}>{t}</Text>
        </Row>
      ),
    });
  const bullets = (prefix: string, items: string[], emptyText: string) => {
    if (items.length === 0) empty(`${prefix}-empty`, emptyText);
    items.forEach((t, j) => bullet(`${prefix}-${j}`, t));
  };

  switch (block.type) {
    case "observed":
      heading("Observed and expected behaviour");
      lab_(`${kid}-l1`, print ? "Observed" : "Observed");
      para(`${kid}-o`, block.observed);
      lab_(`${kid}-l2`, "Expected");
      para(`${kid}-e`, block.expected);
      break;
    case "evidence":
      heading(`Evidence (${block.items.length})`);
      if (block.items.length === 0) empty(`${kid}-none`, "No evidence items are attached to this issue.");
      block.items.forEach((e: Record<string, any>, j: number) =>
        out.push({
          key: `${kid}-e${j}`,
          height: 22 + lh * (1 + lines(`${e.id} ${e.kind} ${e.source} ${e.capturedAt} ${e.redaction}`, perLine) + lines(e.location, perLine) + lines(e.detail, perLine)) + 6,
          node: (
            <Column key={`${kid}-e${j}`} style={{ apply: ["panel"], gap: 3, padding: [8, 10] }}>
              <Text style={{ fontSize: fs, fontWeight: 600, color: COLORS.ink }}>{e.label}</Text>
              <Text style={{ fontSize: fsSmall, color: COLORS.muted }}>
                {e.id} · {e.kind} · source: {e.source} · captured {e.capturedAt} · redaction: {e.redaction}
              </Text>
              <Text style={{ fontSize: fsSmall, fontFamily: FONT_MONO }}>{e.location}</Text>
              <Text style={{ fontSize: fsSmall }}>{e.detail}</Text>
            </Column>
          ),
        }),
      );
      break;
    case "timeline":
      heading("Timeline");
      if (block.items.length === 0) empty(`${kid}-none`, "No timestamped events.");
      block.items.forEach((t: Record<string, any>, j: number) =>
        out.push({
          key: `${kid}-t${j}`,
          height: lines(t.label + t.source, perLine - 40) * lh + 6,
          node: (
            <Row key={`${kid}-t${j}`} style={{ gap: 10, alignItems: "start", padding: [3, 0], border: { bottom: `1px solid ${COLORS.rule}` } }}>
              <Text style={{ fontSize: fsSmall, fontFamily: FONT_MONO, width: print ? 112 : 150 }}>{t.at}</Text>
              <Text style={{ fontSize: fs, flex: 1 }}>
                {t.label} <Span style={{ color: COLORS.muted }}>({t.source})</Span>
              </Text>
              <Text style={{ fontSize: fsSmall, width: 78, color: COLORS.muted }}>{BASIS_LABEL[t.basis ?? ""] ?? t.basis}</Text>
            </Row>
          ),
        }),
      );
      break;
    case "reproduction":
      heading("Reproduction");
      para(`${kid}-note`, block.note, { color: block.state === "captured" ? COLORS.ink : COLORS.muted });
      block.steps.forEach((t: string, j: number) => bullet(`${kid}-st${j}`, t, j + 1));
      break;
    case "gaps":
      heading("Missing information");
      bullets(`${kid}-g`, block.items, "No gaps were recorded.");
      break;
    case "suggestions":
      heading("Suggested investigation");
      para(`${kid}-disc`, "These are suggestions. None is a confirmed cause.", { color: COLORS.muted, fontSize: fsSmall });
      bullets(`${kid}-sg`, block.items, "No suggestions were generated.");
      break;
    case "related":
      heading("Related findings");
      if (block.items.length === 0) empty(`${kid}-none`, "No related findings were linked.");
      block.items.forEach((r: Record<string, any>, j: number) =>
        out.push({
          key: `${kid}-r${j}`,
          height: lh * (lines(`${r.shortId} ${r.title}`, perLine) + lines(`${r.relation} ${r.reason}`, perLine)) + 6,
          node: (
            <Column key={`${kid}-r${j}`} style={{ gap: 2 }}>
              <Text style={{ fontSize: fs, fontWeight: 600, color: COLORS.ink }}>
                {r.shortId} · {r.title}
              </Text>
              <Text style={{ fontSize: fsSmall, color: COLORS.muted }}>
                {r.relation}: {r.reason}
              </Text>
            </Column>
          ),
        }),
      );
      break;
    case "assessment":
      heading("How severity and confidence were assigned");
      lab_(`${kid}-ls`, "Severity factors");
      bullets(`${kid}-sf`, block.severity, "None recorded.");
      lab_(`${kid}-lc`, "Confidence factors");
      bullets(`${kid}-cf`, block.confidence, "None recorded.");
      lab_(`${kid}-lg`, "Grouping");
      para(`${kid}-gr`, block.grouping);
      break;
    case "provenance":
      heading("Sources and limitations");
      lab_(`${kid}-lso`, "Sources");
      bullets(`${kid}-so`, block.sources, "None recorded.");
      lab_(`${kid}-lli`, "Limitations");
      bullets(`${kid}-li`, block.limitations, "None recorded.");
      break;
  }
  return out;
}

/** Packs atoms onto pages of `capacity` px. A heading or label never ends a page. */
export function paginate(atoms: Atom[], firstPageUsed: number, capacity: number): Atom[][] {
  const pages: Atom[][] = [[]];
  let used = firstPageUsed;
  atoms.forEach((a, idx) => {
    // Look ahead: a keepWithNext run must fit together with the atom that follows it.
    let need = a.height;
    let j = idx;
    let cur = a;
    while (cur.keepWithNext && atoms[j + 1]) {
      j += 1;
      cur = atoms[j]!;
      need += cur.height;
      if (!cur.keepWithNext) break;
    }
    if (used + need > capacity && pages[pages.length - 1]!.length > 0 && !(atoms[idx - 1]?.keepWithNext)) {
      pages.push([]);
      used = 0;
    }
    pages[pages.length - 1]!.push(a);
    used += a.height + 10;
  });
  return pages;
}

export function Rule() {
  return <Divider style={{ borderTop: `1px solid ${COLORS.rule}` }} />;
}

/**
 * Activity strip: every source event of the issue placed on its observed time span, one lane per
 * source. Drawn with Svg shapes, so the Page, the PDF and the image show the same vectors.
 * Lanes with no events stay empty: an unconnected source is shown as having nothing, not hidden.
 */
export function ActivityStrip({ marks, from, to, width, fontSize = 12, labelWidth = 110 }: { marks: { position: number; source: string }[]; from: string; to: string; width: number; fontSize?: number; labelWidth?: number }) {
  const laneH = Math.round(fontSize * 1.9);
  const h = laneH * LANES.length;
  const svgW = width - labelWidth - 12;
  const pad = 8;
  const x = (p: number) => pad + p * (svgW - pad * 2);
  const count = (src: string) => marks.filter((m) => m.source === src).length;
  return (
    <Column style={{ gap: 4 }}>
      <Row stackOnMobile={false} style={{ gap: 12, alignItems: "start" }}>
        <Column style={{ width: labelWidth, gap: 0 }}>
          {LANES.map((l) => (
            <Text key={l} style={{ fontSize, lineHeight: `${laneH}px`, color: count(l) ? COLORS.ink : COLORS.muted }}>
              {`${SOURCE_NAME[l]} · ${count(l)}`}
            </Text>
          ))}
        </Column>
        <Svg width={svgW} height={h} title={`${marks.length} source events between ${from} and ${to}`} style={{ flex: "none" }}>
          {LANES.map((l, i) => (
            <Rect key={`lane-${l}`} x={0} y={i * laneH + 2} width={svgW} height={laneH - 4} rx={3} style={{ fill: i % 2 ? "#ffffff" : COLORS.panel }} />
          ))}
          {LANES.map((l, i) => (
            <Line key={`axis-${l}`} x1={pad} y1={i * laneH + laneH / 2} x2={svgW - pad} y2={i * laneH + laneH / 2} style={{ stroke: COLORS.rule, strokeWidth: 1 }} />
          ))}
          {marks.map((m, j) => {
            const lane = Math.max(0, LANES.indexOf(m.source));
            return <Circle key={j} cx={x(m.position)} cy={lane * laneH + laneH / 2} r={Math.max(3, laneH * 0.22)} style={{ fill: SOURCE_COLOR[m.source] ?? COLORS.muted, opacity: 0.85 }} />;
          })}
        </Svg>
      </Row>
      <Row stackOnMobile={false} style={{ gap: 12 }}>
        <Column style={{ width: labelWidth }}><Text style={{ fontSize: fontSize - 1, color: COLORS.muted }}>Observed span</Text></Column>
        <Row stackOnMobile={false} style={{ justifyContent: "space-between" }}>
          <Text style={{ fontSize: fontSize - 1, color: COLORS.muted, fontFamily: FONT_MONO }}>{from}</Text>
          <Text style={{ fontSize: fontSize - 1, color: COLORS.muted, fontFamily: FONT_MONO, textAlign: "right" }}>{to}</Text>
        </Row>
      </Row>
    </Column>
  );
}

/** Five-step severity scale with the issue's level filled; label text accompanies the colour. */
export function SeverityScale({ severity, width, height = 10, fontSize = 12, compact = false }: { severity: string; width: number; height?: number; fontSize?: number; compact?: boolean }) {
  const order = ["info", "low", "medium", "high", "critical"];
  const idx = order.indexOf(severity);
  const gap = 4;
  const seg = (width - gap * 4) / 5;
  return (
    <Column style={{ gap: 4 }}>
      <Svg width={width} height={height} title={`Severity ${severity}, ${idx + 1} of 5`}>
        {order.map((s, i) => (
          <Rect key={s} x={i * (seg + gap)} y={0} width={seg} height={height} rx={2} style={{ fill: i <= idx ? SEVERITY_COLOR[severity] ?? COLORS.info : COLORS.rule, opacity: i === idx ? 1 : i < idx ? 0.45 : 1 }} />
        ))}
      </Svg>
      {compact ? (
        <Text style={{ fontSize, color: COLORS.ink }}>
          <Span style={{ fontWeight: 700 }}>{SEVERITY_LABEL[severity]}</Span> <Span style={{ color: COLORS.muted }}>({idx + 1} of 5: Informational to Critical)</Span>
        </Text>
      ) : (
      <Row stackOnMobile={false} style={{ justifyContent: "space-between" }}>
        {order.map((s) => (
          <Text key={s} style={{ fontSize: fontSize - 1, color: s === severity ? COLORS.ink : COLORS.muted, fontWeight: s === severity ? 700 : 400, textAlign: "center" }}>{SEVERITY_LABEL[s]}</Text>
        ))}
      </Row>
      )}
    </Column>
  );
}
