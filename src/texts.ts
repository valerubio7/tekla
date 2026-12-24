export const TEXTS = [
  "El niño comió una manzana en el jardín.",
  "La canción del pingüino sonó mañana.",
  "The quick brown fox jumps over the lazy dog.",
  "Typing without looking is a habit, not a talent.",
  "const total = items.reduce((a, b) => a + b, 0);",
  "if (user?.name !== undefined) { return user.name; }",
  'git commit -m "fix: corregir el año"',
  "ls -la | grep '.ts' | wc -l",
];

export const pickText = () => TEXTS[Math.floor(Math.random() * TEXTS.length)]!;
