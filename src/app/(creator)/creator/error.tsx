"use client";
import { RouteError } from "@/components/agency/route-error";

export default function CreatorError({ error, retry }: { error: unknown; retry: () => void }) {
  return <RouteError error={error} retry={retry} home={{ href: "/creator", label: "Înapoi la oferte" }} />;
}
