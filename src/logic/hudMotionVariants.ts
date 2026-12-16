import type { Variants } from 'motion/react';

export const HUD_EASE = [0.16, 1, 0.3, 1] as const;

export const hudContainerVariants: Variants = {
  hidden: {
    opacity: 0,
  },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.09,
      delayChildren: 0.04,
    },
  },
};

export const topHudVariants: Variants = {
  hidden: { opacity: 0, y: -18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.42, ease: HUD_EASE },
  },
};

export const leftTelemetryVariants: Variants = {
  hidden: { opacity: 0, x: -24 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.46, ease: HUD_EASE },
  },
  exit: {
    opacity: 0,
    x: -20,
    transition: { duration: 0.18, ease: HUD_EASE },
  },
};

export const heroLockupVariants: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.48, ease: HUD_EASE },
  },
};

export const rightActionsVariants: Variants = {
  hidden: { opacity: 0, x: 24 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.46, ease: HUD_EASE },
  },
};

export const diagnosticsOverlayVariants: Variants = {
  hidden: { opacity: 0, x: 24, y: -8 },
  visible: {
    opacity: 1,
    x: 0,
    y: 0,
    transition: { duration: 0.46, ease: HUD_EASE },
  },
  exit: {
    opacity: 0,
    x: 24,
    transition: { duration: 0.2, ease: HUD_EASE },
  },
};

export const bottomTerminalVariants: Variants = {
  hidden: { opacity: 0, y: 22 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.46, ease: HUD_EASE },
  },
};
