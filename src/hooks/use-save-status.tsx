"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { SaveStatus } from "@/components/project/save-status";
import { createSaveQueue } from "./save-queue";

interface SaveStatusContextValue {
  status: SaveStatus;
  queue: ReturnType<typeof createSaveQueue>;
}

const SaveStatusContext = createContext<SaveStatusContextValue | null>(null);

export function SaveStatusProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [message, setMessage] = useState<string>();
  const [queue] = useState(() => createSaveQueue((next, error) => {
    setStatus(next);
    setMessage(error);
  }));

  useEffect(() => {
    if (status !== "saved") return;
    const timer = setTimeout(() => setStatus("idle"), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  useEffect(() => {
    function beforeUnload(event: BeforeUnloadEvent) {
      if (!queue.hasChanges()) return;
      event.preventDefault();
      event.returnValue = true;
    }
    // Include links in the sidebar and the form footers as well as wizard tabs.
    async function beforeLink(event: MouseEvent) {
      if (!queue.hasChanges() || event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.target || link.hasAttribute("download")
          || link.origin !== location.origin) return;
      event.preventDefault();
      const href = link.pathname + link.search + link.hash;
      if (await queue.flush()) router.push(href);
    }
    const flush = () => { void queue.flush(); };
    document.addEventListener("click", beforeLink, true);
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("popstate", flush);
    return () => {
      document.removeEventListener("click", beforeLink, true);
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("popstate", flush);
      flush();
    };
  }, [queue, router]);

  return (
    <SaveStatusContext.Provider value={{ status, queue }}>
      {status === "failed" && (
        <div role="alert" className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-xl rounded-lg border border-destructive bg-background p-3 text-sm shadow-lg">
          <strong>Changes not saved.</strong> {message}
          <button type="button" className="ml-2 underline" onClick={() => void queue.retry()}>
            Retry save
          </button>
        </div>
      )}
      {children}
    </SaveStatusContext.Provider>
  );
}

export function useSaveStatus() {
  const value = useContext(SaveStatusContext);
  if (!value) throw new Error("Missing SaveStatusProvider");
  return value;
}
