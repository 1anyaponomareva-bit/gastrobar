"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { usePathname } from "next/navigation";
import type { Bonus } from "@/services/bonusService";
import { BonusShowScreen } from "@/components/BonusShowScreen";
import { isPosterTestPath } from "@/lib/posterTestRoutes";

type BonusScreenContextValue = {
  openBonusScreen: (bonus: Bonus) => void;
  closeBonusScreen: () => void;
  bonus: Bonus | null;
};

const BonusScreenContext = createContext<BonusScreenContextValue | null>(null);

export function BonusScreenProvider({ children }: { children: React.ReactNode }) {
  const [bonus, setBonus] = useState<Bonus | null>(null);

  const openBonusScreen = useCallback((b: Bonus) => setBonus(b), []);
  const closeBonusScreen = useCallback(() => setBonus(null), []);

  return (
    <BonusScreenContext.Provider value={{ openBonusScreen, closeBonusScreen, bonus }}>
      {children}
    </BonusScreenContext.Provider>
  );
}

export function BonusShowScreenHost() {
  const ctx = useContext(BonusScreenContext);
  if (!ctx?.bonus) return null;
  return <BonusShowScreen bonus={ctx.bonus} onClose={ctx.closeBonusScreen} />;
}

/** Guest pages render the overlay inside the wheel storage-key provider. */
export function RootBonusShowScreenHost() {
  const pathname = usePathname();
  if (isPosterTestPath(pathname ?? "")) return null;
  return <BonusShowScreenHost />;
}

export function useBonusScreen() {
  const ctx = useContext(BonusScreenContext);
  if (!ctx) throw new Error("useBonusScreen must be used within BonusScreenProvider");
  return ctx;
}
