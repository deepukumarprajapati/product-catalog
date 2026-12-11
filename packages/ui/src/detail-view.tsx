import React from "react";
import type { EvaluationView } from "./types";

export function DetailView({ evaluation }: { evaluation?: EvaluationView }) {
  const sections = evaluation?.details ?? [];
  if (!sections.length) return <p className="muted">No details are available for this product.</p>;
  return (
    <div className="detail-stack">
      {sections.map((section) => (
        <section key={section.key} className="detail-section">
          <h3>{section.label}</h3>
          <div className="spec-table">
            {section.rows.map((row) => (
              <div className="spec-row" key={`${section.key}-${row.label}`}>
                <div className="spec-label">{row.label}</div>
                <div className="spec-value">
                  {row.kind === "table" && row.table ? (
                    <table>
                      <thead>
                        <tr>
                          {Object.keys(row.table[0] ?? {}).map((column) => (
                            <th key={column}>{column}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {row.table.map((item, index) => (
                          <tr key={index}>
                            {Object.values(item).map((cell, cellIndex) => (
                              <td key={cellIndex}>{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    row.value
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
