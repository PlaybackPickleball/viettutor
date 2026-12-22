"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Usage = {
  period: string;
  charactersTranslated: number;
  monthlyLimit: number;
  remainingCharacters: number;
  totalRequests: number;
  cachedTranslations: number;
  cacheHitRate: number;
  estimatedCostUsd: number;
};

export function TranslateUsageClient() {
  const [usage, setUsage] = useState<Usage | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/translate/usage", { cache: "no-store" });
        const data = (await res.json()) as { ok?: boolean; usage?: Usage; message?: string };
        if (!res.ok || !data.usage) {
          setError("This usage view is only available to the app admin.");
          return;
        }
        setUsage(data.usage);
      } catch {
        setError("Couldn’t load translation usage.");
      }
    })();
  }, []);

  return (
    <div className="studio-shell scene-wash">
      <Link href="/translate" className="text-sm font-medium text-ink/60 underline">
        Quick Translator
      </Link>
      <h1 className="mt-4 font-display text-3xl text-ink">Translation usage</h1>
      <p className="mt-1 text-sm text-ink/55">Admin only. Counts reset with the UTC billing month.</p>

      {error ? (
        <p className="mt-4 rounded-2xl bg-coral/10 px-4 py-3 text-sm text-ink" role="alert">
          {error}
        </p>
      ) : null}

      {usage ? (
        <dl className="ami-card mt-5 space-y-3 px-4 py-4 text-sm text-ink">
          <div className="flex justify-between gap-3">
            <dt>Characters translated this month</dt>
            <dd className="font-medium">{usage.charactersTranslated.toLocaleString()}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Remaining character allowance</dt>
            <dd className="font-medium">{usage.remainingCharacters.toLocaleString()}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Total translation requests</dt>
            <dd className="font-medium">{usage.totalRequests.toLocaleString()}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Cached translations</dt>
            <dd className="font-medium">{usage.cachedTranslations.toLocaleString()}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Cache hit rate</dt>
            <dd className="font-medium">{Math.round(usage.cacheHitRate * 100)}%</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Estimated API cost</dt>
            <dd className="font-medium">${usage.estimatedCostUsd.toFixed(2)}</dd>
          </div>
          <p className="text-xs text-ink/45">
            Period {usage.period}. Monthly cap {usage.monthlyLimit.toLocaleString()} characters.
            Estimate assumes $20 per million characters after a 500,000-character free allowance.
          </p>
        </dl>
      ) : null}
    </div>
  );
}
