import type { ReactNode } from "react";
import { AlertOctagon, ArrowDown, ArrowUp, ChevronsUpDown, CircleDashed, CircleDot, CircleCheck, CircleSlash, Eye, Link2, Lightbulb, HelpCircle, Unplug, Sigma } from "lucide-react";
import { cn, SEVERITIES } from "../lib/utils.js";
import { Badge, Skeleton, Tip } from "./ui/primitives.js";

export const SEV_BG: Record<string, string> = { critical: "bg-sev-critical", high: "bg-sev-high", medium: "bg-sev-medium", low: "bg-sev-low", info: "bg-sev-info" };
export const SEV_LABEL: Record<string, string> = { critical: "Critical", high: "High", medium: "Medium", low: "Low", info: "Info" };
const SEV_CLASS: Record<string, string> = {
  critical: "bg-sev-critical/12 text-sev-critical border-sev-critical/30",
  high: "bg-sev-high/12 text-sev-high border-sev-high/30",
  medium: "bg-sev-medium/15 text-[color-mix(in_oklch,var(--sev-medium)_75%,black)] dark:text-sev-medium border-sev-medium/35",
  low: "bg-sev-low/12 text-sev-low border-sev-low/30",
  info: "bg-sev-info/12 text-sev-info border-sev-info/30",
};
export function SeverityBadge({ s, className }: { s: string; className?: string }) {
  return (
    <span className={cn("inline-flex h-5 items-center gap-1 rounded border px-1.5 text-[11.5px] font-semibold", SEV_CLASS[s], className)}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {SEV_LABEL[s] ?? s}
    </span>
  );
}

const STATUS_ICON: Record<string, ReactNode> = {
  open: <CircleDot className="size-3.5 text-accent" />,
  investigating: <CircleDashed className="size-3.5 text-sev-medium" />,
  resolved: <CircleCheck className="size-3.5 text-ok" />,
  ignored: <CircleSlash className="size-3.5 text-muted-foreground" />,
};
export function StatusLabel({ s }: { s: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] capitalize">
      {STATUS_ICON[s]}
      {s}
    </span>
  );
}

const BASIS: Record<string, { icon: ReactNode; text: string }> = {
  observed: { icon: <Eye />, text: "Directly collected by the scanner or telemetry." },
  correlated: { icon: <Link2 />, text: "Linked by a deterministic rule (shared trace id, or same path within 120 s). Not proven causal." },
  inferred: { icon: <Sigma />, text: "A rule-based conclusion from the evidence (for example severity)." },
  suggested: { icon: <Lightbulb />, text: "A proposed investigation step. Not a confirmed cause." },
  unknown: { icon: <HelpCircle />, text: "The product does not have this information." },
  unavailable: { icon: <Unplug />, text: "The source is not connected." },
  unverified: { icon: <AlertOctagon />, text: "Not confirmed." },
};
export function BasisBadge({ b }: { b: string }) {
  const x = BASIS[b] ?? BASIS.unknown!;
  return (
    <Tip content={x.text}>
      <Badge className="uppercase tracking-wide text-[10.5px] [&_svg]:size-3 cursor-help">
        {x.icon}
        {b}
      </Badge>
    </Tip>
  );
}

/** Stacked bar of open-issue counts per severity, computed from stored issues. Renders nothing decorative when empty. */
export function SeverityBar({ counts }: { counts: Record<string, number> }) {
  const total = SEVERITIES.reduce((n, s) => n + (counts[s] ?? 0), 0);
  if (!total) return <div className="text-[13px] text-muted-foreground">No open issues.</div>;
  return (
    <div className="grid gap-2">
      <div className="flex h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label={SEVERITIES.map((s) => `${counts[s] ?? 0} ${s}`).join(", ")}>
        {SEVERITIES.map((s) => (counts[s] ? <div key={s} className={SEV_BG[s]} style={{ width: `${((counts[s] ?? 0) / total) * 100}%` }} /> : null))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-muted-foreground">
        {SEVERITIES.map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className={cn("size-2 rounded-sm", SEV_BG[s])} />
            <span className="tabular-nums text-foreground">{counts[s] ?? 0}</span> {SEV_LABEL[s]}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Empty({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      {icon ? <div className="mb-1 rounded-lg border bg-muted p-2.5 text-muted-foreground [&_svg]:size-5">{icon}</div> : null}
      <div className="text-sm font-medium">{title}</div>
      {children ? <div className="max-w-md text-[13px] text-muted-foreground">{children}</div> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-md border border-sev-critical/30 bg-sev-critical/8 px-3 py-2 text-[13px] text-sev-critical">
      {message}
    </div>
  );
}

export function LoadingRows({ rows = 6 }: { rows?: number }) {
  return (
    <div className="grid gap-2 p-4" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-7" />
      ))}
    </div>
  );
}

export function SortIcon({ dir }: { dir: false | "asc" | "desc" }) {
  return dir === "asc" ? <ArrowUp className="size-3" /> : dir === "desc" ? <ArrowDown className="size-3" /> : <ChevronsUpDown className="size-3 opacity-40" />;
}

export function PageHeader({ title, description, actions, meta }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; meta?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        {meta ? <div className="mb-1.5 flex flex-wrap items-center gap-2">{meta}</div> : null}
        <h1 className="text-xl font-semibold tracking-tight [overflow-wrap:anywhere]">{title}</h1>
        {description ? <div className="mt-1 text-[13px] text-muted-foreground">{description}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold tabular-nums">{value}</div>
      {hint ? <div className="text-xs text-muted-foreground">{hint}</div> : null}
    </div>
  );
}

export function KV({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(110px,auto)_1fr] gap-x-4 gap-y-2 text-[13px]">
      {rows.map(([k, v], i) => (
        <div key={i} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="min-w-0 [overflow-wrap:anywhere]">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
