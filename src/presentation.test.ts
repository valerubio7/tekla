import { describe, expect, test } from "bun:test";
import { LESSONS, unlockedKeys } from "./curriculum";
import { defaultProgress } from "./curriculum";
import { feedback, keyName, presentationFor, shiftFor, shiftNotice, slidesFor, tagOf } from "./presentation";
import { newIds } from "./keyboard";

const HOME8 = "asdfjkl;";
const set = (s: string | undefined) => [...(s ?? "")].sort().join("");

describe("slidesFor", () => {
  test("catalog: every lesson 1-19 has slides", () => {
    for (let n = 1; n <= 19; n++) expect(slidesFor(n).length).toBeGreaterThan(0);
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

  test("stage-1 close: exact copy of the design", () => {
    const { slides: [s, ...rest] } = presentationFor({ ...defaultProgress(), lesson: 17 });
    expect(rest).toEqual([]);
    expect(s).toMatchObject({ title: "Fundamentos completos.", body: "Ahora, palabras reales. Tocá espacio para seguir.", wait: " " });
    expect(s!.fingers).toBeUndefined();
    expect(set(s!.keys.learned)).toBe(set("asdfghjkl;qwertyuiopzxcvbnm,./' "));
  });

  test("stage-2 close and lessons 17, 19: one Enter slide each", () => {
    const { slides: [c, ...rest], tag } = presentationFor({ ...defaultProgress(), lesson: 20, stageClosed: 1 });
    expect(rest).toEqual([]);
    expect(tag).toBe("Etapa 2 completa");
    expect(c).toMatchObject({ title: "Fluidez completa.", body: "Ahora, símbolos. Tocá espacio para seguir.", wait: " " });
    expect(slidesFor(17)).toHaveLength(1);
    expect(slidesFor(17)[0]).toMatchObject({ title: "Ya sabés todas las letras.", body: "Ahora, palabras reales. Leé la palabra entera antes de tipearla.", wait: null });
    expect(slidesFor(19)).toHaveLength(1);
    expect(slidesFor(19)[0]).toMatchObject({ title: "Frases completas: mayúscula al empezar y punto al terminar.", wait: null });
  });

  test("lesson 18: Shift slide with both Shift keys and the little finger, then F and J", () => {
    const s = slidesFor(18);
    expect(s.map((x) => x.wait)).toEqual([null, "F", "J"]);
    expect(s[0]).toMatchObject({ title: "Mayúsculas: Shift con la mano opuesta.", fingers: true });
    expect(s[0]!.keys.hlKeys).toEqual(["ls", "rs"]);
    expect(s[1]).toMatchObject({ title: "Tocá la F mayúscula: Shift derecho + f.", keys: { nw: "F" } });
    expect(s[2]).toMatchObject({ title: "Ahora la J: Shift izquierdo + j.", keys: { nw: "J" } });
  });

  test("selection by progress: close 1, lesson 17, lesson 18, close 2 (each once)", () => {
    const at = (lesson: number, extra = {}) => presentationFor({ ...defaultProgress(), lesson, ...extra });
    expect(at(17).tag).toBe("Etapa 1 completa");
    expect(at(17, { stageClosed: 1 }).tag).toBe("Lección 17 de 19 · Palabras");
    expect(at(17, { stageClosed: 1 }).slides).toEqual(slidesFor(17));
    expect(at(18, { stageClosed: 1 }).tag).toBe("Lección 18 de 19 · Mayúsculas");
    expect(at(20, { stageClosed: 1 }).tag).toBe("Etapa 2 completa");
    expect(at(20, { stageClosed: 2 }).tag).toBe("Lección 20 de 27 · Números");
    expect(at(5).tag).toBe("Lección 5 de 16 · Fila guía");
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
    expect(tagOf(17)).toBe("Lección 17 de 19 · Palabras");
    expect(tagOf(19)).toBe("Lección 19 de 19 · Frases");
  });

  test("capitals are named and fed back", () => {
    expect(keyName("F")).toBe("la F mayúscula");
    expect(feedback("f", "F")).toEqual({ ok: false, text: "Esa es la f. Buscá la F mayúscula sin mirar." });
    expect(feedback("F", "F")).toEqual({ ok: true, text: "Bien." });
  });

  test("shift hand: opposite Shift is needed, same hand gets the notice, no Shift seen gets nothing", () => {
    expect(shiftFor("F")).toBe("rs");
    expect(shiftFor("J")).toBe("ls");
    expect(shiftFor("f")).toBeUndefined();
    expect(shiftNotice("F", "ls")).toBe("Shift con la otra mano.");
    expect(shiftNotice("J", "rs")).toBe("Shift con la otra mano.");
    expect(shiftNotice("F", "rs")).toBe("");
    expect(shiftNotice("J", "ls")).toBe("");
    expect(shiftNotice("F", null)).toBe("");
    expect(shiftNotice("f", "ls")).toBe("");
    expect(shiftNotice(".", "ls")).toBe("");
  });
});

describe("stage 3", () => {
  const NAMES3: Record<string, string> = {
    "1": "el uno", "2": "el dos", "3": "el tres", "4": "el cuatro", "5": "el cinco", "6": "el seis", "7": "el siete", "8": "el ocho", "9": "el nueve", "0": "el cero",
    ":": "los dos puntos", '"': "las comillas", "-": "el guion", "?": "el signo de pregunta", "!": "el signo de exclamación",
    "(": "el paréntesis de apertura", ")": "el paréntesis de cierre", "[": "el corchete de apertura", "]": "el corchete de cierre",
    "{": "la llave de apertura", "}": "la llave de cierre", "<": "el menor que", ">": "el mayor que",
    "=": "el igual", "+": "el más", "*": "el asterisco", "|": "la barra vertical", "&": "el ampersand", _: "el guion bajo", "\\": "la barra invertida",
    "~": "la virgulilla", $: "el signo pesos", "#": "el numeral", "@": "la arroba", "%": "el porcentaje", "^": "el acento circunflejo", "`": "el acento grave",
  };
  const BASE: Record<string, string> = {
    "!": "1", "@": "2", "#": "3", $: "4", "%": "5", "^": "6", "&": "7", "*": "8", "(": "9", ")": "0",
    _: "-", "+": "=", "{": "[", "}": "]", "|": "\\", ":": ";", '"': "'", "<": ",", ">": ".", "?": "/", "~": "`",
  };

  test("every stage-3 key has its Spanish name", () => {
    for (const [k, n] of Object.entries(NAMES3)) expect(keyName(k)).toBe(n);
    expect(feedback("2", "1")).toEqual({ ok: false, text: "Esa es el dos. Buscá el uno sin mirar." });
    expect(feedback("a", ":")).toEqual({ ok: false, text: "Esa es la a. Buscá los dos puntos sin mirar." });
  });

  test("lessons 20-25: one key-waiting slide per new key, with finger and learned keys", () => {
    for (let n = 20; n <= 25; n++) {
      const keys = LESSONS[n - 1]!.keys.map((k) => k.key);
      const slides = slidesFor(n);
      expect(slides.map((s) => s.wait)).toEqual(keys);
      slides.forEach((s, i) => {
        expect(s.keys.nw).toBe(keys[i]!);
        expect(s.fingers).toBe(true);
        expect(set(s.keys.learned)).toBe(set([...unlockedKeys(n - 1), ...keys.slice(0, i)].join("")));
      });
    }
  });

  test("wording: digits, symbols with Shift, symbols without", () => {
    expect(slidesFor(20)[0]).toMatchObject({
      title: "Nueva: 1. Dedo meñique izquierdo.",
      body: "Subí desde la a hasta la fila de números, tocá el 1 y volvé.",
      keys: { origin: "a", nw: "1" },
    });
    expect(slidesFor(22)[0]).toMatchObject({
      title: "Nueva: dos puntos. Dedo meñique derecho.",
      body: "Tocá los dos puntos: Shift izquierdo + ;.",
    });
    expect(slidesFor(22)[2]).toMatchObject({ title: "Nueva: guion. Dedo meñique derecho.", body: "Subí desde el punto y coma hasta la fila de números, tocá el guion y volvé." });
    expect(slidesFor(22)[4]).toMatchObject({ body: "Tocá el signo de exclamación: Shift derecho + 1." });
    expect(slidesFor(23)[2]).toMatchObject({ body: "Subí desde el punto y coma hasta la fila de arriba, tocá el corchete de apertura y volvé." });
  });

  test("shifted symbols name the Shift of the opposite hand and their base key", () => {
    for (let n = 20; n <= 25; n++) {
      for (const s of slidesFor(n)) {
        const k = s.wait!;
        if (!BASE[k]) continue;
        const hand = shiftFor(k) === "ls" ? "izquierdo" : "derecho";
        expect(s.body).toBe(`Tocá ${NAMES3[k]}: Shift ${hand} + ${BASE[k]}.`);
      }
    }
  });

  test("lessons 26 and 27: one Enter slide each; stage-3 close; tags", () => {
    expect(slidesFor(26)).toHaveLength(1);
    expect(slidesFor(26)[0]).toMatchObject({ title: "Código real.", body: "Leé la línea entera antes de tipearla; los símbolos ya los sabés.", wait: null });
    expect(slidesFor(27)).toHaveLength(1);
    expect(slidesFor(27)[0]).toMatchObject({ title: "Comandos reales.", body: "git y la terminal: pipes y redirecciones.", wait: null });
    expect(tagOf(20)).toBe("Lección 20 de 27 · Números");
    expect(tagOf(21)).toBe("Lección 21 de 27 · Números");
    expect(tagOf(22)).toBe("Lección 22 de 27 · Puntuación");
    expect(tagOf(23)).toBe("Lección 23 de 27 · Pares");
    expect(tagOf(24)).toBe("Lección 24 de 27 · Operadores");
    expect(tagOf(25)).toBe("Lección 25 de 27 · Terminal");
    expect(tagOf(26)).toBe("Lección 26 de 27 · Código");
    expect(tagOf(27)).toBe("Lección 27 de 27 · Comandos");
    const close = presentationFor({ ...defaultProgress(), lesson: 28, stageClosed: 2 });
    expect(close.tag).toBe("Etapa 3 completa");
    expect(close.slides[0]).toMatchObject({ title: "Símbolos completos.", body: "Curso completo. Ahora, a mantenerlo. Tocá espacio para seguir." });
    expect(presentationFor({ ...defaultProgress(), lesson: 20, stageClosed: 2 }).slides).toEqual(slidesFor(20));
  });

  test("shift hand for symbols: opposite of the key's hand; capitals unchanged", () => {
    for (const k of Object.keys(BASE)) {
      const left = "12345`".includes(BASE[k]!) ? true : false;
      expect(shiftFor(k)).toBe(left ? "rs" : "ls");
      expect(shiftNotice(k, left ? "ls" : "rs")).toBe("Shift con la otra mano.");
      expect(shiftNotice(k, left ? "rs" : "ls")).toBe("");
      expect(shiftNotice(k, null)).toBe("");
      expect(newIds(k)).toEqual([BASE[k]!, shiftFor(k)!]);
    }
    for (const k of "-=[]\\;'0123456789`") expect(shiftFor(k)).toBeUndefined();
    expect(newIds("a")).toEqual(["a"]);
  });
});
