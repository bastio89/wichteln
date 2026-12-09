"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

type Fx = { snow: boolean; sound: boolean; toggleSnow: () => void; toggleSound: () => void };

const FxContext = createContext<Fx>({ snow: true, sound: true, toggleSnow: () => {}, toggleSound: () => {} });

export function FxProvider({ children }: { children: React.ReactNode }) {
  const [snow, setSnow] = useState(true);
  const [sound, setSound] = useState(true);

  useEffect(() => {
    // Einstellungen erst nach dem Laden aus dem Browser übernehmen
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSnow(localStorage.getItem("ww_snow") !== "aus");
    setSound(localStorage.getItem("ww_sound") !== "aus");
  }, []);

  const toggleSnow = useCallback(() => {
    setSnow((v) => {
      localStorage.setItem("ww_snow", v ? "aus" : "an");
      return !v;
    });
  }, []);
  const toggleSound = useCallback(() => {
    setSound((v) => {
      localStorage.setItem("ww_sound", v ? "aus" : "an");
      return !v;
    });
  }, []);

  return <FxContext.Provider value={{ snow, sound, toggleSnow, toggleSound }}>{children}</FxContext.Provider>;
}

export const useFx = () => useContext(FxContext);
