import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Command } from "cmdk";
import * as DialogP from "@radix-ui/react-dialog";
import { Activity, Boxes, FolderKanban, LogOut, Moon, Plus, Search, Sun, Bug, Radar, Plug, Settings, LayoutDashboard } from "lucide-react";
import { api, useLoad } from "../lib/api.js";
import { cn } from "../lib/utils.js";
import { Button, Kbd } from "./ui/primitives.js";
import { SeverityBadge } from "./domain.js";

function useTheme() {
  const [dark, setDark] = useState(() => {
    try {
      const v = localStorage.getItem("rp-theme");
      return v ? v === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("rp-theme", dark ? "dark" : "light");
    } catch {
      /* storage unavailable */
    }
  }, [dark]);
  return [dark, setDark] as const;
}

export function Shell({ children, onSignOut }: { children: ReactNode; onSignOut: () => void }) {
  const [dark, setDark] = useTheme();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const loc = useLocation();
  const { data: projects, reload } = useLoad<any[]>("/api/projects");
  useEffect(() => {
    void reload();
  }, [loc.pathname, reload]);
  const current = loc.pathname.match(/^\/projects\/([^/]+)/)?.[1] ?? null;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const sub = (to: string, icon: ReactNode, label: string, end = false) => (
    <NavLink end={end} to={to} className={({ isActive }) => cn("flex h-7 items-center gap-2 rounded-md px-2 text-[13px] text-muted-foreground hover:bg-muted hover:text-foreground [&_svg]:size-3.5", isActive && "bg-muted font-medium text-foreground")}>
      {icon}
      {label}
    </NavLink>
  );

  return (
    <div className="flex min-h-full">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-card focus:px-2 focus:py-1">Skip to content</a>
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r bg-card md:flex" aria-label="Primary">
        <Link to="/projects" className="flex h-12 items-center gap-2 border-b px-4">
          <span className="grid size-6 place-items-center rounded-md bg-primary text-primary-foreground"><Activity className="size-3.5" /></span>
          <span className="text-sm font-semibold tracking-tight">ReproPack</span>
        </Link>
        <div className="p-2">
          <button onClick={() => setPaletteOpen(true)} className="flex h-8 w-full items-center gap-2 rounded-md border bg-background px-2 text-[13px] text-muted-foreground hover:bg-muted cursor-pointer">
            <Search className="size-3.5" /> Search
            <span className="ml-auto flex gap-0.5"><Kbd>⌘</Kbd><Kbd>K</Kbd></span>
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-2 pb-2">
          <NavLink end to="/projects" className={({ isActive }) => cn("flex h-7 items-center gap-2 rounded-md px-2 text-[13px] text-muted-foreground hover:bg-muted hover:text-foreground", isActive && "bg-muted font-medium text-foreground")}>
            <FolderKanban className="size-3.5" /> All projects
          </NavLink>
          <div className="mb-1 mt-4 px-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Projects</div>
          {projects?.length === 0 ? <div className="px-2 text-xs text-muted-foreground">None yet</div> : null}
          {projects?.map((p) => (
            <div key={p.id}>
              <NavLink to={`/projects/${p.id}`} className={cn("flex h-7 items-center gap-2 rounded-md px-2 text-[13px] hover:bg-muted", current === p.id ? "font-medium" : "text-muted-foreground")}>
                <Boxes className="size-3.5 shrink-0" />
                <span className="truncate">{p.name}</span>
                {p.stats.openIssues ? <span className="ml-auto text-xs tabular-nums text-muted-foreground">{p.stats.openIssues}</span> : null}
              </NavLink>
              {current === p.id ? (
                <div className="mb-1 ml-3 grid gap-px border-l pl-2">
                  {sub(`/projects/${p.id}`, <LayoutDashboard />, "Overview", true)}
                  {sub(`/projects/${p.id}/issues`, <Bug />, "Issues")}
                  {sub(`/projects/${p.id}/scans`, <Radar />, "Scans")}
                  {sub(`/projects/${p.id}/integrations`, <Plug />, "Integrations")}
                  {sub(`/projects/${p.id}/settings`, <Settings />, "Settings")}
                </div>
              ) : null}
            </div>
          ))}
        </nav>
        <div className="flex items-center gap-1 border-t p-2">
          <Button variant="ghost" size="sm" onClick={() => setDark(!dark)} aria-label="Toggle dark mode">{dark ? <Sun /> : <Moon />}{dark ? "Light" : "Dark"}</Button>
          <Button variant="ghost" size="sm" className="ml-auto" onClick={async () => { await api("/api/auth/logout", { method: "POST" }); onSignOut(); }}><LogOut />Sign out</Button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 items-center gap-2 border-b bg-card px-4 md:hidden">
          <Link to="/projects" className="font-semibold">ReproPack</Link>
          <Button variant="outline" size="sm" className="ml-auto" onClick={() => setPaletteOpen(true)}><Search />Search</Button>
        </header>
        <main id="main" className="mx-auto w-full max-w-[1240px] px-4 py-6 md:px-8">{children}</main>
      </div>
      <Palette open={paletteOpen} setOpen={setPaletteOpen} projects={projects ?? []} currentProject={current} dark={dark} setDark={setDark} />
    </div>
  );
}

