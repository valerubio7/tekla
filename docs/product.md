# tekla — Definición de producto

Estado: borrador v0.

## Visión

La mayoría de las apps de mecanografía son un gimnasio: tenés que ir vos, y por
eso dejás de ir. tekla es un entrenador personal que te viene a buscar. Vive en
segundo plano y, en las pausas naturales de tu día, te pone en pantalla un
ejercicio corto de tipeo que tenés que hacer antes de seguir.

El objetivo es aprender a tipear sin mirar el teclado y después mantener esa
habilidad en el uso diario, que es donde, según la investigación, se pierde.

## Usuario y plataforma

- Primer usuario: el autor. Se construye de forma que publicarla después no
  implique reescribirla.
- Plataforma: solo Linux con Hyprland (Wayland). Otros escritorios y sistemas
  operativos quedan fuera por ahora.
- Punto de partida: todos arrancan de cero, en la etapa 1, sin importar cómo
  tipeen hoy.

## Teclado

- La distribución de teclado y la tecla compose se detectan automáticamente
  desde Hyprland; el usuario no las configura.
- La primera versión tiene contenido para la distribución del primer usuario:
  inglés US con compose (en Omarchy, Shift+CapsLock). Otras distribuciones se
  suman al publicar.
- El contenido de práctica es solo en inglés, así que no se enseñan ñ, tildes
  ni secuencias de compose. Decisión del usuario: "cambio rotundo, hagamoslo
  por defecto todo en ingles para facilitar el trabajo" → "Solo inglés, sacar
  el ajuste". La interfaz (diapositivas, entrenador, panel) sigue en español.

## Personalidad

Un entrenador exigente: corto, seco, directo. Sin emojis ni festejos exagerados.

| Momento | Ejemplo |
|---|---|
| Pasás | "96%. Bien. La y sigue floja." |
| Fallás | "88%. No alcanza. Otra vez." / "Intento 2 de 3." |
| Posponés | "Pospuesto. Te queda 1." |
| Subís de etapa | "Fundamentos completos. Ahora, palabras reales." |

## Los tres momentos

No hay una prueba de diagnóstico aparte ("me parecxe q no hace falta esto"): el
historial de los ejercicios ya muestra el avance.

1. **Aprendizaje**: una sesión guiada diaria y corta (15 a 30 min) que elegís hacer vos.
2. **Interrupción**: ejercicios cortos (30 a 60 s) que la app te impone. Es el
   corazón del producto.
3. **Progreso**: ver cómo avanzás por las etapas. Se ve en el panel de tekla
   (el que se abre desde el lanzador), junto a la configuración, y muestra:
   - el mapa de lecciones de la etapa: cuáles completaste, en cuál estás y
     cuáles faltan;
   - qué te falta para pasar de lección: ejercicios aprobados (de 8), el
     acierto de cada tecla nueva en sus últimas 30 apariciones (≥95%) y la
     velocidad (≥20 ppm).

## Reglas de la interrupción

- Aparece una vez por hora, sin límite diario, y solo después de unos segundos
  sin actividad en el teclado, nunca en medio de una frase.
- Se puede posponer 2 veces por defecto (configurable); cada vez vuelve a los
  15 minutos. Después el ejercicio es obligatorio.
- Lo pasás al llegar a una precisión mínima (por ejemplo 95%). La velocidad se
  registra.
- Si fallás, lo repetís, hasta 3 intentos. Después del tercero la app te deja
  ir, anota el fallo y ese punto débil vuelve antes.
- Si el ejercicio queda en pantalla más de 3 minutos seguidos (configurable),
  se esconde solo y cuenta como no aprobado. Es la salida de emergencia:
  mientras está abierto, el teclado y los atajos del sistema quedan bloqueados
  (salvo que se apague "Bloquear el escritorio").

## Etapas

| Etapa | Qué aprendés | Para pasar |
|---|---|---|
| 1. Fundamentos | Posición de los dedos, fila guía, un dedo por tecla, una fila a la vez | Las 16 lecciones: cada una con ≥95% y ≥20 ppm |
| 2. Fluidez | Palabras y frases reales en inglés, mayúsculas | Texto real con ≥95% y ≥25 ppm |
| 3. Símbolos | Números, puntuación, código, comandos de terminal | Las 8 lecciones: cada una con ≥95% y ≥25 ppm |

