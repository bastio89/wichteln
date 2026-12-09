"use client";
import { useEffect } from "react";

/** Setzt das Farbthema der Gruppe für die aktuelle Seite. */
export function ThemeSetter({ theme }: { theme: string }) {
  useEffect(() => {
    document.body.dataset.theme = theme;
    return () => {
      delete document.body.dataset.theme;
    };
  }, [theme]);
  return null;
}
