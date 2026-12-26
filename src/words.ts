// Stage 1 word lists: lowercase a-z only (no ñ, accents, ¿¡ü). Modest on purpose.
const split = (s: string): string[] => s.split(/\s+/).filter(Boolean);

export const SPANISH_WORDS: string[] = split(`
a al ala algo alma amor ano ante aqui asi aun ave bajo bien boca buen cada calle cama campo cara
carta casa caso cerca cien claro cosa cual cuando dar dato de debe dedo del dia dice dar dentro
desde dos duda el ella en entre era esa ese eso esta este facil falda fe fin flor fue fuego gente
gran grande gusta ha hace hay hasta hecho hijo hoja hola hora hoy idea ir isla jefe joven juego
junto la lado largo las leer lejos letra libro lindo lista llama lo los luego luz madre mal malo
mano mar mas mesa mi mil mis mismo modo mucho mundo muy nada nadie negro ni no noche nos nuevo
nunca o ojo otra otro paso pan para parte pero pie plan playa poco por casi pude que quien rapido
rio rojo sala sal salsa se sea sed seis ser si siete sin sobre sol solo su sus tarde te tema tengo
tiene tipo todo tres tu un una uno usa va vamos vez vida viejo vive voy y ya yo zona dedos fila
silla sale seria sede desde dale pide dime diez dos idea ideal ese aire arte avisa base bola cable
cena cine clase coche copia dado dolor hielo isla jugar lana lugar lunes mapa nube ola papel pelo
perro piso pluma rama red reloj rosa ruta seco sed sigue tabla taza techo tela tren uva vaso vela
verde vino viento zapato calor comer correr dulce feliz fuerte hablar hacer joya libre llave
`);

export const ENGLISH_WORDS: string[] = split(`
a able about add after all also an and any are ask at back bad bag ball be bed best big bill bit
black blue book both box boy but by call can car case cat city clean close cold come cool cost
could dad dark day deal deep did do dog done door down draw each early east easy eat end even ever
eye face fact fall far fast feel few field fill find fine fire fish five flat floor food for form
four free from full game get girl give glad go gold good great green grow had half hand hard has
have he head hear help her here high him his hold home hot how idea if in is it job just keep kid
kind knew know lake land large last late lead left less let life like line list little live long
look lot love low made make man many map may me mean met mind miss more most move much must my
name near need new next nice night no not note now of off old on once one only open or our out
over page paper part pass past pay place plan play put rain read real red rest rich ride right
ring road room run safe said salad same sat say sea see seed self sell set she ship shop short
should show side sit six sky slow small so some soon star start stay still stop sun take talk tall
tea tell ten than that the their them then there these they thing think this time to today told
too top tree try turn two under until up use very walk want warm was watch water way we well went
were west what when where which while white who why will wind wish with word work world would
write year yes yet you your zero zone flask lad lass dad fad ask
`);
