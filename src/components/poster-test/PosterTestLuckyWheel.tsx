"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, animate } from "framer-motion";
import { LUCKY_WHEEL_SECTORS } from "@/lib/poster-test-auth/luckyWheelConfig";
import {
  luckyWheelLandingRotation,
  luckyWheelResolveSegmentIndex,
  luckyWheelSegmentIndexAtPointer,
} from "@/lib/poster-test-auth/luckyWheelEngine";
import { useTranslation } from "@/lib/useTranslation";

const SIZE = 320;
const CX = 160;
const CY = 160;
const RIM = 154;
const INNER = 138;
const RED = "#8E1520";
const CREAM = "#F3E6D0";
const GOLD = "#C9A24A";
const TEXT_ON_RED = "#F6EBD8";
const TEXT_ON_CREAM = "#6B1A24";

function wedgePath(index: number): string {
  const start = -90 - 22.5 + index * 45;
  const end = start + 45;
  const sr = (start * Math.PI) / 180;
  const er = (end * Math.PI) / 180;
  const x1 = CX + INNER * Math.cos(sr);
  const y1 = CY + INNER * Math.sin(sr);
  const x2 = CX + INNER * Math.cos(er);
  const y2 = CY + INNER * Math.sin(er);
  return `M ${CX} ${CY} L ${x1} ${y1} A ${INNER} ${INNER} 0 0 1 ${x2} ${y2} Z`;
}

function labelLines(text: string): string[] {
  if (text.includes("\n")) return text.split("\n");
  if (text.length > 14) {
    const mid = Math.ceil(text.length / 2);
    const space = text.lastIndexOf(" ", mid + 2);
    if (space > 3) return [text.slice(0, space), text.slice(space + 1)];
  }
  return [text];
}

type Props = {
  spinSession: { id: number; segmentIndex: number; segmentId?: string } | null;
  spinActive: boolean;
  onSpinComplete: () => void;
  onSpinClick: () => void;
  allowedToSpin: boolean;
  isSpinning: boolean;
};

