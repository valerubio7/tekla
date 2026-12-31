import { LESSONS, STAGE_LAST } from "./curriculum";
import { stage2Text } from "./stage2Text";
import { stage3Text } from "./stage3Text";

export const TEXTS = [
  "The quick brown fox jumps over the lazy dog.",
  "Typing without looking is a habit, not a talent.",
  "const total = items.reduce((a, b) => a + b, 0);",
  "if (user?.name !== undefined) { return user.name; }",
  'git commit -m "fix: correct the year"',
  "ls -la | grep '.ts' | wc -l",
];

export function pickText() {
  return TEXTS[Math.floor(Math.random() * TEXTS.length)]!;
}

// Every stage-3 key (lessons 20–25): the symbol text of maintenance can use them all.
const SYMBOL_KEYS = LESSONS.slice(STAGE_LAST[2], 25).flatMap((l) => l.keys.map(({ key }) => key)).join("");

/** Maintenance after the course: sentences, symbol text, code or commands, with the weakest keys weighted. */
export function maintenanceText({ weak, weakPairs, rng }: { weak: Record<string, number>; weakPairs?: Record<string, number>; rng: () => number }): string {
  const kind = Math.floor(rng() * 4);
  if (kind === 0) return stage2Text({ lesson: 19, weak, weakPairs, rng });
  if (kind === 1) {
    // Focus on the weakest symbols so maintenance targets what slips.
    const focus = [...SYMBOL_KEYS].filter((c) => (weak[c] ?? 0) > 0).sort((a, b) => weak[b]! - weak[a]!).slice(0, 3).join("");
    return stage3Text({ lesson: 25, keys: SYMBOL_KEYS, focus, weak, weakPairs, rng });
  }
  return stage3Text({ lesson: kind === 2 ? 26 : 27, keys: SYMBOL_KEYS, focus: "", weak, weakPairs, rng });
}
