import type { SaveStatus } from "@/components/project/save-status";

type Save = () => Promise<unknown>;

function saveMessage(reason: unknown) {
  const fallback = "The change could not be saved. Check the fields and try again.";
  if (!(reason instanceof Error) || !reason.message) return fallback;
  // tRPC represents schema validation failures as a JSON list of issues.
  if (reason.message.startsWith("[")) {
    try {
      const [issue] = JSON.parse(reason.message);
      if (typeof issue?.message !== "string" || !Array.isArray(issue.path)) return fallback;
      return (issue.path.length ? issue.path.join(" / ") + " — " : "") + issue.message;
    } catch { return fallback; }
  }
  return reason.message.length < 240 ? reason.message : fallback;
}

/** Each key carries a complete draft. New edits replace queued drafts, never writes in flight. */
export function createSaveQueue(report: (status: SaveStatus, error?: string) => void) {
  const pending = new Map<string, Save>();
  const failed = new Map<string, Save>();
  let running: Promise<boolean> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let error: string | undefined;

  function schedule(key: string, save: Save, delay = 500) {
    failed.delete(key);
    pending.set(key, save);
    report(failed.size ? "failed" : "saving", failed.size ? error : undefined);
    clearTimeout(timer);
    timer = setTimeout(flush, delay);
  }

  async function drain() {
    while (pending.size) {
      const [key, save] = pending.entries().next().value!;
      pending.delete(key);
      try {
        await save();
      } catch (reason) {
        if (!pending.has(key)) {
          failed.set(key, save);
          error = saveMessage(reason);
        }
      }
    }
    if (failed.size) report("failed", error);
    else report("saved");
    return !failed.size;
  }

  function flush(): Promise<boolean> {
    clearTimeout(timer);
    if (running) return running;
    if (!pending.size) return Promise.resolve(!failed.size);
    running = drain().finally(() => { running = undefined; });
    return running;
  }

  function retry() {
    for (const [key, save] of failed) pending.set(key, save);
    failed.clear();
    if (pending.size) report("saving");
    return flush();
  }

  return {
    schedule,
    flush,
    retry,
    hasChanges: () => Boolean(pending.size || running || failed.size),
  };
}

/** Snapshot all field edits on a row. An older response must not clear a newer draft. */
export function createRowEditor<T extends object>(
  queue: ReturnType<typeof createSaveQueue>,
  scope: string,
  show: (drafts: Record<string, Partial<T>>) => void,
) {
  const rows = new Map<string, Partial<T>>();
  return (key: string, patch: Partial<T>, persist: (draft: Partial<T>) => Promise<unknown>) => {
    const draft = { ...rows.get(key), ...patch };
    rows.set(key, draft);
    show(Object.fromEntries(rows));
    queue.schedule(scope + "-" + key, async () => {
      await persist(draft);
      if (rows.get(key) === draft) {
        rows.delete(key);
        show(Object.fromEntries(rows));
      }
    }, 450);
  };
}
