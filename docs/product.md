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
- La ñ y las tildes se enseñan como secuencias de compose, como parte del curso
  (por ejemplo ñ = compose, `~`, `n`).

## Personalidad

Un entrenador exigente: corto, seco, directo. Sin emojis ni festejos exagerados.

| Momento | Ejemplo |
|---|---|
| Pasás | "96%. Bien. La ñ sigue floja." |
| Fallás | "88%. No alcanza. Otra vez." / "Intento 2 de 3." |
| Posponés | "Pospuesto. Te queda 1." |
| Subís de etapa | "Fundamentos completos. Ahora, palabras reales." |

## Los cuatro momentos

1. **Diagnóstico**: medir tu punto de partida y tu avance cada tanto. No te
   saltea etapas: sirve para ver cuánto mejoraste. Al inicio avisa que al
   principio vas a tipear mucho más lento que hoy, y que es esperable.
2. **Aprendizaje**: una sesión guiada diaria y corta (15 a 30 min) que elegís hacer vos.
3. **Interrupción**: ejercicios cortos (30 a 60 s) que la app te impone. Es el
   corazón del producto.
4. **Progreso**: ver cómo avanzás por las etapas.

## Reglas de la interrupción

- Aparece una vez por hora, sin límite diario, y solo después de unos segundos
  sin actividad en el teclado, nunca en medio de una frase.
- Se puede posponer 2 veces; cada vez vuelve a los 15 minutos. Después el
  ejercicio es obligatorio.
- Lo pasás al llegar a una precisión mínima (por ejemplo 95%). La velocidad se
  registra.
- Si fallás, lo repetís, hasta 3 intentos. Después del tercero la app te deja
  ir, anota el fallo y ese punto débil vuelve antes.
- Si el ejercicio queda en pantalla más de 3 minutos seguidos, se esconde solo
  y cuenta como no aprobado. Es la salida de emergencia: mientras está abierto,
  el teclado y los atajos del sistema quedan bloqueados.
- Durante el ejercicio puede aparecer una señal sorpresa en pantalla. Solo la
  atrapás si estás mirando la pantalla y no el teclado (ver Yechiam 2003).

## Etapas

| Etapa | Qué aprendés | Para pasar |
|---|---|---|
| 1. Fundamentos | Posición de los dedos, fila guía, un dedo por tecla, una fila a la vez | Todas las letras con ≥95% de precisión |
| 2. Fluidez | Palabras y frases reales, mayúsculas, tildes y ñ con compose | Texto real con ≥95% y una velocidad mínima |
| 3. Símbolos | Puntuación, código, comandos de terminal | Snippets y comandos con ≥93% |
| 4. Velocidad | Subir las ppm sin perder precisión | Llegar a la meta personal |

Los umbrales de cada etapa son estimaciones iniciales, a ajustar con el uso.

Tipos de ejercicio por etapa:

- Etapa 1: repaso de la lección y teclas débiles. Todavía no podés con texto real.
- Etapas 2 y 3: teclas débiles y texto real corto (una frase, un snippet, un comando).
- Etapa 4: se suman desafíos cortos de velocidad.

Después de la etapa 4 las interrupciones siguen como **mantenimiento**, para no
perder la habilidad (Baddeley y Longman midieron una pérdida de cerca del 30% de
velocidad después de un mes sin practicar).

## Contenido

Español (ñ, tildes, ¿ ¡), inglés, símbolos de código y comandos de terminal.

## Metodología de aprendizaje y evidencia

| Decisión | Evidencia |
|---|---|
| Practicar en la vida diaria, no solo en lecciones, y seguir después de aprender | Quienes hacen un curso vuelven a mirar el teclado porque al principio es más rápido (*melioration*). Tipear sin mirar redujo la velocidad inicial cerca de un 90%. Quien más tipeó mirando, más recae. [Yechiam et al. 2003][yechiam] |
| Señal sorpresa en pantalla durante los ejercicios | Una tarea secundaria en pantalla que castigaba levemente no mirarla mejoró el aprendizaje del tipeo sin mirar (d ≈ 0,84). [Yechiam et al. 2003][yechiam] |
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

No hay más ajustes por ahora. El panel se abre desde el lanzador de apps de
Omarchy (entrada "tekla") y muestra una tarjeta de muestra que cambia en vivo
mientras se ajusta.

Las reglas del entrenamiento (precisión mínima, intentos, posposiciones,
frecuencia) no se configuran: ver "Fuera del alcance".

## Fuera del alcance (a propósito)

- Capturar lo que se tipea fuera de los ejercicios de la app. Un keylogger de
  todo el sistema es un riesgo de seguridad y privacidad, y Wayland lo restringe.
- Plataformas que no sean Linux con Hyprland.
- Pausar automáticamente con apps en pantalla completa o durante reuniones y
  llamadas. Para esos casos está la posposición limitada.
- Cuentas, sincronización en la nube y rankings.
- Que el usuario configure las reglas de aprobar o fallar. Los valores por
  defecto de arriba son el producto; la configuración se agrega solo si el uso
  real muestra que hace falta.

## Ideas para más adelante

- Más ajustes pedidos y postergados ("bueno no vamos a gregar nada de eso por
  ahora"): el tiempo de inactividad, la cantidad de posposiciones y si bloquea
  el escritorio o no. Falta definir qué significa cada uno.

- Pruebas de transferencia: cada tanto, un texto real y largo para medir si la
  habilidad pasa al uso diario.
- Ejercicios armados con el código de tus repos y los comandos que más usás,
  filtrando secretos.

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
