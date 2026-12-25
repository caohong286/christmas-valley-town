import { Vector3, MathUtils } from "three";

const shots = [
  { end: 12, from: [18, 13, 31], to: [8, 10, 28], lookFrom: [0, 8, 0], lookTo: [0, 8, 0], title: "雪夜里的山谷小站" },
  { end: 20, from: [4.7, 7.0, 10.5], to: [1.8, 7.9, 9.4], lookFrom: [2.4, 6.8, 3.8], lookTo: [.4, 7.6, 3.4], title: "顺着灯串流动的彩光" },
  { end: 40, from: [14, 4.1, 17.5], to: [7, 2.9, 15.1], lookFrom: [8.5, 1, 11.5], lookTo: [.8, 1.1, 11.5], title: "火车来了" },
  { end: 52, from: [1.5, 2.85, 15.1], to: [-.8, 2.35, 12.5], lookFrom: [-3.55, 1.58, 8.0], lookTo: [-3.55, 1.50, 8.0], title: "车站前的圣诞老人" },
  { end: 60, from: [5.4, 2.7, 12.8], to: [4.45, 1.68, 10.85], lookFrom: [1.6, 1.05, 9.8], lookTo: [3.2, .95, 9.6], title: "小站见闻" },
  { end: 80, from: [-14, 3.6, -1], to: [-15, 5.6, -7], lookFrom: [-10, 4.5, -10.3], lookTo: [-10, 4.3, -10.3], title: "灯下的摩天轮" },
  { end: 100, from: [11.7, 3.8, 22], to: [8.7, 2.35, 16.2], lookFrom: [3.5, .45, 17.8], lookTo: [9, .8, 11.5], title: "冰湖边的雪径" },
  { end: 120, from: [-17, 13, 24.4], to: [-12.8, 37.5, 27.9], lookFrom: [-5, 7, 4], lookTo: [0, 5, 0], title: "Merry Christmas" },
];

const from = new Vector3(), to = new Vector3(), aim = new Vector3(), endAim = new Vector3();
export function tourCamera(camera, time) {
  const i = shots.findIndex(({ end }) => time < end);
  const index = i < 0 ? shots.length - 1 : i;
  const shot = shots[index];
  const start = shots[index - 1]?.end ?? 0;
  const phase = MathUtils.clamp((time - start) / (shot.end - start), 0, 1);
  const amount = phase * phase * (3 - 2 * phase);
  camera.position.copy(from.fromArray(shot.from)).lerp(to.fromArray(shot.to), amount);
  camera.lookAt(aim.fromArray(shot.lookFrom).lerp(endAim.fromArray(shot.lookTo), amount));
  return { title: shot.title, phase, index };
}