function Palette({ open, setOpen, projects, currentProject, dark, setDark }: { open: boolean; setOpen: (o: boolean) => void; projects: any[]; currentProject: string | null; dark: boolean; setDark: (d: boolean) => void }) {
  const nav = useNavigate();
  const [issues, setIssues] = useState<any[]>([]);
  useEffect(() => {
    if (!open) return;
    const ids = currentProject ? [currentProject] : projects.map((p) => p.id);
    Promise.all(ids.slice(0, 10).map((id) => api<any[]>(`/api/projects/${id}/issues`).catch(() => []))).then((r) => setIssues(r.flat().slice(0, 200)));
  }, [open, currentProject, projects]);
  const go = (to: string) => {
    setOpen(false);
    nav(to);
  };
  return (
    <DialogP.Root open={open} onOpenChange={setOpen}>
      <DialogP.Portal>
        <DialogP.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <DialogP.Content className="fixed left-1/2 top-[18%] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-lg border bg-card shadow-2xl">
          <DialogP.Title className="sr-only">Search</DialogP.Title>
          <Command label="Search projects, issues and actions" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-muted-foreground">
            <div className="flex items-center gap-2 border-b px-3">
              <Search className="size-4 text-muted-foreground" />
              <Command.Input autoFocus placeholder="Search projects, issues and actions…" className="h-11 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
            </div>
            <Command.List className="max-h-[360px] overflow-y-auto p-1">
              <Command.Empty className="px-3 py-6 text-center text-[13px] text-muted-foreground">No results.</Command.Empty>
              <Command.Group heading="Actions">
                <Item onSelect={() => go("/projects?new=1")}><Plus />New project</Item>
                <Item onSelect={() => { setDark(!dark); setOpen(false); }}>{dark ? <Sun /> : <Moon />}Switch to {dark ? "light" : "dark"} mode</Item>
              </Command.Group>
              {projects.length ? (
                <Command.Group heading="Projects">
                  {projects.map((p) => <Item key={p.id} value={`project ${p.name} ${p.baseUrl}`} onSelect={() => go(`/projects/${p.id}`)}><Boxes />{p.name}<span className="ml-auto truncate font-mono text-xs text-muted-foreground">{p.baseUrl}</span></Item>)}
                </Command.Group>
              ) : null}
              {issues.length ? (
                <Command.Group heading={currentProject ? "Issues in this project" : "Issues"}>
                  {issues.map((i) => <Item key={i.id} value={`${i.shortId} ${i.title} ${i.id}`} onSelect={() => go(`/issues/${i.id}`)}><SeverityBadge s={i.severity} /><span className="truncate"><span className="text-muted-foreground">{i.shortId}</span> {i.title}</span></Item>)}
                </Command.Group>
              ) : null}
            </Command.List>
          </Command>
        </DialogP.Content>
      </DialogP.Portal>
    </DialogP.Root>
  );
}
const Item = ({ children, ...p }: React.ComponentProps<typeof Command.Item>) => (
  <Command.Item className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-[13px] data-[selected=true]:bg-muted [&_svg]:size-3.5 [&_svg]:shrink-0" {...p}>
    {children}
  </Command.Item>
);
