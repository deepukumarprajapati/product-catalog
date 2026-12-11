"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { DetailView, type EvaluationView } from "@atlas/ui";
import { CatalogShell } from "../../../../catalog-shell";
import { api } from "../../../../api";

export default function SharePage() {
  const params = useParams<{ catalogSlug: string; shareCode: string }>();
  const [evaluation, setEvaluation] = useState<EvaluationView>();
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ evaluation: EvaluationView }>(`/api/v1/shares/${params.shareCode}`)
      .then((result) => setEvaluation(result.evaluation))
      .catch((err) => setError(err.message));
  }, [params.shareCode]);

  return (
    <CatalogShell catalogSlug={params.catalogSlug}>
      <div className="panel">
        <h1>Shared configuration</h1>
        {error ? <div className="error-banner">{error}</div> : null}
        <div className="identifier">{evaluation?.identifiers?.commercial_name?.value}</div>
        <DetailView evaluation={evaluation} />
      </div>
    </CatalogShell>
  );
}
