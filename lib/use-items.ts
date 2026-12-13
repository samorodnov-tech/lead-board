"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const base = process.env.NEXT_PUBLIC_BASE_PATH || "";

export function useItems<T>(english: boolean) {
  const [items, setItems] = useState<T[]>([]);
  const [pending, setPending] = useState(true);
  const [error, setError] = useState("");
  const busy = useRef(false);

  const sync = useCallback(async (body?: object) => {
    if (busy.current) return false;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const response = await fetch(base + "/api/items", body ? {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      } : { cache: "no-store" });
      if (!response.ok) {
        const messages: Record<number, string> = {
          400: english ? "Check the form fields." : "Проверьте поля формы.",
          403: english ? "Reload to start a session." : "Обновите страницу для начала сессии.",
          409: english ? "Duplicate or outdated entry. Refresh the list." : "Запись уже существует или была изменена. Обновите список.",
          413: english ? "Input is too large." : "Слишком большой объём данных.",
        };
        if (!messages[response.status]) throw new Error();
        setError(messages[response.status]);
        return false;
      }
      setItems(await response.json());
      return true;
    } catch {
      setError(english ? "Connection failed. Refresh to check the latest data." : "Ошибка соединения. Обновите список, чтобы проверить данные.");
      return false;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }, [english]);

  useEffect(() => {
    const timer = setTimeout(() => void sync(), 0);
    return () => clearTimeout(timer);
  }, [sync]);

  return { items, pending, error, sync };
}
