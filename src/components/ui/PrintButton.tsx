"use client";
import { Printer } from "lucide-react";

export function PrintButton({ label = "Drucken" }: { label?: string }) {
  return (
    <button type="button" className="btn btn-primary" onClick={() => window.print()}>
      <Printer size={18} /> {label}
    </button>
  );
}