export function PosterTestLuckyWheel({
  spinSession,
  spinActive,
  onSpinComplete,
  onSpinClick,
  allowedToSpin,
  isSpinning,
}: Props) {
  const { t } = useTranslation();
  const rotation = useMotionValue(0);
  const lastRotationRef = useRef(0);
  const completedRef = useRef<number | null>(null);
  const onSpinCompleteRef = useRef(onSpinComplete);
  const [landedSectorIndex, setLandedSectorIndex] = useState<number | null>(null);
  const sessionId = spinSession?.id ?? 0;
  const segmentIndex = spinSession
    ? luckyWheelResolveSegmentIndex(spinSession.segmentIndex, spinSession.segmentId)
    : 0;

  onSpinCompleteRef.current = onSpinComplete;

  useEffect(() => {
    if (!spinActive || sessionId <= 0) return;
    completedRef.current = null;
    setLandedSectorIndex(null);
    const current = rotation.get();
    const from = Number.isFinite(current) ? current : lastRotationRef.current;
    const target = luckyWheelLandingRotation(from, segmentIndex);
    let cancelled = false;
    const controls = animate(rotation, target, {
      duration: 5.4,
      ease: [0.22, 1, 0.36, 1],
      onComplete: () => {
        if (cancelled || completedRef.current === sessionId) return;
        completedRef.current = sessionId;
        rotation.set(target);
        lastRotationRef.current = target;
        const landed = luckyWheelSegmentIndexAtPointer(target);
        setLandedSectorIndex(landed);
        onSpinCompleteRef.current();
      },
    });
    return () => {
      cancelled = true;
      controls.stop();
    };
  }, [spinActive, sessionId, segmentIndex, rotation]);

  return (
    <div
      className="relative mx-auto"
      style={{ width: "min(92vw, 360px)", height: "min(92vw, 360px)" }}
      data-landed-sector={landedSectorIndex ?? ""}
    >
      <div className="absolute left-1/2 top-0 z-30 w-7 -translate-x-1/2" aria-hidden>
        <svg viewBox="0 0 28 22" className="h-auto w-full">
          <path d="M14 21 L3 3 H25 Z" fill={GOLD} />
        </svg>
      </div>

      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-full w-full">
        <defs>
          <linearGradient id="lw-gold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F3D48A" />
            <stop offset="45%" stopColor="#C9A24A" />
            <stop offset="100%" stopColor="#8C6A28" />
          </linearGradient>
          <radialGradient id="lw-hub" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#E23A45" />
            <stop offset="55%" stopColor="#B01622" />
            <stop offset="100%" stopColor="#6E0E16" />
          </radialGradient>
        </defs>
        <circle cx={CX} cy={CY} r={RIM} fill="url(#lw-gold)" />
        <circle cx={CX} cy={CY} r={INNER + 2} fill="#1a1a1a" />
      </svg>

      <motion.div className="absolute inset-0" style={{ rotate: rotation, transformOrigin: "50% 50%" }}>
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-full w-full">
          {LUCKY_WHEEL_SECTORS.map((sector, index) => {
            const cream = index % 2 === 0;
            const mid = -90 + index * 45;
            const rad = (mid * Math.PI) / 180;
            const labelR = INNER * 0.58;
            const x = CX + labelR * Math.cos(rad);
            const y = CY + labelR * Math.sin(rad);
            const lines = labelLines(t(sector.labelKey));
            return (
              <g key={sector.id}>
                <path d={wedgePath(index)} fill={cream ? CREAM : RED} stroke="rgba(80,50,20,0.28)" strokeWidth="0.8" />
                <g transform={`translate(${x} ${y}) rotate(${mid + 90})`}>
                  {lines.map((line, lineIndex) => (
                    <text
                      key={`${sector.id}-${lineIndex}`}
                      x={0}
                      y={(lineIndex - (lines.length - 1) / 2) * 11}
                      fill={cream ? TEXT_ON_CREAM : TEXT_ON_RED}
                      fontSize="9.5"
                      fontWeight="600"
                      textAnchor="middle"
                      style={{ fontFamily: "var(--font-montserrat), Montserrat, sans-serif" }}
                    >
                      {line}
                    </text>
                  ))}
                </g>
              </g>
            );
          })}
        </svg>
      </motion.div>

      <button
        type="button"
        onClick={() => {
          if (!isSpinning && allowedToSpin) onSpinClick();
        }}
        disabled={isSpinning || !allowedToSpin}
        className="absolute left-1/2 top-1/2 z-20 flex h-[76px] w-[76px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-0 bg-transparent p-0"
        aria-label={t("wheel_fab_aria_spin")}
      >
        <svg viewBox="0 0 84 84" className="h-full w-full">
          <circle cx="42" cy="42" r="40" fill="url(#lw-gold)" />
          <circle cx="42" cy="42" r="34" fill="#B01622" />
          {Array.from({ length: 12 }).map((_, i) => {
            const a = ((i * 30 - 90) * Math.PI) / 180;
            return (
              <line
                key={i}
                x1={42 + 10 * Math.cos(a)}
                y1={42 + 10 * Math.sin(a)}
                x2={42 + 32 * Math.cos(a)}
                y2={42 + 32 * Math.sin(a)}
                stroke="rgba(255,220,220,0.28)"
                strokeWidth="1"
              />
            );
          })}
          <circle cx="34" cy="32" r="10" fill="rgba(255,255,255,0.16)" />
          <text
            x="42"
            y="47"
            fill="#fff"
            fontSize="13"
            fontWeight="600"
            textAnchor="middle"
            style={{ fontFamily: "var(--font-montserrat), Montserrat, sans-serif" }}
          >
            {t("lucky_wheel_spin_button")}
          </text>
        </svg>
      </button>
    </div>
  );
}
