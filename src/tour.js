import { Vector3, MathUtils } from "three";

const shots = [
  { time: 20, from: [18, 13, 31], to: [8, 10, 28], lookFrom: [0, 7, 0], lookTo: [0, 8, 0], title: "雪夜里的山谷小站" },
  { time: 20, from: [14, 4.1, 17.5], to: [7, 2.9, 15.1], lookFrom: [8.5, 1, 11.5], lookTo: [.8, 1.1, 11.5], title: "火车来了" },
  { time: 20, from: [7, 3.1, 14.9], to: [4.45, 1.68, 10.85], lookFrom: [-4.4, 2.0, 7.6], lookTo: [3.2, .95, 9.6], title: "小站见闻" },
  { time: 20, from: [-14, 3.6, -1], to: [-15, 5.6, -7], lookFrom: [-10, 4.5, -10.3], lookTo: [-10, 4.3, -10.3], title: "灯下的摩天轮" },
  { time: 20, from: [11.7, 3.8, 22], to: [8.7, 2.35, 16.2], lookFrom: [3.5, .45, 17.8], lookTo: [9, .8, 11.5], title: "冰湖边的雪径" },
  { time: 20, from: [-17, 8.4, 24.4], to: [-12.8, 13.9, 27.9], lookFrom: [-5, 4, 4], lookTo: [0, 7, 0], title: "Merry Christmas" },
];
const from = new Vector3(), to = new Vector3(), aim = new Vector3(), endAim = new Vector3();
export function tourCamera(camera, time) {
  const i = Math.min(shots.length - 1, Math.floor(time / 20));
  const shot = shots[i];
  const phase = MathUtils.clamp((time - i * 20) / shot.time, 0, 1);
  const amount = phase * phase * (3 - 2 * phase);
  camera.position.copy(from.fromArray(shot.from)).lerp(to.fromArray(shot.to), amount);
  camera.lookAt(aim.fromArray(shot.lookFrom).lerp(endAim.fromArray(shot.lookTo), amount));
  return { title: shot.title, phase, index: i };
}

