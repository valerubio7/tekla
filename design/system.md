# tekla — Sistema visual

Estado: v0. Sistema inicial definido por el usuario a partir de las maquetas;
no hay todavía código de producción que lo use (la app actual usa
`src/styles.css` con valores provisorios).

Fuentes de cada decisión:

- Tarjeta y movimiento: `design/floating-exercise/04-desde-arriba-al-centro.html`
- Paleta y tipografía: `design/identidad-maquina/03-oscura-detalle-verde.html`
  (superficie "Grafito neutro", acento "Salvia olivo")
- Logo: `design/identidad-maquina/01-logo-tecla-k.html`, dirección C
  ("Golpe de tinta"), en el color del acento

## Principios

- La tarjeta es neutra y oscura. El verde salvia es solo un detalle: nunca
  rellena superficies grandes.
- Los colores son roles, no valores fijos: la app puede tomarlos de esta paleta
  por defecto o del tema de Omarchy del usuario, según el tema elegido en la
  configuración ("Por defecto" u "Omarchy")
  (`docs/product.md`, "Configuración").
- El estado nunca depende solo del color: siempre lo acompaña el texto del
  entrenador.

## Colores

Paleta por defecto (roles semánticos).

| Token | Valor | Uso |
|---|---|---|
| `--surface` | `#161616` | Fondo de la tarjeta (se aplica al 50% de opacidad) |
| `--border` | `#4a4a4a` | Borde de la tarjeta |
| `--text-typed` | `#f0f0f0` | Texto ya escrito |
| `--text-pending` | `#5e5e5e` | Texto que falta escribir (2,7:1: por debajo del mínimo WCAG de 3:1 para texto grande; elegido así a propósito por el usuario) |
| `--cursor` | `#a8bf8f` | Letra actual (igual al acento) |
| `--error` | `#ff6370` | Tecla equivocada |
| `--success` | `#a8bf8f` | Aprobado (igual al acento) |
| `--coach` | `#d4d4d4` | Línea del entrenador |
| `--secondary` | `#a8a8a8` | Contador de intentos, etiquetas |
| `--accent` | `#a8bf8f` | Foco, botón principal, filete superior, logo |

Contraste medido contra el fondo efectivo (la tarjeta al 50% sobre un
escritorio oscuro `#1a1b26`): todos los roles pasan WCAG AA salvo `--text-pending` (2,7:1, decisión del usuario). Sobre un
escritorio claro (`#f5f5f5`) no pasa ninguno; es una limitación de la opacidad
del 50%, pendiente de resolver antes de publicar.

### Correspondencia con temas de Omarchy

En Omarchy, la fuente de colores por defecto es el tema activo, no esta
paleta. El nombre lo da `omarchy theme current` (en esta máquina: Matte Black)
y los colores están en `colors.toml` del tema
(`/usr/share/omarchy/themes/<tema>/` o `~/.config/omarchy/themes/<tema>/`).
Esta paleta queda para sistemas sin Omarchy y como respaldo. El tema se lee
al arrancar tekla; un cambio de tema se aplica en el próximo arranque. El logo
de la tarjeta usa `--accent`, así que también toma el color del tema.

Rol → clave de `colors.toml`. Copiar el tema tal cual no alcanza: varios temas
fallan contraste o cambian el significado (en Matte Black `green` es ámbar), así
que tekla tiene que corregirlo. Resultado de la prueba con 8 temas: solo
Gruvbox pasa todos los roles; en casi todos falla `--text-pending`, y en
Vantablack rojo, verde y amarillo son grises.

| Rol | Clave |
|---|---|
| `--surface` | `background` |
| `--border` | `muted` |
| `--text-typed` | `foreground` |
| `--text-pending` | `dark_foreground` |
| `--cursor`, `--accent`, `--success` | `accent` |
| `--error` | `red` (si no es rojizo, `#ff6370`) |
| `--coach` | `light_foreground` |
| `--secondary` | `muted` |

Igual que en la paleta por defecto, el aprobado usa el acento y el entrenador
es casi neutro. Corrección: cada rol se acerca a `foreground` hasta cumplir su
mínimo contra `background` (texto, entrenador y secundario 4,5:1; acento,
cursor y error 3:1; pendiente 2,7:1).

## Tipografía

| Token | Valor | Uso |
|---|---|---|
| `--font-typewriter` | `"Courier Prime", "IBM Plex Mono", "Courier New", "Nimbus Mono PS", "Liberation Mono", monospace` | Todo el texto de la tarjeta |
| `--text-exercise` | `30px` / `line-height: 1.5` | Texto del ejercicio |

Las líneas del ejercicio van centradas, también con varias líneas, con
reparto parejo (`text-wrap: balance`).

En la app real la fuente se incluye en el programa (candidata: Courier Prime,
licencia OFL), para no depender de lo instalado.

## Espaciado y tamaño de la tarjeta

| Token | Valor | Uso |
|---|---|---|
| `--card-padding` | `104px 64px 56px` | Relleno interno. Arriba es mayor para dejar libre la franja del logo (44 px a 20 px del borde) y que el texto quede centrado mientras la línea del entrenador está vacía |
| `--card-min-width` | `560px` | Ancho mínimo |
| `--card-max-width` | `1060px` | Ancho máximo; después el texto baja de línea |

