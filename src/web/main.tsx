import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import "./styles.css";
import { api } from "./lib/api.js";
import { TooltipProvider } from "./components/ui/primitives.js";
import { Shell } from "./components/shell.js";
import { Login } from "./pages/Login.js";
import { Projects } from "./pages/Projects.js";
import { ProjectLayout } from "./pages/Project.js";
import { ScanPage } from "./pages/Scan.js";
import { IssuePage } from "./pages/Issue.js";
import { ReportPage } from "./pages/Report.js";
import { Empty } from "./components/domain.js";

try {
  const t = localStorage.getItem("rp-theme");
  if (t ? t === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches) document.documentElement.classList.add("dark");
} catch {
  /* ignore */
}

function App() {
  const [auth, setAuth] = useState<"checking" | "in" | "out">("checking");
  useEffect(() => {
    api("/api/auth/me").then(() => setAuth("in"), () => setAuth("out"));
  }, []);
  if (auth === "checking") return null;
  if (auth === "out") return <Login onDone={() => setAuth("in")} />;
  return (
    <Shell onSignOut={() => setAuth("out")}>
      <Routes>
        <Route path="/" element={<Navigate to="/projects" replace />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/projects/:id/*" element={<ProjectLayout />} />
        <Route path="/scans/:id" element={<ScanPage />} />
        <Route path="/issues/:id" element={<IssuePage />} />
        <Route path="/reports/:id" element={<ReportPage />} />
        <Route path="*" element={<Empty title="Page not found" />} />
      </Routes>
    </Shell>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <TooltipProvider>
        <App />
        <Toaster richColors closeButton position="bottom-right" />
      </TooltipProvider>
    </BrowserRouter>
  </StrictMode>,
);
