import { useState } from "react";
import { Activity } from "lucide-react";
import { api } from "../lib/api.js";
import { Button, Card, Input, Label } from "../components/ui/primitives.js";
import { ErrorBox } from "../components/domain.js";

export function Login({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="grid min-h-full place-items-center bg-background p-4">
      <Card className="w-full max-w-sm p-6">
        <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); try { await api("/api/auth/login", { method: "POST", body: { password } }); onDone(); } catch (err) { setError((err as Error).message); } finally { setBusy(false); } }}>
          <div className="flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground"><Activity className="size-4" /></span>
            <div>
              <div className="font-semibold">ReproPack</div>
              <div className="text-xs text-muted-foreground">Diagnostics and engineering handoff</div>
            </div>
          </div>
          <Label>Administrator password<Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus autoComplete="current-password" /></Label>
          {error ? <ErrorBox message={error} /> : null}
          <Button type="submit" disabled={busy || !password}>{busy ? "Signing in…" : "Sign in"}</Button>
          <p className="text-xs text-muted-foreground">Set with <code className="font-mono">REPROPACK_ADMIN_PASSWORD</code>. In development a password is printed to the server console when none is set.</p>
        </form>
      </Card>
    </div>
  );
}
