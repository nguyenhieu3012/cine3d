// cine3d pack: PHÒNG MÔ PHỎNG / THE SIM CUBE (3D STEM Disaster & Engineering Education)
import * as THREE from 'three';
import { buildSimStage } from './stage_sim.js';

function makeSimAnchor() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  return {
    name: 'anchor',
    root,
    body,
    R: 0.2,
    headY: 0,
    faces: { neutral: {} },
    poses: { rest: { l: [0, 0, 0], r: [0, 0, 0] } },
    headWorld(out = new THREE.Vector3()) {
      return out.set(0, 0, 0);
    },
    apply() {},
  };
}

export const SIM_PACK = {
  tone: 'neutral',
  outline: false,
  defaultSet: 'sim',
  defaultCast: ['anchor'],
  sets: { sim: buildSimStage },
  chars: { anchor: makeSimAnchor },
};