Ancho y alto se adaptan al texto (`width: fit-content`).

Con un radio mayor que 0, el relleno y los elementos de las esquinas se
corren hacia adentro para no quedar recortados: relleno
`calc(104px + r*.3) calc(64px + r*.25) calc(56px + r*.25)`; logo y
"Posponer" desplazados `r*.3` desde su posición con radio 0 (una esquina
redonda de radio r corta unos 0,29r de una esquina recta).

## Bordes y radio

| Token | Valor | Uso |
|---|---|---|
| `--card-radius` | `0px` | Esquinas de la tarjeta; configurable por el usuario |
| `--card-border` | `1px` | Borde de la tarjeta |
| `--card-rule` | `3px` | Filete superior en el color del acento. Va dentro de la tarjeta, que lo recorta a sus esquinas (`overflow: hidden`): una franja de 3 px no puede llevar un radio mayor por sí misma |
| `--focus-ring` | `3px`, desplazamiento `3px` | Foco visible en el color del acento |

## Superficie y fondo

| Token | Valor | Uso |
|---|---|---|
| `--card-opacity` | `0.92` | Opacidad de la tarjeta. Era 0.5 en las maquetas; en la app real se veía demasiado transparente sobre un escritorio de verdad |
| `--backdrop-dim` | `0` | Oscurecimiento del escritorio |
| `--backdrop-blur` | `5px` | Desenfoque del escritorio. En la app lo hace Hyprland: tekla aplica una layer_rule con `blur` y, mientras la tarjeta está visible, baja el desenfoque global a tamaño 3 y 1 pasada, alarga los fundidos de capa (entrada 700 ms, salida 500 ms) y restaura los valores del usuario al esconderla |

## Sombras

| Token | Valor | Uso |
|---|---|---|
| `--card-shadow` | `0 40px 120px #000c, 0 0 0 1px #000` | Sombra de la tarjeta |

## Movimiento

| Token | Valor | Uso |
|---|---|---|
| `--enter-duration` | `1000ms` | Entrada: baja desde el borde superior y se asienta en el centro |
| `--enter-ease` | `cubic-bezier(.22,1.1,.36,1)` | "Resorte suave", leve rebote |
| `--exit-duration` | `600ms` | Salida: vuelve a subir |
| `--exit-ease` | `cubic-bezier(.4,0,1,1)` | Acelera al salir, pero se mueve desde el principio (con `.5,0,.75,0` la tarjeta casi no se movía los primeros 400 ms y después desaparecía de golpe) |
| `--error-flash` | `450ms ease-out` | Destello del borde en rojo ante una tecla equivocada |

Con `prefers-reduced-motion: reduce`, la tarjeta aparece en su lugar sin
recorrido y el destello de error no se anima.

## Componentes

- **Tarjeta del ejercicio**: superficie al 50%, borde neutro, filete superior
  en acento, logo C de 44px en la esquina superior derecha.
- **Interior de la tarjeta** (`design/interior-tarjeta/04-combinada.html`):
  solo el texto en el centro; logo arriba a la derecha; "Posponer (quedan N)"
  como texto subrayado abajo a la derecha (oculto cuando quedan 0); el tiempo
  restante abajo a la izquierda, solo en los últimos 30 s; sin aviso de
  "Teclado bloqueado".
- **Línea del entrenador**: debajo del texto, con dos líneas reservadas para que
  la tarjeta no cambie de tamaño; la respuesta se tipea letra por letra (34 ms
  por letra; inmediata con movimiento reducido).
- **Entrada del texto**: el texto del ejercicio se tipea solo al entrar la
  tarjeta (450 ms de pausa, 30 ms por paso, máximo ~2 s), con el espacio
  completo reservado desde el principio.
- **Letra actual**: color del acento, subrayado de 3px separado 6px. Parpadea
  como un cursor: fijo mientras se tipea y 500 ms después de cada tecla, luego
  530 ms visible / 530 ms oculto (`step-end`). Fijo con movimiento reducido.
- **Estados de la tarjeta**: error → la letra actual como bloque macizo en
  `--error` con el texto en `--surface`, y el borde en `--error` con destello;
  intento fallido → borde punteado `--secondary` y marca ✕ junto al
  entrenador; aprobado → borde y línea del entrenador en `--success` con marca
  ✓. Las marcas ✓/✕ y la forma distinguen los estados sin depender del color.
- **Logo**: dirección C, "golpe de tinta" (sello con la K recortada), dibujado
  como SVG con `currentColor`, en el color del acento.
  - Piezas: símbolo; logo con el nombre "tekla" (dibujado con trazos, no
    depende de la fuente); versión simplificada para 16 px (K más gruesa, sin
    sombra ni gotas).
  - Sobre oscuro: tinta `--accent` (`#a8bf8f`), contorno `--secondary`.
  - Sobre papel claro (`#f1ead6`): tinta salvia oscura `#566b40` (contraste
    4,9:1), contorno `#14160c`. Propuesta, pendiente de confirmar.
  - Una sola tinta (sin color): blanco `#f0f0f0` sobre oscuro y negro
    `#14160c` sobre claro, para impresión, monocromo e íconos del sistema.

## Pendiente

- Legibilidad sobre escritorios claros con la tarjeta al 50%.
