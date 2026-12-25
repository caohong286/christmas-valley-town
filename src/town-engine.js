import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { animateSanta, makeSanta } from "./santa.js";
import { trainDistanceAt } from "./train-motion.js";
import { loadTownModel } from "./load-town-model.js";

const clamp = THREE.MathUtils.clamp;
const mix = THREE.MathUtils.lerp;
const up = new THREE.Vector3(0, 1, 0);
const rollAxis = new THREE.Vector3(0, 0, -1);

export async function loadTown(canvas, capture = false) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: capture, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10203f);
  scene.fog = new THREE.FogExp2(0x233856, .0075);
  const camera = new THREE.PerspectiveCamera(57, 1, .055, 530);
  const fill = new THREE.HemisphereLight(0xc6deff, 0x435c87, 1.36);
  const moon = new THREE.DirectionalLight(0xc2d9ff, 1.87);
  moon.position.set(-18, 35, -14);
  const soft = new THREE.DirectionalLight(0xffd6a3, .29);
  soft.position.set(8, 10, 26);
  scene.add(fill, moon, soft);

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [model, layout] = await Promise.all([
    loadTownModel(loader, "./town.glb?v=4"),
    fetch("./town.json?v=4").then((r) => {
      if (!r.ok) throw new Error("场景数据暂时不可用");
      return r.json();
    }),
  ]);
  const world = model.scene;
  scene.add(world);
  const treeTime = { value: 0 };
  const node = (name) => {
    const item = world.getObjectByName(name);
    if (!item) throw new Error("缺少场景节点 " + name);
    return item;
  };
  const materials = new Set();
  let treeStar;
  world.traverse((item) => {
    if (!item.isMesh) return;
    materials.add(item.material);
    if (item.material.name === "MAT_Tree_Star") treeStar = item;
  });
  for (const material of materials) {
    const name = material.name;
    if (name.startsWith("MAT_Snow")) {
      material.color.set(name.includes("Path") ? 0xa1badd : name.includes("Ground") ? 0xacbfda : 0xc9dbf0);
      material.roughness = .93;
    }
    if (name.includes("Mountain")) material.color.set(0x607baf);
    if (name.includes("Ice")) {
      material.color.set(0x366e9a);
      material.metalness = .16;
      material.roughness = .25;
    }
    if (/Moon|Stars/.test(name)) material.fog = false;
    if (/Rail|Wheel|Metal|Ferris|Ornament/.test(name)) material.metalness *= .42;
    if (name.includes("Fairy")) material.emissiveIntensity *= .76;
    if (name.includes("Window")) material.emissiveIntensity *= 1.3;
    if (name === "MAT_Tree_GarlandBulb") animateGarland(material, treeTime);
    if (name === "MAT_Tree_Star") material.emissiveIntensity *= 2.35;
  }

  const halos = glowTexture();
  world.updateMatrixWorld(true);
  const starlight = makeTreeStarlight(scene, halos, treeStar);
  const sparkle = [];
  for (const [x, y, z, color, size] of [
    [-10, 4.63, -10.3, 0xffc971, 2.7],
    [.5, 2.87, 9.44, 0xffcd80, 2.1],
    [-5.2, 2.87, 9.44, 0xffcd80, 2.1],
  ]) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: halos, color, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
    sprite.scale.setScalar(size);
    sprite.position.set(x,y,z);
    scene.add(sprite);
    sparkle.push(sprite);
  }
  const plazaLight = new THREE.PointLight(0xffb65f, 39, 15, 2);
  plazaLight.position.set(.5, 4, 3);
  const stationLight = new THREE.PointLight(0xffc277, 21, 9, 2);
  stationLight.position.set(-4, 2.2, 9);
  scene.add(plazaLight, stationLight, snowfall());

  world.updateMatrixWorld(true);
  const wheel = node("FAIR_Wheel");
  const wheelBase = wheel.quaternion.clone();
  const gondolas = wheel.children.filter((child) => child.name.startsWith("FAIR_Gondola_"));
  if (gondolas.length !== 10) throw new Error("摩天轮吊厢数量不完整");
  const gateArms = ["N", "S"].map((side) => node("CROSS_Barrier_" + side + "_Arm"));
  const units = layout.units.map(node);
  const couplers = units.slice(1).map((_, i) => node("TRAIN_Coupler_0" + (i + 1)));
  const wheelsets = [], rods = [];
  for (const [i, unit] of units.entries()) {
    for (const label of i === 0 ? ["F", "R", "P"] : ["F", "R"]) {
      const o = node(unit.name + "_Wheelset_" + label);
      wheelsets.push({ o, q: o.quaternion.clone(), r: i ? .17 : label === "P" ? .15 : .26 });
    }
  }
  for (const side of ["L", "R"]) {
    const rod = node("TRAIN_Loco_SideRod_" + side);
    const front = node("TRAIN_Loco_CrankPin_" + side + "_F");
    const rear = node("TRAIN_Loco_CrankPin_" + side + "_R");
    const f = locoPoint(front), r = locoPoint(rear);
    rods.push({ rod, front, rear, bias: rod.position.clone().sub(f.add(r).multiplyScalar(.5)) });
  }
  function locoPoint(o) { return units[0].worldToLocal(o.getWorldPosition(new THREE.Vector3())); }

  const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });
  function clickTarget(root, radius, height) {
    const target = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 6), hitMaterial);
    target.position.y = height;
    root.add(target);
    return target;
  }
  const roles = ["man", "woman", "child", "woman", "man", "child"];
  const villagers = layout.figures.map((name, index) => {
    const root = node(name);
    const arm = node(name + "_Arm");
    const role = roles[index % roles.length];
    root.scale.multiplyScalar({ man: 1.12, woman: 1.0, child: .70 }[role]);
    const target = clickTarget(root, .38, .39);
    return { root, arm, target, role, since: -100 };
  });
  const santa = makeSanta();
  world.add(santa.root);
  santa.target = clickTarget(santa.root, .55, .57);
  const people = [...villagers, santa];
  const clickTargets = people.map((o) => o.target);
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function pick(clientX, clientY) {
    const bounds = canvas.getBoundingClientRect();
    pointer.set((clientX - bounds.left) * 2 / bounds.width - 1, 1 - (clientY - bounds.top) * 2 / bounds.height);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(clickTargets, false).find((o) => o.distance < 13);
    return hit && people.find((o) => o.target === hit.object);
  }

  const route = layout.route.map((coords) => new THREE.Vector3(...coords));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), forward = new THREE.Vector3(), right = new THREE.Vector3(), vertical = new THREE.Vector3();
  const matrix = new THREE.Matrix4(), roll = new THREE.Quaternion();
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  function at(s, target) {
    const i = clamp(s / layout.routeStep, 0, route.length - 1.001);
    const start = Math.floor(i);
    return target.copy(route[start]).lerp(route[start + 1], i - start);
  }
  const steam = makeSteam(scene);
  const snow = scene.getObjectByName("Snowfall");
  const stationStop = layout.stationStop ?? 114.277;
  let crossing = "open";
  let locomotiveDistance = 0;
  function simulate(time, startDistance = 61) {
    const turn = time * .065;
    wheel.quaternion.copy(wheelBase).multiply(roll.setFromAxisAngle(rollAxis, turn));
    for (const gondola of gondolas) gondola.quaternion.setFromAxisAngle(rollAxis, -turn);
    const travel = trainDistanceAt(time, startDistance, stationStop);
    locomotiveDistance = travel;
    const rear = travel - layout.spacing.at(-1) - 1.4;
    const gateStart = layout.crossing - 18;
    const gateEnd = layout.crossing + 1.5;
    const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    const shut = ease((travel - gateStart) / 5.0) * (1 - ease((rear - gateEnd) / 5.0));
    crossing = shut > .97 ? "closed" : shut > .01 ? "moving" : "open";
    for (const gate of gateArms) gate.rotation.z = mix(1.42, 0, shut);
    const running = travel >= 14 && travel < layout.portalOut + layout.spacing.at(-1) + 4;
    units.forEach((unit, i) => {
      const s = travel - layout.spacing[i];
      const half = layout.wheelbases[i] * .5;
      at(s + half, a);
      at(s - half, b);
      unit.position.copy(a).lerp(b, .5);
      unit.position.y += layout.railTop;
      forward.copy(a).sub(b).normalize();
      right.crossVectors(forward, up).normalize();
      vertical.crossVectors(right, forward).normalize();
      unit.quaternion.setFromRotationMatrix(matrix.makeBasis(forward, vertical, right));
      unit.visible = running && s >= 2 && s <= layout.routeLength - 2;
    });
    for (const [i, coupler] of couplers.entries()) {
      const first = units[i], second = units[i + 1];
      const len = i === 0 ? 1.425 : 1.275;
      p.set(-len, .21, 0).applyQuaternion(first.quaternion).add(first.position);
      q.set(1.275, .21, 0).applyQuaternion(second.quaternion).add(second.position);
      coupler.position.copy(p).lerp(q, .5);
      forward.copy(p).sub(q).normalize();
      right.crossVectors(forward, up).normalize();
      vertical.crossVectors(right, forward).normalize();
      coupler.quaternion.setFromRotationMatrix(matrix.makeBasis(forward, vertical, right));
      coupler.visible = first.visible && second.visible;
    }
    // In the car frame the nose is +X, up is +Y, and rolling forward is about -Z.
    for (const w of wheelsets) w.o.quaternion.copy(w.q).multiply(roll.setFromAxisAngle(rollAxis, travel/w.r));
    units[0].updateMatrixWorld(true);
    for (const r of rods) {
      p.copy(locoPoint(r.front));
      q.copy(locoPoint(r.rear));
      r.rod.position.copy(p).lerp(q, .5).add(r.bias);
      r.rod.quaternion.setFromUnitVectors(forward.set(1, 0, 0), p.sub(q).normalize());
    }
    for (const [i, sprite] of sparkle.entries()) sprite.material.opacity = .48 + .1*Math.sin(time*2.1+i);
    treeTime.value = time;
    starlight.rays.material.opacity = .80 + .11 * Math.sin(time * 2.2);
    starlight.halo.material.opacity = .72 + .09 * Math.sin(time * 1.8);
    starlight.rays.material.rotation = .04 * Math.sin(time * .7);
    for (const villager of villagers) {
      const age = time - villager.since;
      villager.arm.rotation.z = age >= 0 && age < 2.8
        ? (2.14 + Math.sin(age * 15) * .32) * ease(age * 6) * ease((2.8 - age) * 3) : 0;
    }
    animateSanta(santa, time);
    snow.material.uniforms.uTime.value = time;
    updateSteam(steam, time, startDistance, stationStop, running, at, layout.railTop);
  }

  function greeting(person, time, viewer = camera.position) {
    person.since = time;
    const here = person.root.position;
    person.root.rotation.y = Math.atan2(viewer.x - here.x, viewer.z - here.z);
  }
  function height(x, z) {
    const g = layout.terrain;
    const u = clamp((x - g.x) / g.step, 0, g.w - 1.001);
    const v = clamp((z - g.z) / g.step, 0, g.d - 1.001);
    const i = Math.floor(u), j = Math.floor(v);
    const k = j * g.w + i;
    return mix(mix(g.values[k], g.values[k+1], u-i), mix(g.values[k+g.w], g.values[k+g.w+1], u-i), v-j);
  }
  function canWalk(x, z, oldX, oldZ) {
    if (x < -26 || x > 26 || z < -20 || z > 25 || Math.hypot(x,z)<2.4) return false;
    if (layout.houses.some(([cx, cz, yaw, hw, hd]) => {
      const dx=x-cx, dz=z-cz;
      return Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw)) < hw+.32 &&
        Math.abs(dx*Math.sin(yaw)+dz*Math.cos(yaw)) < hd+.32;
    })) return false;
    if (Math.hypot(x+10,z+10.3)<2.1) return false;
    if (crossing!=="open" && x>7.65 && x<10.35) {
      if (oldZ < 10.06 && z>=10.06 || oldZ > 12.93 && z<=12.93) return false;
    }
    // Keep the player off occupied track, including the curved approach.
    if (units.some((unit) => unit.visible && Math.hypot(x-unit.position.x,z-unit.position.z)<.95)) return false;
    return true;
  }
  function resize(width, height, pixelRatio = 1) {
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  return { renderer, scene, camera, villagers, people, simulate, pick, greeting, height, canWalk, resize,
    whistleAt: layout.crossing - 10,
    get crossing() { return crossing; }, get trainDistance() { return locomotiveDistance; },
    get stationStopped() { return locomotiveDistance === stationStop; } };
}

