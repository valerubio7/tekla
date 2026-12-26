import { describe, expect, test } from "bun:test";
import { LESSONS, unlockedKeys } from "./curriculum";
import { feedback, keyName, slidesFor, tagOf } from "./presentation";

const HOME8 = "asdfjkl;";
const set = (s: string | undefined) => [...(s ?? "")].sort().join("");

describe("slidesFor", () => {
  test("catalog: every lesson 1-16 and the stage close have slides", () => {
    for (let n = 1; n <= 17; n++) expect(slidesFor(n).length).toBeGreaterThan(0);
  });

  test("lessons 2-16: one key-waiting slide per new key, in order, with fingers", () => {
    for (let n = 2; n <= 16; n++) {
      const slides = slidesFor(n);
      const keys = LESSONS[n - 1]!.keys.map((k) => k.key);
      expect(slides.map((s) => s.wait)).toEqual(keys);
      slides.forEach((s, i) => {
        expect(s.keys.nw).toBe(keys[i]!);
        expect(s.fingers).toBe(true);
        // learned = every earlier lesson plus the new keys already introduced here
        expect(set(s.keys.learned)).toBe(set([...unlockedKeys(n - 1), ...keys.slice(0, i)].join("")));
      });
    }
  });

  test("lesson 1: exact copy of the design (2 explanations, space, f, j, final space)", () => {
    expect(slidesFor(1)).toEqual([
      { title: "Las manos van en la fila del medio.", body: "Los dedos descansan ahí: salen a buscar cada tecla y vuelven. No mires el teclado; mirá la pantalla.", wait: null, keys: { hl: HOME8 } },
      { title: "Un dedo para cada tecla.", body: "Cada dedo tiene su tecla en la fila del medio. Los pulgares van en el espacio.", wait: null, keys: { hl: HOME8 + " " }, fingers: true },
      { title: "Apoyá las manos en la fila del medio.", body: "Cuando estés, tocá espacio con un pulgar.", wait: " ", keys: { hl: HOME8, nw: " " } },
      { title: "Tocá la f con el índice izquierdo.", body: "Buscala por el relieve, sin mirar.", wait: "f", keys: { hl: HOME8, nw: "f" }, fingers: true },
      { title: "Ahora la j con el índice derecho.", body: "También tiene relieve.", wait: "j", keys: { hl: HOME8, learned: "f", nw: "j" }, fingers: true },
      { title: "Vas a ir lento al principio. Es normal.", body: "Tocá espacio para empezar.", wait: " ", keys: { learned: "fj", nw: " " } },
    ]);
  });

  test("lessons 6 and 11: exact copy of the design", () => {
    const H = "asdfghjkl; ";
    type Want = { title: string; body: string; wait: string; origin: string; learned: string };
    const check = (got: ReturnType<typeof slidesFor>, want: Want[]) => {
      expect(got.length).toBe(want.length);
      got.forEach((g, i) => {
        const w = want[i]!;
        expect([g.title, g.body, g.wait, g.keys.origin, g.keys.nw, g.fingers]).toEqual([w.title, w.body, w.wait, w.origin, w.wait, true]);
        expect(set(g.keys.learned)).toBe(set(w.learned));
        expect(g.keys.hl).toBeUndefined();
      });
    };
    check(slidesFor(6), [
      { title: "Nueva: e. Dedo medio izquierdo.", body: "Subí desde la d, tocá la e y volvé.", wait: "e", origin: "d", learned: H },
      { title: "Nueva: i. Dedo medio derecho.", body: "Subí desde la k, tocá la i y volvé.", wait: "i", origin: "k", learned: H + "e" },
    ]);
    check(slidesFor(11), [
      { title: "Nueva: v. Índice izquierdo.", body: "Bajá desde la f, tocá la v y volvé.", wait: "v", origin: "f", learned: H + "qwertyuiop" },
      { title: "Nueva: m. Índice derecho.", body: "Bajá desde la j, tocá la m y volvé.", wait: "m", origin: "j", learned: H + "qwertyuiopv" },
    ]);
  });

  test("stage close: exact copy of the design", () => {
    const [s, ...rest] = slidesFor(17);
    expect(rest).toEqual([]);
    expect(s).toMatchObject({ title: "Fundamentos completos.", body: "Ahora, palabras reales. Tocá espacio para seguir.", wait: " " });
    expect(s!.fingers).toBeUndefined();
    expect(set(s!.keys.learned)).toBe(set("asdfghjkl;qwertyuiopzxcvbnm,./' "));
  });

  test("generated wording: resting, stretch, top and bottom row keys", () => {
    const one = (n: number, i = 0) => slidesFor(n)[i]!;
    expect(one(2)).toMatchObject({ title: "Nueva: d. Dedo medio izquierdo.", body: "Es donde descansa ese dedo. Tocala sin mirar.", keys: { nw: "d" } });
    expect(one(4, 1)).toMatchObject({ title: "Nueva: punto y coma. Dedo meñique derecho.", body: "Es donde descansa ese dedo. Tocala sin mirar." });
    expect(one(5)).toMatchObject({ title: "Nueva: g. Índice izquierdo.", body: "Estirá el índice izquierdo desde la f, tocá la g y volvé.", keys: { origin: "f" } });
    expect(one(10)).toMatchObject({ title: "Nueva: q. Dedo meñique izquierdo.", body: "Subí desde la a, tocá la q y volvé." });
    expect(one(10, 1)).toMatchObject({ body: "Subí desde el punto y coma, tocá la p y volvé." });
    expect(one(12, 1)).toMatchObject({ title: "Nueva: coma. Dedo medio derecho.", body: "Bajá desde la k, tocá la coma y volvé." });
    expect(one(14, 1)).toMatchObject({ body: "Bajá desde la l, tocá el punto y volvé." });
    expect(one(15, 1)).toMatchObject({ body: "Bajá desde el punto y coma, tocá la barra y volvé." });
    expect(one(16)).toMatchObject({
      title: "Nueva: apóstrofo. Dedo meñique derecho.",
      body: "Estirá el meñique derecho desde el punto y coma, tocá el apóstrofo y volvé.",
      keys: { origin: ";", nw: "'" },
    });
  });

  test("every origin is a key learned earlier", () => {
    for (let n = 2; n <= 16; n++) {
      for (const s of slidesFor(n)) {
        if (s.keys.origin) expect(s.keys.learned).toContain(s.keys.origin);
      }
    }
  });
});

