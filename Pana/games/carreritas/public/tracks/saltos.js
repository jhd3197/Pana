// i18n-ignore-file: sector and place names stay Spanish.
import * as THREE from 'three';
import { TRACK_DEFINITIONS } from '../track-definitions.js';
import { route, crossfall } from './saltos-layout.js';
import { environment, scenery } from './saltos-world.js';

export default {
  ...TRACK_DEFINITIONS.find(track => track.id === 'saltos'),
  points: route, hw: 9, lineU: .015, layered: true, crossfall,
  previewBounds: [[-400, 0, -340], [405, 115, 310]],
  walls: false, chevrons: false, cameraHeight: 5.35, drivingEffects: true,
  sectors: [[0, 'Las Brisas'], [.099, 'El Caracol'], [.365, 'El Balcón'],
    [.481, 'Dos Chorros'], [.64, 'El Salto'], [.762, 'El Faro'], [.863, 'La Culebra']],
  ramps: [{ u: .679, len: 18, hw: 5.1, h: 3.6, followRoad: true }],
  items: {
    boxes: [.055, .173, .28, .402, .509, .62, .747, .855, .967],
    boxLanes: [-6, -2, 2, 6],
    coins: [.023, .064, .088, .118, .146, .193, .223, .25, .294, .331, .36, .38,
      .417, .46, .486, .531, .55, .582, .606, .663, .728, .77, .812, .84, .877, .914, .937, .98],
    padColor: 'green',
    pads: [
      { u: .035, off: -3, w: 7, l: 11 }, { u: .076, off: 0, w: 12, l: 14 },
      { u: .159, off: -4, w: 5, l: 12 }, { u: .235, off: 4, w: 5, l: 12 },
      { u: .344, off: 0, w: 11, l: 15 }, { u: .472, off: 0, w: 6, l: 9 },
      { u: .563, off: -3, w: 6, l: 11 }, { u: .674, off: 0, w: 10, l: 13 },
      { u: .782, off: 0, w: 7, l: 11 }, { u: .926, off: 0, w: 8, l: 11 },
      { u: .993, off: 0, w: 8, l: 15 },
    ].map(pad => ({ ...pad, featured: true })),
  },
  palette: {
    skySeed: 37, cloudCover: .36, horizon: 0xffecd3, skyTop: 0x1679e6,
    sunDirection: new THREE.Vector3(-.48, .66, .43).normalize(),
    hemiSky: 0xd3e9ff, hemiGround: 0x77a8ac, hemiInt: 1.6,
    sun: 0xffdf9b, sunInt: 2.65, ground: 0x53b957, track: 0x425269, dune: 0, fog: [150, 1100],
  },
  environment, scenery,
};
