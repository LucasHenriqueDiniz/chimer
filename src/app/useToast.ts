import { useCallback, useEffect, useState } from "react";

export interface ToastMessage {
  id: number;
  title: string;
  text?: string;
  bad?: boolean;
  action?: { label: string; run: () => void };
}

/** Long enough to read two lines and still reach the button. */
const ON_SCREEN_MS = 9000;

let lastId = 0;

export function useToast() {
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const say = useCallback((message: Omit<ToastMessage, "id">) => {
    lastId += 1;
    setToast({ ...message, id: lastId });
  }, []);
  const closeToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(closeToast, ON_SCREEN_MS);
    return () => clearTimeout(timer);
  }, [toast, closeToast]);

  return { toast, say, closeToast };
}