Los umbrales de cada etapa son estimaciones iniciales, a ajustar con el uso.

### Lecciones de la etapa 1

Las teclas se suman por filas y por dedo: cada lección agrega un par de teclas
espejo, que van con el mismo dedo en cada mano. Primero la fila guía, después la
de arriba y al final la de abajo. En la fila de arriba el orden sigue la
frecuencia de las letras: la `e` es la más común en español y en inglés.

| Fila | Lecciones |
|---|---|
| Guía | 1 `f j` · 2 `d k` · 3 `s l` · 4 `a ;` · 5 `g h` |
| Superior | 6 `e i` · 7 `r u` · 8 `t y` · 9 `w o` · 10 `q p` |
| Inferior | 11 `v m` · 12 `c ,` · 13 `b n` · 14 `x .` · 15 `z /` |
| Guía (cierre) | 16 `'` (meñique derecho; abre las contracciones: `don't`, `it's`) |

La etapa 1 enseña solo las tres filas de letras y lo que está en ellas
(`; , . / '`). Los números y el resto de los símbolos quedan para la etapa 3:
primero tiene que estar firme la posición base.

- **Presentación** (`design/presentacion-leccion/03-toca-para-seguir.html`):
  cuando se desbloquea una lección, la próxima interrupción empieza con una
  presentación tipo diapositivas dentro de la tarjeta, con un teclado dibujado
  con teclas en relieve que resalta las teclas nuevas. Las diapositivas de
  explicación se pasan con Enter; las demás esperan que toques la tecla pedida
  en tu teclado y dicen si acertaste ("Bien.") o qué tecla tocaste. La lección 1
  empieza con dos de explicación (manos en la fila del medio y no mirar; un dedo
  para cada tecla, con el nombre del dedo en cada tecla) y sigue con espacio,
  `f` y `j`. Las demás piden cada tecla nueva desde la tecla de partida. Al
  terminar la etapa hay una de cierre ("Fundamentos completos. Ahora, palabras
  reales.").
- **Primer ejercicio**: el primer ejercicio de cada lección, justo después de
  la presentación, muestra el teclado dibujado debajo del texto y marca la
  próxima tecla. Los siguientes se tipean sin teclado. La tarjeta mantiene el
  tamaño de las diapositivas.
- **Texto**: solo con las teclas ya desbloqueadas, y las nuevas y las más
  débiles aparecen más seguido. Sin vocales (lecciones 1 a 3) son
  combinaciones de letras (`fj jf fjf`); desde la `a` (lección 4) se suman
  pseudopalabras pronunciables ("fadsa") y palabras reales cortas en inglés
  ("salad", "glass").
- **Desbloqueo**: la lección siguiente se abre cuando se cumplen las tres
  condiciones: al menos 8 ejercicios hechos en la lección, cada tecla nueva con
  ≥95% de aciertos en sus últimas 30 apariciones, y ≥20 ppm con las teclas de
  la lección. Con unas 8 interrupciones por día, la etapa 1 lleva 3 a 4
  semanas.
- Al completar la lección 16 se pasa a la etapa 2.

Las etapas 2 y 3 siguen el mismo mecanismo (presentación, al menos 8
ejercicios por lección, texto que le da más peso a lo nuevo y a lo débil), con
los umbrales de su etapa. Todo el texto es en inglés.

### Lecciones de la etapa 2

| Lección | Qué suma | Ejemplo |
|---|---|---|
| 17 | Palabras reales en minúscula | `people would think about water` |
| 18 | Mayúsculas: Shift con la mano opuesta a la letra | `New York is far from London` |
| 19 | Frases completas | `I don't think it's ready, but we can try.` |

La etapa 2 deja de pensar letra por letra y pasa a palabras y frases reales, en
inglés. Cada lección funciona como en la etapa 1: presentación en la tarjeta,
el primer ejercicio con el teclado dibujado y después ejercicios cortos.

- **Lección 17 · palabras reales**: una diapositiva (Enter): "Ya sabés todas
  las letras. Ahora, palabras reales. Leé la palabra entera antes de
  tipearla." Palabras comunes en minúscula; las letras más débiles y los pares
  más usados del inglés (`th`, `he`, `in`, `er`) aparecen más seguido.
- **Lección 18 · mayúsculas**: "Mayúsculas: Shift con la mano opuesta." (las
  dos Shift resaltadas, "meñique"), después "Tocá la F mayúscula: Shift derecho
  + f." y "Ahora la J: Shift izquierdo + j.". Si se usa el Shift de la misma
  mano que la letra, la letra cuenta como bien tipeada y el entrenador avisa
  "Shift con la otra mano." ("Solo un aviso del entrenador"). Ejercicios con
  nombres y comienzos de frase.
- **Lección 19 · frases completas**: "Frases completas: mayúscula al empezar y
  punto al terminar." Frases reales con mayúscula, coma, punto y apóstrofo;
  sin números ni símbolos (etapa 3).
- **Cierre**: "Fluidez completa. Ahora, símbolos."
- **Desbloqueo**: al menos 8 ejercicios aprobados en la lección ("8, como en la
  etapa 1"), ≥25 ppm ("Fija en 25 ppm") y 95% de precisión en lo que la lección
  enseña: lección 17, cada letra en sus últimas 30 apariciones; lección 18, las
  mayúsculas en sus últimas 30; lección 19, el texto completo. Cerca de una
  semana para toda la etapa.

### Lecciones de la etapa 3

| Lección | Qué suma | Dedos | Ejemplo |
|---|---|---|---|
| 20 | Números `1 2 3 4 5` | El dedo de la letra de abajo: 1 meñique, 2 anular, 3 medio, 4 y 5 índice izquierdos | `2026 153 42` |
| 21 | Números `6 7 8 9 0` | 6 y 7 índice, 8 medio, 9 anular, 0 meñique derechos | `8080 404 1960` |
| 22 | Puntuación `: " - ? !` | `: " - ?` meñique derecho (`: " ?` con Shift izquierdo), `!` meñique izquierdo con Shift derecho | `"hello" - ok?` |
| 23 | Pares `( ) [ ] { } < >` | `( )` anular y meñique derechos, `[ ] { }` meñique derecho, `< >` medio y anular derechos (los que llevan Shift, con el izquierdo) | `fn(a[0])` |
| 24 | Operadores `= + * \| & _ \` | Meñique derecho; `*` medio y `&` índice derechos | `a == b && c` |
| 25 | Terminal `~ $ # @ % ^` y backtick | Mano izquierda con Shift derecho; `^` índice derecho con Shift izquierdo | `~/.config $HOME` |
| 26 | Código real: TypeScript/JavaScript, Rust, Python y Go | | `const x = a ?? b;` |
| 27 | Comandos reales de git y de shell (pipes, redirecciones) | | `git log --oneline \| head -5` |

La etapa 3 suma los números y los símbolos que se usan programando. Cada lección
funciona como en la etapa 1: presentación en la tarjeta con las teclas nuevas y
su dedo, el primer ejercicio con el teclado dibujado y después ejercicios
cortos. Los símbolos con Shift siguen la regla de la etapa 2 (Shift con la mano
opuesta, aviso si se usa el de la misma mano) y el teclado marca el símbolo y el
Shift juntos. Los números van en dos lecciones ("Dos lecciones: 1–5 y 6–0").

- **Desbloqueo** (lecciones 20 a 25): al menos 8 ejercicios aprobados, cada
  tecla nueva con ≥95% en sus últimas 30 apariciones ("95 % como siempre") y
  ≥25 ppm ("25 ppm, como la etapa 2"). Lecciones 26 y 27: 8 ejercicios
  aprobados y ≥25 ppm; el ejercicio aprobado ya exige 95%.
- **Texto**: lecciones 20 a 25, palabras en inglés mezcladas con las teclas
  nuevas en uso real (números, rutas, expresiones); 26, líneas de código de
  TypeScript/JavaScript, Rust, Python y Go; 27, comandos de git y de shell.
- **Cierre**: "Símbolos completos." / "Curso completo. Ahora, a mantenerlo."

Tipos de ejercicio por etapa:

- Etapa 1: repaso de la lección y teclas débiles, solo con las teclas desbloqueadas.
- Etapas 2 y 3: teclas débiles y texto real corto (una frase, un snippet, un comando).

No hay etapa de velocidad ("cambio de planes vamos a quitar tambien lo de
velocidad"): el curso termina en la etapa 3. La velocidad se sigue registrando
en cada ejercicio.

**Pares de letras** ("Medir y practicar los débiles"): tekla registra también
los pares de letras que más fallás (por ejemplo `th`, `er`) y los pone más
seguido en los ejercicios, igual que hace con las teclas débiles. No hay
pantalla nueva.

**Prueba de transferencia** ("Cada 20 ejercicios, 1 minuto"): cada 20
ejercicios, una interrupción es un texto real y largo en inglés durante un
minuto, para ver si lo aprendido se nota tipeando de corrido. Mide ppm y
precisión y las compara con la prueba anterior ("38 ppm, +4 desde la última
prueba"). No cuenta para pasar de lección.

Después de la etapa 3 las interrupciones siguen como **mantenimiento**, para no
perder la habilidad (Baddeley y Longman midieron una pérdida de cerca del 30% de
velocidad después de un mes sin practicar).

## Curso de Vim

Un curso aparte y opcional que enseña a editar con Vim dentro de la misma
tarjeta ("un simulador de vim estaria cool"). Lo que enseña (movimientos,
operadores, modos insertar y visual) es Vim puro y vale igual en Vim, Neovim y
LazyVim; LazyVim es una configuración de Neovim que suma plugins y atajos con
la tecla líder (espacio), y esos atajos solo se practican como tipeo ("pero no
es lo mismo neovim q lazyvim no?").

- **Opcional y en paralelo** ("Opcional, en paralelo"): se activa en
  Configuración y, mientras está activo, las interrupciones alternan un
  ejercicio de tipeo y uno de Vim. Tiene su propio progreso, aparte del curso de
  tipeo.
- **Simulador**: la tarjeta muestra de 3 a 6 líneas de código (TypeScript, Rust,
  Python y Go mezclados: "Mezcla TS, Rust, Python y Go") con un cursor de bloque,
  la consigna, el modo actual (`NORMAL`, `INSERT`, `VISUAL`) y las teclas usadas.
  Las teclas tienen el efecto de Vim sobre ese texto. No es Neovim real: es un
  simulador con los comandos de las lecciones.
- **Aprobar** ("Texto correcto, con límite de teclas"): el texto tiene que quedar
  igual al objetivo (en las lecciones de movimiento, el cursor sobre la letra
  marcada) usando como mucho el doble de teclas de la solución ideal; al pasar
  el máximo el ejercicio vuelve a empezar, hasta 3 intentos. El entrenador dice
  las teclas usadas y las ideales ("Bien. 11 teclas (ideal 9).").
- **Pasar de lección**: 8 ejercicios aprobados ("8, como el curso de tipeo").
  Cada lección arranca con su presentación, con el teclado dibujado marcando sus
  teclas.

| Etapa | Lección | Teclas | Ejercicio |
|---|---|---|---|
| Vim 1 · Moverse | V1 | `h j k l` | Llevá el cursor a la letra marcada |
| | V2 | `w b e` | Saltá de palabra en palabra |
| | V3 | `0 ^ $` | Principio y fin de línea |
| | V4 | `gg G` y conteos (`5j`, `3w`) | Saltos largos |
| | V5 | `f F t T ; ,` | Saltá directo a un carácter |
| Vim 2 · Escribir | V6 | `i a` y `Esc` | Insertá antes o después del cursor |
| | V7 | `I A` | Agregá al principio o al final de la línea |
| | V8 | `o O` | Abrí una línea abajo o arriba |
| Vim 3 · Editar | V9 | `x r` | Borrá o reemplazá un carácter |
| | V10 | `d` + movimiento, `dd` | Borrá una palabra, hasta el final, una línea |
| | V11 | `c` + movimiento, `cc` | Cambiá una palabra o una línea |
| | V12 | `iw aw i" i( i{` | Objetos de texto (`ciw`, `di"`, `ci(`) |
| | V13 | `y p P` | Copiá y pegá |
| | V14 | `u` `Ctrl-r` `.` | Deshacé, rehacé, repetí |
| Vim 4 · Visual | V15 | `v` + movimiento + operador | Seleccioná y operá |
| | V16 | `V` | Seleccioná líneas enteras |
| Vim 5 · LazyVim | V17 | `<espacio><espacio>`, `<espacio>/`, `<espacio>e` | Atajos de LazyVim como tipeo (buscar archivos, buscar texto, explorador) |
| | V18 | `gcc`, `<espacio>bd`, `<espacio>gg` | Comentar, cerrar buffer, lazygit (como tipeo) |

Escribir va antes de editar ("Sí, así"): `c` y `ciw` dejan en modo insertar.

## Contenido

Inglés, símbolos de código y comandos de terminal.

## Metodología de aprendizaje y evidencia

| Decisión | Evidencia |
|---|---|
| Practicar en la vida diaria, no solo en lecciones, y seguir después de aprender | Quienes hacen un curso vuelven a mirar el teclado porque al principio es más rápido (*melioration*). Tipear sin mirar redujo la velocidad inicial cerca de un 90%. Quien más tipeó mirando, más recae. [Yechiam et al. 2003][yechiam] |
| Práctica diaria corta, repartida en el día | Una sesión de 1 hora por día aprendió de forma más eficiente que dos sesiones de 2 horas por día. Pérdida de cerca del 30% de velocidad tras 1 a 9 meses sin uso. [Baddeley y Longman 1978][baddeley] |
| Bloques cortos con micro-pausas | La mejora temprana apareció durante descansos cortos entre bloques de práctica de 10 s. [Bönstrup et al. 2019][bonstrup]. Discutido por [Gupta y Rickard 2022][gupta2022] y [Gupta, Rickard et al. 2026][gupta2026]. Tomarlo como evidencia dividida. |
| Enseñar un dedo fijo por tecla; expectativas de largo plazo | La velocidad se predice por usar siempre el mismo dedo para cada tecla, preparar la tecla siguiente y mover poco la mano. Llegar a nivel experto lleva cientos de horas. [Feit et al. 2016][feit] |
| Entrenar precisión y velocidad por separado; practicar pares de letras difíciles | Velocidad y errores casi no están relacionados entre tipeadores. [Informe ERIC][eric]. Los rápidos cometen menos errores, solapan teclas, y los pares de letras entre manos o dedos distintos predicen la velocidad. [Dhakal et al. 2018][dhakal] |
| Habilitar letras de a poco y darle más peso a la tecla más débil | Patrón de producto de [keybr.com][keybr], no un resultado de investigación. |
| Posponer limitado más un modo estricto | Patrón de producto de [Stretchly][stretchly]. |

## Alternativas

| App | Fortaleza | Qué le falta respecto a tekla |
|---|---|---|
| [keybr.com][keybr] | Habilita letras de forma adaptativa, open source | Tenés que abrirla vos |
| TypingClub | Currículum estructurado y gratis | En el navegador, tenés que abrirla vos |
| Klavaro, TIPP10, KTouch | Tutores de escritorio para Linux, muchas distribuciones de teclado | Tenés que abrirlas vos |
| TypeAnywhere, AiberTyper, typebreak.nvim | Práctica flotante de tipeo entre tareas | Las abrís vos, sin currículum ni diseño contra la recaída. El soporte de TypeAnywhere para Wayland es temprano. |

No se encontró ningún producto que combine ejercicios impuestos, un currículum
progresivo y un diseño contra la recaída. Los datos de las alternativas salen de
sus propias páginas, no de haberlas probado.

## Configuración

Colores:

- En Omarchy, tekla toma los colores del tema que se esté usando. Corrige los
  roles que no se lean o que cambien de significado (ver `design/system.md`).
  El tema se lee al arrancar: si se cambia con tekla abierta, se aplica en el
  próximo arranque. El logo de la tarjeta también toma el color del tema.
- Fuera de Omarchy usa su paleta por defecto (`design/system.md`).
- El usuario puede elegir cuál de los dos usar desde la configuración.

La app tiene un panel de configuración para la apariencia. Ajustes definidos
hasta ahora:

- Radio de esquina de la tarjeta del ejercicio. Por defecto 0 px (esquinas
  rectas).
- Tema: "Por defecto" (la paleta de tekla) u "Omarchy" (el tema activo del
  sistema). Por defecto en Omarchy: Omarchy. No se eligen colores sueltos y el
  panel no muestra los colores.

El panel se abre desde el lanzador de apps de Omarchy (entrada "tekla") y
tiene tres secciones separadas ("son distintas secciones nose porque las pones
en el mismo"): Progreso, Configuración y Apariencia ("configuracion en realidad
tiene q ser apariencia"). Diseño: `design/panel-amplio/01-barra-lateral.html`.
Los ajustes de arriba (tema, radio y la tarjeta de muestra en vivo) van en
Apariencia.

Configuración ("en configuracion vamos a configurar si la ventana bloque el
escritorio o no / cuanto tiempo se queda la tarjeta / cauntas veces se puede
posponer"):

- Bloquear el escritorio: sí (por defecto) es el comportamiento de siempre:
  la tarjeta toma el teclado y desenfoca el escritorio. No: "aparece igual pero
  al clickear fuera la quitas": el escritorio se desenfoca igual ("el fondo se
  debe desenfoicar sea cual sea la opcion de bloquear"), pero la tarjeta no toma
  el teclado de forma exclusiva. Quitarla cuenta como posponer; sin
  posposiciones disponibles, cuenta como no aprobado (decisión inicial, a
  confirmar).
- Tiempo de la tarjeta: con el escritorio bloqueado, de 1 a 10 minutos (por
  defecto 3); "Sin límite si no bloquea".
- Posponer: de 0 a 5 veces o "Sin límite" (por defecto 2); cada vez vuelve a
  los 15 minutos. Con 0 no aparece el botón.
- Curso de Vim: activado o no (por defecto no); activado, las interrupciones
  alternan tipeo y Vim (ver "Curso de Vim").
- Tiempo de inactividad: cuántos segundos sin tipear espera tekla antes de
  mostrar la tarjeta, de 3 a 60 (por defecto 5: "De 3 a 60 s, por defecto 5").

La precisión mínima, los intentos y la frecuencia no se configuran.

## Fuera del alcance (a propósito)

- Una señal sorpresa en pantalla durante los ejercicios ("la senal sorpresa no
  hace falta").
- Ejercicios armados con el código de tus repos ("lo de ejercicios con el
  codigfo de mis repos no va").
- Capturar lo que se tipea fuera de los ejercicios de la app. Un keylogger de
  todo el sistema es un riesgo de seguridad y privacidad, y Wayland lo restringe.
- Plataformas que no sean Linux con Hyprland.
- Pausar automáticamente con apps en pantalla completa o durante reuniones y
  llamadas. Para esos casos está la posposición limitada.
- Cuentas, sincronización en la nube y rankings.
- Que el usuario configure las reglas de aprobar o fallar (precisión mínima,
  intentos). Los valores por defecto de arriba son el producto.

## Ideas para más adelante

- Contenido en español (ñ, tildes, ¿ ¡) con compose ("por ahora no"): se enseñaría con
  secuencias de compose (ñ = compose, `~`, `n`) y un ajuste para activarlo.

[yechiam]: https://doi.org/10.1518/hfes.45.4.671.27085
[baddeley]: https://doi.org/10.1080/00140137808931764
[bonstrup]: https://pmc.ncbi.nlm.nih.gov/articles/PMC6482074/
[gupta2022]: https://www.nature.com/articles/s41539-022-00140-z
[gupta2026]: https://www.nature.com/articles/s41598-026-52702-5
[feit]: https://userinterfaces.aalto.fi/how-we-type/
[dhakal]: https://userinterfaces.aalto.fi/136Mkeystrokes/
[eric]: https://files.eric.ed.gov/fulltext/ED018613.pdf
[keybr]: https://github.com/aradzie/keybr.com
[stretchly]: https://github.com/hovancik/stretchly
