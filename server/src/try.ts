import { summarize } from "./summarize.ts";

const text = 'Redis est une base de données qui garde tout en mémoire. ' +
  'Elle est très rapide et sert souvent de file d’attente entre programmes.';

console.log(await summarize(text))