describe("naming and feedback", () => {
  test("key names", () => {
    expect(keyName("f")).toBe("la f");
    expect(keyName(" ")).toBe("el espacio");
    expect(keyName(";")).toBe("el punto y coma");
    expect(keyName(",")).toBe("la coma");
    expect(keyName(".")).toBe("el punto");
    expect(keyName("/")).toBe("la barra");
    expect(keyName("'")).toBe("el apóstrofo");
  });

  test("right key: Bien. with the check mark", () => {
    expect(feedback("e", "e")).toEqual({ ok: true, text: "Bien." });
  });

  test("wrong key: names both keys with the cross mark", () => {
    expect(feedback("x", "e")).toEqual({ ok: false, text: "Esa es la x. Buscá la e sin mirar." });
    expect(feedback(" ", ";")).toEqual({ ok: false, text: "Esa es el espacio. Buscá el punto y coma sin mirar." });
    expect(feedback("j", "'")).toEqual({ ok: false, text: "Esa es la j. Buscá el apóstrofo sin mirar." });
  });

  test("tag", () => {
    expect(tagOf(1)).toBe("Lección 1 de 16 · Fila guía");
    expect(tagOf(6)).toBe("Lección 6 de 16 · Fila de arriba");
    expect(tagOf(11)).toBe("Lección 11 de 16 · Fila de abajo");
    expect(tagOf(16)).toBe("Lección 16 de 16 · Fila guía");
    expect(tagOf(17)).toBe("Etapa 1 completa");
  });
});
