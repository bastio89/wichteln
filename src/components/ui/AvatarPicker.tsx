"use client";
import clsx from "clsx";
import { useState } from "react";
import { AVATARS } from "@/lib/constants";

export function AvatarPicker({ name, defaultValue }: { name: string; defaultValue?: string }) {
  const [value, setValue] = useState(defaultValue ?? AVATARS[0]);
  return (
    <div>
      <input type="hidden" name={name} value={value} />
      <div className="flex flex-wrap gap-1.5">
        {AVATARS.map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => setValue(a)}
            aria-label={`Avatar ${a}`}
            aria-pressed={value === a}
            className={clsx(
              "grid h-10 w-10 place-items-center rounded-xl text-2xl transition",
              value === a ? "scale-110 bg-accent shadow" : "bg-white hover:bg-paper-2",
            )}
          >
            {a}
          </button>
        ))}
      </div>
    </div>
  );
}
