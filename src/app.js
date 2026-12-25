import { MathUtils, Vector3 } from "three";
import { loadTown } from "./town-engine.js";
import { tourCamera } from "./tour.js";
import { enableWhistle, loadGreetings, speakGreeting, stopGreeting, whistleTwice } from "./town-audio.js";
import { updateVisits } from "./visitor-stats.js";

const $ = (id) => document.getElementById(id);
const canvas = $("world");
const capture = new URLSearchParams(location.search).has("capture");
const intro = $("intro"), entering = $("enter"), guided = $("tour");
const music = $("soundtrack");
const trackButton = $("sound");
const keys = new Set();
const positions = {
  spawn: { x: 12.9, z: 7.5, yaw: .88 },
  square: { x: -1.45, z: 20.6, yaw: -.070, pitch: .32 },
  station: { x: .5, z: 14.2, yaw: .68 },
  lake: { x: 8.6, z: 18, yaw: 1.22 },
  wheel: { x: -13, z: -5.3, yaw: -.52 },
};
const visitor = { ...positions.spawn, pitch: -.04, eye: 1.58, height: 1.58, jump: 0, velocity: 0 };
const walking = new Vector3();
let town, mode = "intro", simTime = 0, tourTime = 0, lastFrame = 0, greetEnd = 0;
let soundEnabled = false, pointer, selected;
let previousTrainDistance;

if (capture) document.body.classList.add("capture");
else loadGreetings();
const isTyping = (e) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;

function setSound(on) {
  soundEnabled = on;
  if (on) {
    music.volume = .46;
    music.play().catch(() => {
      soundEnabled = false;
      trackButton.textContent = "开启音乐";
      trackButton.setAttribute("aria-pressed", "false");
    });
  } else {
    music.pause();
    stopGreeting();
  }
  trackButton.textContent = on ? "关闭音乐" : "开启音乐";
  trackButton.setAttribute("aria-pressed", String(on));
}
function showMode(next) {
  if (!town) return;
  mode = next;
  keys.clear();
  previousTrainDistance = undefined;
  intro.hidden = true;
  $("hud").hidden = false;
  updateVisits($("visit-status"));
  $("controls").hidden = next !== "walk";
  $("tour-toggle").textContent = next === "tour" ? "自由游览" : "自动导览";
  if (next === "tour") {
    tourTime = simTime = 0;
    greetEnd = 0;
    $("greeting").hidden = true;
  }
  if (next === "walk") canvas.focus({ preventScroll:true });
}
function go(where) {
  showMode("walk");
  Object.assign(visitor, { pitch: -.075, height: 1.58, jump: 0, velocity: 0 }, positions[where]);
  visitor.eye = town.height(visitor.x, visitor.z) + visitor.height;
  updateWalk(0);
}
function updateWalk(dt) {
  const dx = +keys.has("d") - +keys.has("a");
  const dz = +keys.has("w") - +keys.has("s");
  const sin = Math.sin(visitor.yaw), cos = Math.cos(visitor.yaw);
  const length = Math.hypot(dx, dz) || 1;
  const speed = (keys.has("shift") ? 5.0 : 2.85) * dt / length;
  const x = visitor.x + (dx*cos-dz*sin)*speed, z = visitor.z + (-dz*cos-dx*sin)*speed;
  if(town.canWalk(x, visitor.z, visitor.x, visitor.z)) visitor.x=x;
  if(town.canWalk(visitor.x, z, visitor.x, visitor.z)) visitor.z=z;
  const lift = +keys.has("q") - +keys.has("e");
  visitor.height = MathUtils.clamp(visitor.height + lift * 6 * dt, .62, town.maxCameraHeight);
  if (visitor.velocity !== 0 || visitor.jump > 0) {
    visitor.jump += visitor.velocity * dt - 7 * dt * dt;
    visitor.velocity -= 14 * dt;
    if (visitor.jump < 0) {
      visitor.jump = 0;
      visitor.velocity = 0;
    }
  }
  const ground = town.height(visitor.x, visitor.z);
  visitor.eye = MathUtils.lerp(visitor.eye,ground+visitor.height,1-Math.exp(-dt*14));
  const eye = visitor.eye + visitor.jump;
  town.camera.position.set(visitor.x,eye,visitor.z);
  const cp = Math.cos(visitor.pitch);
  walking.set(visitor.x-sin*cp,eye+Math.sin(visitor.pitch),visitor.z-cos*cp);
  town.camera.lookAt(walking);
}
function sayHello(person, now) {
  town.greeting(person, now);
  greetEnd = now + 2.85;
  $("greeting").hidden = false;
  if (!capture && soundEnabled) speakGreeting(person.role);
}

