"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { preferPlayback, sfx, unlockAudio } from "./sound";

type Fx = { snow: boolean; sound: boolean; toggleSnow: () => void; toggleSound: () => void };

const FxContext = createContext<Fx>({ snow: true, sound: true, toggleSnow: () => {}, toggleSound: () => {} });

export function FxProvider({ children }: { children: React.ReactNode }) {
  const [snow, setSnow] = useState(true);
  const [sound, setSound] = useState(true);

  useEffect(() => {
    // Einstellungen erst nach dem Laden aus dem Browser übernehmen
    const storedSound = localStorage.getItem("ww_sound");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSnow(localStorage.getItem("ww_snow") !== "aus");
    setSound(storedSound !== "aus");
    if (storedSound === "an") preferPlayback(true);

    // Audio beim ersten Tippen/Tastendruck freischalten (Safari/iOS)
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock, { capture: true, passive: true });
    window.addEventListener("keydown", unlock, { capture: true });
    return () => {
      window.removeEventListener("pointerdown", unlock, { capture: true });
      window.removeEventListener("keydown", unlock, { capture: true });
    };
  }, []);

  const toggleSnow = useCallback(() => {
    const next = !snow;
    localStorage.setItem("ww_snow", next ? "an" : "aus");
    setSnow(next);
  }, [snow]);

  const toggleSound = useCallback(() => {
    const next = !sound;
    localStorage.setItem("ww_sound", next ? "an" : "aus");
    setSound(next);
    preferPlayback(next);
    // Hörbare Rückmeldung – und weil das ein Tipp ist, wird Audio dabei gleich freigeschaltet
    if (next) sfx.ding();
  }, [sound]);

  return <FxContext.Provider value={{ snow, sound, toggleSnow, toggleSound }}>{children}</FxContext.Provider>;
}

export const useFx = () => useContext(FxContext);
