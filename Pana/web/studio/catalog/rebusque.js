import { object } from './objects.js';
import { SHOPS, STAGES } from '../models/rebusque-definitions.js';

const common={source:'/studio/models/rebusque.js',usedBy:['Pana Studio'],pack:'rebusque',tags:['Rebusque','barrio','prototipo'],dependencies:['/studio/models/rebusque-definitions.js']};
export const REBUSQUE=STAGES.map((name,i)=>object({...common,
  id:i===1?'rebusque-board':`rebusque-board-${i+1}`,name:`Rebusque · ${name}`,
  category:'Mapas',factory:'createRebusqueBoard',previewOptions:{level:i+1},
  description:'Barrio de 14,4 m con colina, mirador, estanque y puente. 24 casillas y 12 negocios. Animación: barquito, agua y banderines. Concepto visual sin partida.',
}));
for(const [shop,name] of SHOPS) for(let level=1;level<=3;level++) REBUSQUE.push(object({...common,
  id:`rebusque-${shop}-${level}`,name:`${name} · nivel ${level}`,category:'Objetos',
  factory:'createRebusqueShop',previewOptions:{shop,level},
  description:'Negocio de Rebusque. Vista de estudio del mismo modelo que aparece en la maqueta del barrio.',
}));
