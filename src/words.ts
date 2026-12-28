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