function animateGarland(material, time) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.garlandTime = time;
    shader.vertexShader = "varying vec3 garlandWorld;\n" + shader.vertexShader.replace(
      "#include <project_vertex>",
      "garlandWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>"
    );
    shader.fragmentShader = "varying vec3 garlandWorld; uniform float garlandTime;\n" +
      shader.fragmentShader.replace("#include <emissivemap_fragment>", `
        #include <emissivemap_fragment>
        float along = garlandWorld.y * .69 + atan(garlandWorld.z, garlandWorld.x) * .31831;
        float hue = fract(floor(along * 5.0) * .4);
        vec3 palette = clamp(abs(mod(hue * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
        palette = mix(vec3(.09), palette, .96);
        float pulse = pow(.5 + .5 * cos(along * 6.2831853 - garlandTime * 3.85), 3.0);
        diffuseColor.rgb = palette * .58;
        totalEmissiveRadiance = palette * (1.35 + pulse * 4.5);
      `);
  };
  material.customProgramCacheKey = () => "town-garland-flow";
}

function makeTreeStarlight(scene, glow, star) {
  const center = star
    ? new THREE.Box3().setFromObject(star).getCenter(new THREE.Vector3())
    : new THREE.Vector3(0, 18, 0);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext("2d");
  ctx.translate(96,96);
  for (let i=0; i<8; i++) {
    ctx.rotate(Math.PI / 4);
    const length = i % 2 ? 90 : 54;
    const gradient = ctx.createLinearGradient(0,0,length,0);
    gradient.addColorStop(0,"rgba(255,255,255,1)");
    gradient.addColorStop(.22,"rgba(255,255,255,.72)");
    gradient.addColorStop(.53,"rgba(255,255,255,.29)");
    gradient.addColorStop(1,"rgba(255,255,255,0)");
    ctx.fillStyle=gradient;
    ctx.beginPath();
    ctx.moveTo(0,-3.2);
    ctx.lineTo(length,0);
    ctx.lineTo(0,3.2);
    ctx.fill();
  }
  function sprite(map, color, size) {
    const light = new THREE.Sprite(new THREE.SpriteMaterial({
      map,color,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false
    }));
    light.position.copy(center);
    light.scale.setScalar(size);
    scene.add(light);
    return light;
  }
  const halo = sprite(glow, 0xffbd56, 8.2);
  const rays = sprite(new THREE.CanvasTexture(canvas), 0xffe0a0, 6.9);
  const light = new THREE.PointLight(0xffcb74, 85, 11, 2);
  light.position.copy(center).y -= .28;
  scene.add(light);
  return { halo, rays };
}

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32,32,1,32,32,32);
  g.addColorStop(0,"rgba(255,255,255,1)");
  g.addColorStop(.17,"rgba(255,255,255,.38)");
  g.addColorStop(.52,"rgba(255,255,255,.09)");
  g.addColorStop(1,"rgba(255,255,255,0)");
  ctx.fillStyle=g;
  ctx.fillRect(0,0,64,64);
  return new THREE.CanvasTexture(c);
}
function snowfall() {
  let seed = 187;
  const rand = () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296);
  const positions = new Float32Array(4000*3);
  for(let i=0;i<positions.length;i+=3) {
    positions[i]=rand()*110-55;
    positions[i+1]=rand()*58;
    positions[i+2]=rand()*130-60;
  }
  const g=new THREE.BufferGeometry().setAttribute("position",new THREE.BufferAttribute(positions,3));
  const m=new THREE.ShaderMaterial({
    uniforms:{uTime:{value:0}, scale:{value:170}},
    vertexShader:`uniform float uTime; uniform float scale; varying float distant;
      void main(){vec3 p=position; p.y=mod(p.y-uTime*(.8+.45*sin(position.z)),58.0);
      p.x+=sin(uTime*.55+p.z)*.65; p.z+=cos(uTime*.47+p.x)*.51;
      vec4 mv=modelViewMatrix*vec4(p,1.); distant=-mv.z;
      gl_PointSize=clamp(scale/max(1.,distant),1.15,5.5); gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying float distant; void main(){float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(.77,.88,1.,smoothstep(.51,.11,r)*.83*(1.-smoothstep(19.,76.,distant)));}`,
    transparent:true,depthWrite:false
  });
  const o=new THREE.Points(g,m);
  o.name="Snowfall";
  o.frustumCulled=false;
  return o;
}
function makeSteam(scene) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  for (const [x, y, radius] of [[64,64,45], [51,46,29], [79,53,29], [47,72,27], [85,72,23], [65,85,25]]) {
    const cloud = ctx.createRadialGradient(x,y,0,x,y,radius);
    cloud.addColorStop(0,"rgba(255,255,255,.82)");
    cloud.addColorStop(.55,"rgba(255,255,255,.27)");
    cloud.addColorStop(1,"rgba(255,255,255,0)");
    ctx.fillStyle = cloud;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  return Array.from({length:27}, (_, i) => {
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({
      map:texture,color:0xe3edfb,transparent:true,opacity:0,depthWrite:false,rotation:i*1.7
    }));
    sprite.name = "ChimneySteam_" + i;
    scene.add(sprite);
    return sprite;
  });
}
function updateSteam(puffs, time, startDistance, stationStop, running, at, railTop) {
  const lifetime = 2.7;
  for(const [i,puff] of puffs.entries()) {
    const age=(time+(i/puffs.length)*lifetime)%lifetime;
    const behind=trainDistanceAt(time-age,startDistance,stationStop)+.94;
    puff.visible=running && behind>17 && behind<176;
    if(!puff.visible) continue;
    at(behind,puff.position);
    puff.position.y+=railTop+1.36+age*.97;
    puff.position.x+=age*.24+Math.sin(i*2.13)*age*.08;
    puff.position.z-=age*.19;
    puff.scale.setScalar(.31+age*.83);
    puff.material.opacity=.63*(1-age/lifetime)**1.28;
  }
}

