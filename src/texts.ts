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
