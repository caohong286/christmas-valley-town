import * as THREE from "three";

const fabric = new THREE.MeshStandardMaterial({ color: 0xbb202a, roughness: .79 });
const fur = new THREE.MeshStandardMaterial({ color: 0xfff2dd, roughness: .96 });
const leather = new THREE.MeshStandardMaterial({ color: 0x211a25, roughness: .8 });
const skin = new THREE.MeshStandardMaterial({ color: 0xf3bc8d, roughness: .8 });
const gold = new THREE.MeshStandardMaterial({ color: 0xffc253, metalness: .33, roughness: .42 });
const sphere = new THREE.SphereGeometry(1, 12, 8);
const box = new THREE.BoxGeometry(1, 1, 1);

function part(parent, geometry, material, position, scale) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  parent.add(mesh);
  return mesh;
}

export function makeSanta() {
  const root = new THREE.Group();
  root.name = "Santa";
  root.position.set(-3.55, .49, 9.74);
  const body = new THREE.Group();
  root.add(body);
  part(body, sphere, fabric, [0, .57, 0], [.255, .265, .166]);
  part(body, sphere, fur, [0, .405, .012], [.252, .043, .152]);
  part(body, sphere, leather, [0, .49, .016], [.262, .049, .166]);
  part(body, box, gold, [0, .492, .178], [.117, .080, .030]);
  part(body, box, leather, [0, .492, .195], [.070, .044, .012]);
  part(body, sphere, fur, [0, .765, 0], [.171, .064, .131]);
  part(body, sphere, skin, [0, .865, .008], [.136, .137, .123]);
  part(body, sphere, fur, [0, .818, .098], [.133, .124, .087]);
  part(body, sphere, fur, [-.056, .844, .141], [.068, .032, .032]).rotation.z = .22;
  part(body, sphere, fur, [.056, .844, .141], [.068, .032, .032]).rotation.z = -.22;
  part(body, sphere, skin, [0, .869, .138], [.041, .035, .033]);
  for (const side of [-1, 1]) {
    part(body, sphere, leather, [side*.047, .906, .112], [.014, .015, .010]);
    part(body, sphere, fur, [side*.046, .934, .106], [.028, .011, .012]);
  }
  part(body, sphere, fur, [0, .977, .002], [.152, .040, .141]);
  const hat = part(body, new THREE.ConeGeometry(1, 1, 13), fabric, [.027, 1.07, -.008], [.147, .187, .143]);
  hat.rotation.z = -.25;
  part(body, sphere, fur, [.058, 1.16, -.008], [.044, .044, .044]);

  const arms = [], legs = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side*.2, .72, 0);
    arm.rotation.z = side*.28;
    body.add(arm);
    part(arm, sphere, fabric, [0, -.107, 0], [.082, .14, .079]);
    part(arm, sphere, fur, [0, -.218, .006], [.08, .043, .079]);
    part(arm, sphere, leather, [0, -.267, .014], [.064, .061, .064]);
    arms.push(arm);
    const leg = new THREE.Group();
    leg.position.set(side*.106, .382, 0);
    body.add(leg);
    part(leg, sphere, fabric, [0, -.125, 0], [.087, .138, .08]);
    part(leg, sphere, leather, [0, -.293, .048], [.096, .085, .141]);
    legs.push(leg);
  }
  return { root, body, arms, legs, role: "santa", since: -100 };
}

export function animateSanta(santa, time) {
  const age = time - santa.since;
  const strength = age >= 0 && age < 6.5 ? Math.min(age*4, (6.5-age)*3, 1) : 0;
  const beat = age * 6.5;
  const sway = Math.sin(beat);
  santa.body.position.set(.086*sway*strength, .16*Math.abs(sway)*strength, 0);
  santa.body.rotation.set(.12*sway*strength, .37*Math.cos(beat)*strength, .17*sway*strength);
  for (const [i, arm] of santa.arms.entries()) {
    const side = i === 0 ? -1 : 1;
    arm.rotation.set(.53*Math.cos(beat+side)*strength, 0,
      side*(.28+(.95+.53*Math.sin(beat+side))*strength));
    santa.legs[i].rotation.x = .76*Math.sin(beat+side*Math.PI/2)*strength;
  }
}

