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
  const LEVELS = [
    {
      id: 'woodland-01', name: '林间小木塔', tutorial: '按住小鸟向左后方拉，松手发射。', birds: ['red', 'red', 'red'],
      objects: [block(810,514,20,110),block(910,514,20,110),block(955,514,20,110),block(1055,514,20,110),block(860,452,140,18),block(1005,452,140,18),block(875,413,18,60),block(990,413,18,60),block(932,374,155,18)],
      targets: [[860,545],[1005,545],[932,340]]
    },
    {
      id: 'woodland-02', name: '长梁突破', tutorial: '黄鸟飞行时点击画面或按空格，可以加速一次。', birds: ['yellow', 'red', 'red'],
      objects: [block(785,514,20,110),block(895,514,20,110),block(965,514,20,110),block(1075,514,20,110),block(840,452,150,18),block(1020,452,150,18),block(930,400,250,18)],
      targets: [[840,545],[1020,545],[930,366]]
    },
    {
      id: 'woodland-03', name: '玻璃前墙', tutorial: '玻璃很脆，先用黄鸟击穿前墙。', birds: ['yellow', 'red', 'yellow', 'red'],
      objects: [block(770,514,18,110,'glass'),block(850,514,20,110),block(950,514,18,110,'glass'),block(1030,514,20,110),block(810,452,115,18,'glass'),block(990,452,125,18),block(850,398,18,90,'glass'),block(950,398,20,90),block(900,344,160,18,'glass')],
      targets: [[810,545],[990,545],[900,418],[900,310]]
    }
  ];

  const api = { BIRD_TYPES, MATERIALS, LEVELS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BirdGameData = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
