import { useCallback, useEffect, useRef, useState } from "react";

export type AutosaveStatus = "idle" | "saving" | "saved" | "error";

/**
 * 表单自动保存：值变化后延迟调用 save，跟踪「正在保存 / 已保存 / 失败」。
 * 卸载时尝试 flush 未落盘的更改。save 必须用 useCallback 保持引用稳定。
 */
export function useAutosave<T>(
  value: T,
  save: (value: T) => Promise<void>,
  delay = 800
): { status: AutosaveStatus; error?: string; flush: () => Promise<void> } {
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const [error, setError] = useState<string | undefined>(undefined);
  const valueRef = useRef(value);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  valueRef.current = value;

  const runSave = useCallback(async () => {
    if (savingRef.current || !dirtyRef.current) {
      return;
    }
    savingRef.current = true;
    dirtyRef.current = false;
    setStatus("saving");
    try {
      await save(valueRef.current);
      setStatus("saved");
      setError(undefined);
    } catch (e) {
      dirtyRef.current = true; // 保留脏标记，下次变更或 flush 时重试
      setStatus("error");
      setError(e instanceof Error ? e.message : "保存失败");
    } finally {
      savingRef.current = false;
    }
  }, [save]);

  useEffect(() => {
    dirtyRef.current = true;
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      void runSave();
    }, delay);
    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, [value, delay, runSave]);

  // 卸载前 flush 未保存更改
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
      void runSave();
    };
  }, []);

  const flush = useCallback(async () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    await runSave();
  }, [runSave]);

  return { status, error, flush };
}
