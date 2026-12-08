"use client";

import { useEffect, useState } from "react";
import { addDaysToDateKey, buildStoreDateTime, getStoreDateKey } from "./time";

export function useStoreDateKey() {
  const [dateKey, setDateKey] = useState(() => getStoreDateKey(new Date()));

  useEffect(() => {
    let timer: number;

    function update() {
      window.clearTimeout(timer);
      const now = new Date();
      const today = getStoreDateKey(now);
      setDateKey(today);
      const midnight = Date.parse(buildStoreDateTime(addDaysToDateKey(today, 1), "00:00"));
      timer = window.setTimeout(update, midnight - now.getTime());
    }

    update();
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  return dateKey;
}
