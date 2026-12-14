"use client";

import { Suspense, useCallback } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/server/trpc/client";
import { useSaveStatus } from "@/hooks/use-save-status";
import { SaveStatusBadge } from "@/components/project/save-status";
import { WizardSteps } from "@/components/project/wizard-steps";
import { VariantTabs } from "@/components/project/variant-tabs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { HelpCircle } from "lucide-react";
import {
  computeProjectReadiness,
  type ProjectStepId,
} from "@/lib/project-readiness";

function extractStep(pathname: string): ProjectStepId {
  const segments = pathname.split("/");
  return (segments[3] as ProjectStepId | undefined) ?? "info";
}

export default function ProjectLayout({ children }: { children: React.ReactNode }) {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { status, queue } = useSaveStatus();

  const projectId = params.id;
  const trpc = useTRPC();

  const { data: project, isPending, refetch } = useQuery(
    trpc.project.getById.queryOptions({ projectId })
  );

  const requested = searchParams.get("v");
  const activeVariantId = project?.variants.find(v =>
    requested == null ? v.label === "BASE" : v.id === requested
  )?.id ?? "";
  const currentStep = extractStep(pathname);

  const { data: activeVariant, error, refetch: retryVariant } = useQuery({
    ...trpc.variant.getById.queryOptions({ variantId: activeVariantId }),
    enabled: Boolean(activeVariantId),
  });

  const readiness =
    project && activeVariant
      ? computeProjectReadiness(project, activeVariant)
      : null;

  const handleVariantChange = useCallback(
    async (variantId: string) => {
      if (!(await queue.flush())) return;
      const url = new URL(window.location.href);
      url.searchParams.set("v", variantId);
      router.push(url.pathname + url.search);
    },
    [router, queue]
  );

  if (isPending) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-8 w-64" />
        </div>
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!project || error) {
    return (
      <div role="alert" className="space-y-3">
        <p>Could not load this project or scenario.</p>
        <Button onClick={() => project ? void retryVariant() : void refetch()}>Retry</Button>
      </div>
    );
  }
  if (!activeVariantId) {
    return (
      <div role="alert">
        This scenario is not part of this project.{" "}
        <Link className="underline" href={`/projects/${projectId}/info`}>Open the base case</Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Compact Workbook Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-bold tracking-tight">{project.name}</h1>
          {project.city && (
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
              {project.city}
              {project.country ? `, ${project.country}` : ""}
            </span>
          )}
          {project.canEdit && <SaveStatusBadge status={status} />}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <VariantTabs
            projectId={projectId}
            canEdit={project.canEdit}
            variants={project.variants}
            activeVariantId={activeVariantId}
            onVariantChange={handleVariantChange}
          />
          <Button
            variant="ghost"
            size="sm"
            aria-label="Manual and help"
            className="text-muted-foreground"
            render={<Link href="/help" />}
          >
            <HelpCircle className="size-4" />
            <span className="hidden sm:inline">Manual & Help</span>
          </Button>
        </div>
      </div>

      {!project.canEdit && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/40 p-3 text-sm">
          <p className="min-w-0 flex-1">
            {project.isSample
              ? "Read-only example with synthetic data for illustration."
              : "You have read-only access to this project."}
          </p>
          {currentStep !== "results" && (
            <Button size="sm" render={<Link href={`/projects/${projectId}/results?v=${encodeURIComponent(activeVariantId)}`} />}>
              View results
            </Button>
          )}
          <Link className="underline" href="/projects">My projects</Link>
        </div>
      )}
      <WizardSteps
        projectId={projectId}
        currentStep={currentStep}
        activeVariantId={activeVariantId}
        readiness={readiness}
      />

      <Suspense
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        }
      >
        {/* key forces remount on variant switch -- prevents stale data */}
        <div key={activeVariantId}>
          {!project.canEdit && currentStep !== "results" ? (
            <fieldset disabled className="min-w-0 border-0 p-0">{children}</fieldset>
          ) : children}
        </div>
      </Suspense>
    </div>
  );
}
