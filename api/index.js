// Fonction Vercel unique : toute requête /api/* est servie par l'app Express du dossier server/
export { default } from '../server/dist/index.js';
