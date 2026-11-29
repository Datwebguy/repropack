import { useState } from "react";
import { api } from "../api.js";

export function Login({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="login">
      <form className="panel" onSubmit={async (e) => { e.preventDefault(); try { await api("/api/auth/login", { method: "POST", body: { password } }); onDone(); } catch (err) { setError((err as Error).message); } }}>
        <h1>ReproPack</h1>
        <label className="f">Administrator password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus autoComplete="current-password" /></label>
        {error ? <div className="err" role="alert">{error}</div> : null}
        <button className="primary" type="submit">Sign in</button>
        <div className="note">Set with REPROPACK_ADMIN_PASSWORD. In development a password is printed to the server console when none is set.</div>
      </form>
    </div>
  );
}