function jump() {
  if (visitor.jump === 0 && visitor.velocity === 0) visitor.velocity = 4.8;
}
entering.addEventListener("click",()=>{ enableWhistle(); showMode("walk"); setSound(true); });
guided.addEventListener("click",()=>{ enableWhistle(); showMode("tour"); setSound(true); });
trackButton.addEventListener("click",()=>setSound(!soundEnabled));
$("tour-toggle").addEventListener("click",()=>showMode(mode==="tour"?"walk":"tour"));
for (const button of document.querySelectorAll("[data-place]")) {
  button.addEventListener("click",()=>go(button.dataset.place));
}
window.addEventListener("keydown",(e)=>{
  if(mode!=="walk" || isTyping(e)) return;
  const key=e.key.toLowerCase();
  if(["w","a","s","d","q","e","shift"].includes(key)) keys.add(key);
  if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault();
    if (!e.repeat) jump();
  }
  if(["arrowleft","arrowright","arrowup","arrowdown"].includes(key)) {
    e.preventDefault();
    if(key==="arrowleft") visitor.yaw+=.11;
    if(key==="arrowright") visitor.yaw-=.11;
    if(key==="arrowup") visitor.pitch+=.08;
    if(key==="arrowdown") visitor.pitch-=.08;
    visitor.pitch=MathUtils.clamp(visitor.pitch,-1.11,1.09);
  }
});
window.addEventListener("keyup",(e)=>keys.delete(e.key.toLowerCase()));
window.addEventListener("blur",()=>keys.clear());
for (const button of document.querySelectorAll("[data-key]")) {
  const key=button.dataset.key;
  button.addEventListener("pointerdown",(e)=>{button.setPointerCapture(e.pointerId);keys.add(key);});
  for(const type of ["pointerup","pointercancel","lostpointercapture"]) button.addEventListener(type,()=>keys.delete(key));
}
$("jump").addEventListener("click", jump);

canvas.addEventListener("pointerdown",(e)=>{
  if(mode!=="walk" || e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);
  pointer={ id:e.pointerId, x:e.clientX, y:e.clientY, moved:0 };
});
canvas.addEventListener("pointermove",(e)=>{
  if(!pointer || pointer.id!==e.pointerId) return;
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
  pointer.moved+=Math.abs(dx)+Math.abs(dy);
  if(pointer.moved>4) {
    visitor.yaw+=dx*.004;
    visitor.pitch=MathUtils.clamp(visitor.pitch+dy*.004,-1.11,1.09);
  }
  pointer.x=e.clientX; pointer.y=e.clientY;
});
canvas.addEventListener("pointercancel",()=>{pointer=null;});
canvas.addEventListener("pointerup",(e)=>{
  if(pointer && pointer.moved<7) {
    const person=town.pick(e.clientX,e.clientY);
    if(person) sayHello(person,simTime);
  }
  pointer=null;
});

const tourGreetings = [
  { start: 45.4, name: "santa" },
  { start: 54, name: "CHAR_Person_11" },
];
let lastTourGreeting;
function cinematic(time) {
  const shot = tourCamera(town.camera, time);
  const event = tourGreetings.find(({ start }) => time >= start && time < start + 2.8);
  if (event && event !== lastTourGreeting) {
    const person = town.people.find((person) => person.role === event.name || person.root.name === event.name);
    if (person) sayHello(person, time);
  }
  lastTourGreeting = event;
  return shot;
}
function draw() { town.renderer.render(town.scene,town.camera); }
const nearest = new Vector3();
let lastCrossing = "";
function frame(now) {
  const elapsed = lastFrame ? (now-lastFrame)/1000 : 0;
  const dt = Math.min(elapsed,.05);
  lastFrame=now;
  simTime+=elapsed;
  if(mode==="intro") {
    tourCamera(town.camera,0);
  } else if(mode==="tour") {
    tourTime=(tourTime+elapsed)%120;
    simTime=tourTime;
    const shot=cinematic(tourTime);
    $("chapter").textContent=shot.title;
  } else {
    updateWalk(dt);
    selected=null;
    let min=2.8;
    for (const p of town.people) {
      const d=p.root.getWorldPosition(nearest).distanceTo(town.camera.position);
      if(d<min){min=d;selected=p;}
    }
    $("hello-hint").hidden=!selected;
    if (selected) $("hello-hint").textContent = selected.role === "santa" ? "点击圣诞老人看跳舞" : "点击居民打招呼";
    $("chapter").textContent="";
  }
  if(simTime>greetEnd) $("greeting").hidden=true;
  town.simulate(simTime, mode==="tour" ? 7 : 61);
  $("station-status").hidden = !town.stationStopped;
  const distance = town.trainDistance;
  if (mode !== "intro" && previousTrainDistance < town.whistleAt &&
      distance >= town.whistleAt && distance - previousTrainDistance < 2) whistleTwice();
  previousTrainDistance = distance;
  if(town.crossing!==lastCrossing) {
    lastCrossing=town.crossing;
    $("crossing").classList.toggle("warning",lastCrossing!=="open");
    $("rail-state").textContent=lastCrossing==="open"?"道口通行":"列车通过 · 道口关闭";
  }
  draw();
  requestAnimationFrame(frame);
}
function resize() {
  town.resize(canvas.clientWidth,canvas.clientHeight,Math.min(devicePixelRatio,1.65));
}

try {
  town=await loadTown(canvas,capture);
  if(capture) {
    window.townCapture={
      resize:(width,height)=>town.resize(width,height,1),
      draw:(time)=>{
        const shot=cinematic(time);
        town.simulate(time, 7);
        draw();
        return { ...shot, crossing:town.crossing, train:town.trainDistance, stopped:town.stationStopped };
      },
    };
  } else {
    resize();
    window.addEventListener("resize",resize);
    entering.disabled=guided.disabled=false;
    $("loading").hidden=true;
    requestAnimationFrame(frame);
  }
  window.townReady=true;
} catch(error) {
  window.townError=String(error);
  $("loading").textContent="3D 场景暂时无法加载。可刷新重试，或打开静态图集。";
  console.error(error);
}

