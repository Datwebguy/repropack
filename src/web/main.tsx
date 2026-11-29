import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, NavLink, Route, Routes, Navigate } from "react-router-dom";
import "./styles.css";
import { api, ApiError } from "./api.js";
import { Login } from "./pages/Login.js";
import { Projects } from "./pages/Projects.js";
import { ProjectLayout } from "./pages/Project.js";
import { ScanPage } from "./pages/Scan.js";
import { IssuePage } from "./pages/Issue.js";
import { ReportPage } from "./pages/Report.js";

function Shell() {
  const [auth, setAuth] = useState<"checking" | "in" | "out">("checking");
  useEffect(() => {
    api("/api/auth/me").then(() => setAuth("in"), (e) => setAuth(e instanceof ApiError && e.status === 401 ? "out" : "out"));
  }, []);
  if (auth === "checking") return <div className="empty" role="status">Loading…</div>;
  if (auth === "out") return <Login onDone={() => setAuth("in")} />;
  return (
    <div className="shell">
      <a className="skip" href="#main">Skip to content</a>
      <nav className="side" aria-label="Primary">
        <div className="brand">ReproPack <span>diagnostics</span></div>
        <NavLink to="/projects">Projects</NavLink>
        <div className="spacer" />
        <button onClick={async () => { await api("/api/auth/logout", { method: "POST" }); setAuth("out"); }}>Sign out</button>
      </nav>
      <main id="main" className="main">
        <Routes>
          <Route path="/" element={<Navigate to="/projects" replace />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:id/*" element={<ProjectLayout />} />
          <Route path="/scans/:id" element={<ScanPage />} />
          <Route path="/issues/:id" element={<IssuePage />} />
          <Route path="/reports/:id" element={<ReportPage />} />
          <Route path="*" element={<div className="empty"><b>Page not found</b></div>} />
        </Routes>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  </StrictMode>,
);
