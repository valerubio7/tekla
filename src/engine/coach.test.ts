import { expect, test } from "bun:test";
import { coach } from "./coach";
import { startSession } from "./session";

// Types `text` with `wrong` mistakes before the first char; returns the state after the attempt ends.
function finish(s: ReturnType<typeof startSession>, text: string, wrong: number) {
  for (let i = 0; i < wrong; i++) s.feed("\u0000", 0);
  let st = s.state;
  for (const c of Array.from(text)) st = s.feed(c, 1000);
  return st;
}

test("pass: percentage and Bien", () => {
  const text = "a".repeat(24);
  const s = startSession(text);
  const st = finish(s, text, 1); // 24/25 = 96%
  expect(coach(st.results[0]!, st)).toEqual(["96%. Bien."]);
});

test("fail with attempts left: retry line and next attempt", () => {
  const text = "a".repeat(22);
  const s = startSession(text);
  const st = finish(s, text, 3); // 22/25 = 88%
  expect(st.outcome).toBeNull();
  expect(coach(st.results[0]!, st)).toEqual(["88%. No alcanza. Otra vez.", "Intento 2 de 3."]);
});

test("a failed attempt never shows the passing 95%", () => {
  const text = "a".repeat(35);
  const s = startSession(text);
  const st = finish(s, text, 2); // 35/37 = 94.6%: below the threshold
  expect(st.outcome).toBeNull();
  expect(coach(st.results[0]!, st)).toEqual(["94%. No alcanza. Otra vez.", "Intento 2 de 3."]);
});

test("third failure: released", () => {
  const text = "a".repeat(22);
  const s = startSession(text);
  finish(s, text, 3);
  finish(s, text, 3);
  const st = finish(s, text, 3);
  expect(st.outcome).toBe("released");
  expect(coach(st.results[2]!, st)).toEqual(["88%. No alcanza.", "Lo anoto. Vuelve más tarde."]);
});
