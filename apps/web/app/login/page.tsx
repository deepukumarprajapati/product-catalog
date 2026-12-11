"use client";

import { FormEvent, useState } from "react";
import { api } from "../api";

export default function LoginPage() {
  const [email, setEmail] = useState("customer@northline.example");
  const [password, setPassword] = useState("Northline-Demo-12");
  const [message, setMessage] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      const result = await api<{ accessToken: string }>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password, tenantSlug: "northline" }),
      });
      sessionStorage.setItem("atlas_access", result.accessToken);
      setMessage("Signed in.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Sign in failed.");
    }
  }

  return (
    <form onSubmit={onSubmit} style={{ maxWidth: 420, margin: "48px auto", background: "white", padding: 24, borderRadius: 16 }}>
      <h1>Customer sign in</h1>
      <input value={email} onChange={(event) => setEmail(event.target.value)} />
      <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} style={{ marginTop: 8 }} />
      <button className="primary" type="submit" style={{ marginTop: 12 }}>Sign in</button>
      {message ? <p>{message}</p> : null}
    </form>
  );
}
