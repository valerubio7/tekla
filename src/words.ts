// Stage 1 word list (English): lowercase a-z only. Modest on purpose.
const split = (s: string): string[] => s.split(/\s+/).filter(Boolean);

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

// Stage 2 (lessons 17-19): common lowercase words, a-z only. Rich in th/he/in/er/an/re/on/at.
export const COMMON_WORDS: string[] = split(`
about after again always another answer around because before better between big bring build
carry change children city come could country dinner early enough every father feel friend
from give great hand have heart here house into just keep know large later learn letter light
little live long make many matter member mother never number other paper people place plant
point power quick read really remember right river school second should small something sound
spring still story street strong study system table thank their there these they thing think
this those thought three through together under until water weather were what when where
which while whole will with without wonder world would write year young another any on at
her he in an then than other rather other father mother brother either another weather
nothing anything within interest answer winter summer under over after never ever water
`);

// Lesson 18: names, places, days/months and "I" (letters only).
export const CAPITAL_WORDS: string[] = split(`
I Anna Ben Carlos David Emma Frank Grace Henry Iris Jack Kate Liam Maria Noah Olivia Paul
Rose Sam Tom Vera Will London Paris Spain France Texas Boston Chicago Canada Mexico Italy
Monday Tuesday Friday Sunday January March April June July August May October
`);

// Lesson 19: realistic full sentences (A-Z a-z space . , ' only), 17-45 chars.
export const SENTENCES: string[] = [
  "I don't think it's ready, but we can try.",
  "It's late.",
  "We can try again.",
  "I'm at home now.",
  "Thank you for the help.",
  "She said that it was fine.",
  "They went to the river.",
  "Let's start with the first one.",
  "I can't find my keys.",
  "The weather is nice today.",
  "He wants to read a book.",
  "Please call me when you're there.",
  "It was a long day, but a good one.",
  "We don't know the answer yet.",
  "My father works in the city.",
  "Don't forget the water.",
  "After dinner, we watch a film.",
  "I think they're coming soon.",
  "That's what I meant.",
  "You can sit here, if you want.",
  "The children play in the garden.",
  "Write the letter before Friday.",
  "I'm sure it's fine.",
  "She didn't see the other door.",
  "Where were you this morning.",
  "Everything will be better then.",
];
