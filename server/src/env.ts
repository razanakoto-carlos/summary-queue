import { config } from 'dotenv';                   // la fonction qui lit un fichier .env

config({
  path: new URL('../.env', import.meta.url),    // adresse calculée depuis CE fichier : src → server → racine
  quiet: true,                                     // pas de message dans le terminal
});