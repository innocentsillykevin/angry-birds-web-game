/* 关卡、材料和小鸟的数据。修改这里就能设计新的关卡。 */
(function (root) {
  'use strict';

  const BIRD_TYPES = {
    red: { name: '红鸟', radius: 25, density: 0.007, color: '#d84a3e', ability: null, multipliers: { glass: 1, wood: 1.25, stone: 1.2, tnt: 1 } },
    yellow: { name: '黄鸟', radius: 24, density: 0.0065, color: '#e9b93f', ability: 'boost', multipliers: { glass: 0.9, wood: 1.5, stone: 0.65, tnt: 1 } },
    blue: { name: '蓝鸟', radius: 23, density: 0.0058, color: '#4f9fca', ability: 'split', multipliers: { glass: 2, wood: 0.55, stone: 0.35, tnt: 1 } }
  };

  const MATERIALS = {
    glass: { name: '玻璃', hp: 1, threshold: 1.6, score: 150, density: 0.00125, friction: 0.45, restitution: 0.08, color: '#a9dbe0' },
    wood: { name: '木头', hp: 2, threshold: 3.2, score: 100, density: 0.0018, friction: 0.65, restitution: 0.03, color: '#d6a25c' },
    stone: { name: '石头', hp: 3, threshold: 5, score: 200, density: 0.003, friction: 0.72, restitution: 0.02, color: '#899591' },
    tnt: { name: 'TNT', hp: 1, threshold: 2, score: 250, density: 0.0017, friction: 0.6, restitution: 0.04, color: '#c64b3d' }
  };

  const block = (x, y, w, h, material = 'wood') => ({ type: 'block', x, y, w, h, material });
  const tnt = (x, y) => ({ type: 'tnt', x, y, w: 42, h: 42, material: 'tnt' });
  const LEVELS = [
    {
      id: 'woodland-01', name: '林间小木塔', tutorial: '按住小鸟向左后方拉，松手发射。', birds: ['red', 'red', 'red'],
      solution: [[140,450],[140,470],[140,370]],
      objects: [block(810,514,20,110),block(910,514,20,110),block(955,514,20,110),block(1055,514,20,110),block(860,452,140,18),block(1005,452,140,18),block(875,413,18,60),block(990,413,18,60),block(932,374,155,18)],
      targets: [[860,545],[1005,545],[932,340]]
    },
    {
      id: 'woodland-02', name: '长梁突破', tutorial: '黄鸟飞行时点击画面或按空格，可以加速一次。', birds: ['yellow', 'red', 'red'],
      solution: [[140,370,30]],
      objects: [block(785,514,20,110),block(895,514,20,110),block(965,514,20,110),block(1075,514,20,110),block(840,452,150,18),block(1020,452,150,18),block(930,400,250,18)],
      targets: [[840,545],[1020,545],[930,366]]
    },
    {
      id: 'woodland-03', name: '玻璃前墙', tutorial: '玻璃很脆，先用黄鸟击穿前墙。', birds: ['yellow', 'red', 'yellow', 'red'],
      solution: [[190,420,45],[140,470]],
      objects: [block(770,514,18,110,'glass'),block(850,514,20,110),block(950,514,18,110,'glass'),block(1030,514,20,110),block(810,452,115,18,'glass'),block(990,452,125,18),block(850,398,18,90,'glass'),block(950,398,20,90),block(900,344,160,18,'glass')],
      targets: [[810,545],[990,545],[900,418],[900,310]]
    },
    {
      id: 'woodland-04', name: '石基木塔', tutorial: '石头很坚固，红鸟更适合撼动石基。', birds: ['red', 'yellow', 'red', 'red'],
      solution: [[160,440],[150,430,45]],
      objects: [block(770,520,38,90,'stone'),block(890,520,38,90,'stone'),block(1010,520,38,90,'stone'),block(830,466,145,18),block(950,466,145,18),block(830,414,20,85),block(950,414,20,85),block(890,365,180,20)],
      targets: [[830,545],[950,545],[830,436],[950,330]]
    },
    {
      id: 'woodland-05', name: '蓝鸟冰室', tutorial: '蓝鸟飞行时轻点画面，分裂成三只小鸟。', birds: ['blue', 'yellow', 'red', 'blue'],
      solution: [[140,440,15]],
      objects: [block(760,515,18,110,'glass'),block(850,515,18,110,'glass'),block(940,515,18,110,'glass'),block(1030,515,18,110,'glass'),block(805,452,120,18,'glass'),block(985,452,120,18,'glass'),block(850,397,22,90,'stone'),block(940,397,22,90,'stone'),block(895,342,210,22,'stone')],
      targets: [[805,545],[985,545],[805,418],[985,418]]
    },
    {
      id: 'woodland-06', name: '火药碉堡', tutorial: '击中 TNT 会产生范围爆炸。', birds: ['yellow', 'blue', 'red', 'yellow', 'red'],
      solution: [[150,380,30],[140,450,15]],
      objects: [block(750,515,24,110,'stone'),block(840,515,18,110,'glass'),block(930,515,22,110),block(1040,515,24,110,'stone'),block(795,452,120,18),block(985,452,150,18,'stone'),block(840,397,18,90,'glass'),block(965,397,20,90),block(902,344,190,18),tnt(885,535)],
      targets: [[795,545],[985,545],[795,418],[985,418],[902,310]]
    },
    {
      id: 'woodland-07', name: '双塔抉择', tutorial: '观察两座塔，选择先攻击哪一侧。', birds: ['blue', 'yellow', 'red', 'blue', 'red'],
      solution: [[135,420,45],[135,340,10]],
      objects: [block(735,510,22,120,'stone'),block(860,510,18,120,'glass'),block(790,442,150,18),block(955,510,20,120),block(1080,510,22,120,'stone'),block(1018,442,150,18),block(790,390,18,85,'glass'),block(1018,390,20,85),block(904,340,290,18),tnt(790,535),tnt(1018,535)],
      targets: [[750,545],[835,545],[975,545],[1060,545],[904,306]]
    },
    {
      id: 'woodland-08', name: '连锁反应', tutorial: '相邻 TNT 可以互相引爆。', birds: ['yellow', 'blue', 'red', 'yellow', 'blue'],
      solution: [[135,350,10]],
      objects: [block(760,515,24,110,'stone'),block(850,515,18,110,'glass'),block(1020,515,24,110,'stone'),block(805,452,120,18),block(975,452,155,18,'stone'),block(850,397,18,90,'glass'),block(965,397,20,90),block(908,344,190,18,'glass'),tnt(895,535),tnt(965,535)],
      targets: [[805,545],[865,545],[995,545],[805,418],[965,310]]
    },
    {
      id: 'woodland-09', name: '森林终极堡垒', tutorial: '组合三种小鸟，完成最后挑战。', birds: ['red', 'yellow', 'blue', 'red', 'yellow', 'blue'],
      solution: [[185,480]],
      objects: [block(710,510,24,120,'stone'),block(820,510,18,120,'glass'),block(930,510,22,120),block(1050,510,24,120,'stone'),block(765,442,145,18),block(875,442,145,18,'stone'),block(990,442,150,18),block(820,385,18,95,'glass'),block(930,385,20,95),block(875,328,250,20,'stone'),tnt(780,535),tnt(900,535),tnt(1020,535)],
      targets: [[735,545],[825,545],[875,545],[945,545],[1035,545],[875,292]]
    }
  ];

  const api = { BIRD_TYPES, MATERIALS, LEVELS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BirdGameData = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
