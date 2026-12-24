// Lightweight metadata. Constructors stay in tracks/<id>.js.
// Public circuits can be part of Copa Pana or stand alone.
import { loc } from '../../../engine/i18n.js';
import { WATER_TRACKS } from './tracks/water-track-definitions.js';
const { PREMIUM_TRACKS = [] } = await import('./premium-tracks.js').catch(() => ({}));
export const TRACK_DEFINITIONS = [
  { id:'estadio',name:'El Estadio', // i18n-ignore: track names stay Spanish
  blurb:loc('Un gran premio técnico: frenadas, chicanas, horquillas y la recta de las tribunas.'), },
  { id:'llanos',name:'Los Llanos', // i18n-ignore: track names stay Spanish
  blurb:loc('Salta por el aro del toro y enciende las cuerdas del puente de arpas.'), },
  ...WATER_TRACKS,
  {id:'galipan', kitPieces:['car','air'], name:'Galipán de noche', blurb:loc('Sube de noche por la montaña entre chalets iluminados y asómate al mirador con Caracas brillando abajo.')}, // i18n-ignore: track names stay Spanish
  {id:'saltos', name:'Salto Turquesa', blurb:loc('Cruza el puente de cristal y salta por los dos aros de turbo.')}, // i18n-ignore: track names stay Spanish
  ...PREMIUM_TRACKS,
];
