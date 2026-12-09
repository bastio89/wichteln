"use client";
import { Snowflake, Volume2, VolumeX } from "lucide-react";
import { useFx } from "./FxProvider";

export function FxToggles() {
  const { snow, sound, toggleSnow, toggleSound } = useFx();
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={toggleSnow}
        className="btn btn-ghost-dark btn-sm !px-2.5"
        aria-label={snow ? "Schneefall ausschalten" : "Schneefall einschalten"}
        title={snow ? "Schneefall aus" : "Schneefall an"}
      >
        <Snowflake size={18} className={snow ? "" : "opacity-40"} />
      </button>
      <button
        type="button"
        onClick={toggleSound}
        className="btn btn-ghost-dark btn-sm !px-2.5"
        aria-label={sound ? "Soundeffekte ausschalten" : "Soundeffekte einschalten"}
        title={sound ? "Soundeffekte an – zum Ausschalten tippen" : "Soundeffekte aus – zum Einschalten tippen"}
      >
        {sound ? <Volume2 size={18} /> : <VolumeX size={18} className="opacity-60" />}
      </button>
    </div>
  );
}
