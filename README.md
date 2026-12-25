# 圣诞山谷小镇

可自由走动或自动导览的 3D 圣诞小镇。用 WASD 移动，Q / E 升降视角，空格跳跃。点击镇民可以打招呼，点击车站前的圣诞老人可以看他跳舞。列车每圈在站台停靠 5 秒。

## 本地运行

安装 Node.js 22.13 或更新版本后，在仓库根目录运行：

```sh
npm ci
npm run build
npm start
```

默认监听 `http://127.0.0.1:8080`。部署时可设置 `PORT`、`TOWN_HOST`、`TOWN_ORIGIN` 和 `TOWN_DB_PATH`。请把 SQLite 文件放在持久存储目录。网页及 3D 资源在 `dist/client`，Node.js 服务同时提供静态文件和 `/api/visits`。Worker 版本使用 `DB` 绑定及 `drizzle/` 中的迁移。

访客进入任一游览模式时计一次。统计按北京时间换日，同一标签页当天重复进入去重。它统计游览次数，不代表独立人数。

## 真人问候录音

- 男声由 Jimbo Wales 录制，公有领域。[来源](https://commons.wikimedia.org/wiki/File:En-US-Merry_Christmas_and_a_Happy_New_Year!.ogg)
- 女声由 Lingua Libre 的 Flame, not lame 录制，CC0 1.0。[来源](https://commons.wikimedia.org/wiki/File:LL-Q1860_(eng)-Flame,_not_lame-merry_Christmas.wav)
- 圣诞老人由 Bollenator 配音，CC0 1.0。[来源](https://freesound.org/people/Bollenator/sounds/325180/)

## 背景音乐

《Jingle Bells》采用 Team APG 的公开真人合唱录音，截取演唱部分并调整速度和响度。作词作曲为 James Lord Pierpont，录制者为 Sean Kief，资料由 DVIDS 提供。[录音来源](https://www.dvidshub.net/video/908672/apgs-holiday-message-2023)
