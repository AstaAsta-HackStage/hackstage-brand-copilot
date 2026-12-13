"use client";
import { RouteError } from "@/components/agency/route-error";

export default function AgencyError({ error, retry }: { error: unknown; retry: () => void }) {
  return <RouteError error={error} retry={retry} home={{ href: "/agency", label: "Înapoi la campanii" }} />;
}
