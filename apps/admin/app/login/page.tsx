"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "../api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@northline.example");
  const [password, setPassword] = useState("Northline-Demo-12");
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const result = await api<{ accessToken: string }>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password, tenantSlug: "northline" }),
      });
      sessionStorage.setItem("atlas_access", result.accessToken);
      router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    }
  }

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={onSubmit}>
        <h1>Atlas Catalog</h1>
        <p className="muted">Sign in to manage catalogs, schemas, and product data.</p>
        {error ? <div className="error-banner">{error}</div> : null}
        <label className="field">
          <span className="field-label">Email</span>
          <input value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">Password</span>
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        <button className="primary" type="submit">Sign in</button>
      </form>
    </div>
  );
}
