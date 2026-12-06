(() => {
  "use strict";

  const COUNTRY = { west: -1320, east: 4600, north: -1370, south: 3230 };
  const BANK_GAP = [89, 138, 198, 247, 309, 356, 438, 491, 542, 611, 669, 714, 786, 859, 933, 1010, 1084, 1170, 1252];
  const LATITUDES = [-45, 21, 98, 178, 239, 311, 369, 448, 521, 572, 631, 710, 761, 829, 881, 953, 1021, 1074, 1141, 1212, 1270, 1334, 1412, 1484, 1560, 1641, 1732, 1811, 1890, 1963];
  const BRIDGES = [4, 9, 15, 20, 25];
  const DISTRICTS = [[-1, 0], [1, 0], [-1, 1], [1, 1], [-1, 2], [1, 2]];
  const PARKS = [
    [-1, 10, 15, 3, 7], [-1, 4, 9, 10, 13], [-1, 12, 17, 16, 22],
    [-1, 3, 8, 22, 26], [1, 3, 7, 5, 9], [1, 11, 17, 10, 14],
    [1, 1, 5, 17, 19], [1, 8, 14, 22, 27], [1, 14, 18, 3, 7]
  ];
  const ROAD_STYLES = [
    { edge: "#ebece5", fill: "#fbfcf8", width: 4.1 },
    { edge: "#e9e8df", fill: "#fffef9", width: 7.7 },
    { edge: "#e3ddcd", fill: "#fff6dd", width: 12.3 },
    { edge: "#dcd4b7", fill: "#faedc7", width: 16.5 }
  ];

  function riverCentre(y) {
    return 1420 + 117 * Math.sin(y / 261) + 58 * Math.sin((y + 158) / 125) + 0.07 * y;
  }

  function riverRim(y) {
    return 43 + 12 * Math.sin((y + 87) / 185) + 5 * Math.cos(y / 64);
  }

  function hash(value) {
    let state = 2166136261;
    for (const c of String(value)) state = Math.imul(state ^ c.charCodeAt(0), 16777619);
    state = Math.imul(state ^ (state >>> 16), 0x45d9f3b);
    return (state ^ (state >>> 16)) >>> 0;
  }

  function noise(key) {
    return hash(key) / 4294967296;
  }

  function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function clamp(value, low, high) {
    return Math.max(low, Math.min(high, value));
  }

  function trace(path, points, closed = false) {
    path.moveTo(points[0].x, points[0].y);
    for (const p of points.slice(1)) path.lineTo(p.x, p.y);
    if (closed) path.closePath();
  }

  function shape(points) {
    const path = new Path2D();
    trace(path, points, true);
    return path;
  }

  function pond(x, y, rx, ry, seed) {
    const points = Array.from({ length: 60 }, (_, i) => {
      const angle = i * Math.PI / 30;
      const shore = 1 + 0.13 * Math.sin(3 * angle + seed) + 0.09 * Math.cos(5 * angle - seed);
      return { x: x + rx * Math.cos(angle) * shore, y: y + ry * Math.sin(angle) * shore };
    });
    return shape(points);
  }

  function winding(path, points, closed = false) {
    path.moveTo(points[0].x, points[0].y);
    const last = points.length - 1;
    const at = i => points[closed ? (i + points.length) % points.length : clamp(i, 0, last)];
    for (let i = 0; i < points.length - (closed ? 0 : 1); i++) {
      const a = at(i - 1);
      const b = at(i);
      const c = at(i + 1);
      const d = at(i + 2);
      path.bezierCurveTo(b.x + (c.x - a.x) / 7, b.y + (c.y - a.y) / 7,
        c.x - (d.x - b.x) / 7, c.y - (d.y - b.y) / 7, c.x, c.y);
    }
    if (closed) path.closePath();
  }

  function detailedCoast(outline) {
    return outline.flatMap((point, i) => {
      const [x, y] = point;
      const [xx, yy] = outline[(i + 1) % outline.length];
      const length = Math.hypot(xx - x, yy - y);
      const parts = Math.max(1, Math.round(length / 53));
      return Array.from({ length: parts }, (_, j) => {
        const ratio = j / parts;
        const shift = Math.sin(Math.PI * ratio) * (noise(`coast:${i}:${j}`) - 0.5) * 45;
        return { x: x + ratio * (xx - x) + shift * (yy - y) / length, y: y + ratio * (yy - y) - shift * (xx - x) / length };
      });
    });
  }

  function extendRiver(y) {
    if (y < 0) return riverCentre(y) - Math.abs(y) * 0.62;
    return riverCentre(y) + Math.max(0, y - 1980) * 0.31;
  }

  function extendedRiverWidth(y) {
    const headwater = 0.18 + 0.82 * clamp((y + 1160) / 780, 0, 1);
    return riverRim(y) * headwater + Math.max(0, y - 2200) * 0.12;
  }

  function makeCountry(local) {
    const land = new Path2D();
    winding(land, detailedCoast([
      [-1120, -760], [-950, -833], [-884, -986], [-690, -1074], [-472, -988], [-248, -1020],
      [-82, -1136], [158, -1150], [399, -1260], [627, -1196], [910, -1255], [1120, -1131],
      [1420, -1330], [1760, -1256], [1888, -1106], [2114, -1130], [2360, -1011], [2525, -1045],
      [2831, -923], [3100, -950], [3181, -820], [3475, -795], [3641, -660], [3871, -700],
      [4100, -542], [4042, -334], [4258, -271], [4304, -90], [4411, 51], [4355, 256],
      [4112, 319], [4005, 491], [4170, 550], [4251, 700], [4140, 829], [4236, 995],
      [4093, 1113], [4110, 1261], [3910, 1376], [3721, 1308], [3584, 1478], [3695, 1678],
      [3920, 1787], [3867, 2056], [3669, 2090], [3540, 2271], [3407, 2329], [3270, 2229],
      [3130, 2324], [3027, 2503], [2820, 2491], [2696, 2655], [2512, 2699], [2520, 2856],
      [2223, 2944], [2074, 2844], [1920, 3090], [1730, 3153], [1523, 3011], [1318, 2970],
      [1160, 2718], [862, 2780], [700, 2585], [480, 2577], [268, 2652], [124, 2496],
      [-112, 2544], [-409, 2356], [-483, 2117], [-722, 2060], [-783, 1873], [-1030, 1790],
      [-1143, 1557], [-1002, 1305], [-1121, 1156], [-1098, 1006], [-1226, 825],
      [-1145, 634], [-1263, 461], [-1184, 220], [-1240, -25], [-1090, -177],
      [-1112, -438], [-1208, -577]
    ]), true);
    const islands = [
      [4295, 1620, 93, 151], [4435, 1802, 69, 103], [4185, 1960, 123, 105],
      [3682, 2495, 97, 155], [3845, 2700, 81, 62], [3155, 2775, 92, 106], [3280, 2855, 54, 36]
    ];
    islands.forEach(([x, y, rx, ry], i) => land.addPath(pond(x, y, rx, ry, i + 1)));

    const mountainSites = [
      [-710, -453, 308, 430], [-338, -595, 342, 262], [1042, -919, 486, 235],
      [2547, -637, 420, 220], [3217, -390, 385, 350], [-792, 1211, 304, 458],
      [-439, 1853, 348, 226], [3254, 1012, 338, 273], [2990, 2141, 328, 312],
      [1220, 2655, 354, 204], [295, 2170, 247, 270], [2012, -567, 287, 136]
    ];
    const ranges = mountainSites.map(([x, y, rx, ry], i) => ({
      canopy: pond(x, y, rx, ry, i * 1.4),
      ridges: [0.34, 0.52, 0.69, 0.85].map(factor => pond(x, y, rx * factor, ry * factor, i * 1.4)),
      dense: i % 3 === 0
    }));
    const lakes = [
      [544, -851, 154, 99], [2845, -362, 179, 74], [-440, 98, 99, 158],
      [3310, 805, 145, 61], [920, 2354, 118, 193], [2565, 2125, 164, 96]
    ].map(([x, y, rx, ry], i) => pond(x, y, rx, ry, i + 4));
    const verge = [
      [289, 17, 157, 111], [526, -61, 166, 89], [802, 4, 223, 127], [1127, -79, 134, 87],
      [1656, -51, 155, 105], [1931, -32, 205, 117], [2212, -103, 153, 106], [2469, 15, 124, 99],
      [432, 1944, 180, 113], [701, 1967, 139, 78], [1082, 1988, 215, 94], [1314, 1917, 152, 95],
      [1792, 1972, 188, 114], [2088, 1887, 157, 109], [2356, 1970, 177, 84], [2576, 1927, 122, 70]
    ].map(([x, y, rx, ry], i) => pond(x, y, rx, ry, i + 6));

    const provinces = new Path2D();
    for (const border of [
      [[-1230, 183], [-887, 275], [-579, 357], [-352, 204], [-94, 98], [252, 87], [487, -22],
        [764, -172], [1034, -200], [1192, -32], [1470, -18], [1805, -178], [2079, -91], [2412, 21],
        [2636, 120], [2872, 77], [3150, 211], [3477, 239], [3801, 348], [4100, 504]],
      [[-1160, 1419], [-875, 1479], [-670, 1770], [-430, 1728], [-149, 1860], [95, 1934], [344, 1965],
        [633, 1902], [947, 2054], [1122, 2026], [1316, 2185], [1558, 2183], [1837, 1984], [2034, 2044],
        [2346, 1900], [2620, 1929], [2881, 1765], [3122, 1791], [3452, 1824], [3800, 1740]],
      [[2950, -965], [3032, -612], [3124, -431], [2936, -142], [2841, 109], [3016, 337],
        [3054, 557], [2954, 844], [3120, 1118], [3104, 1304], [3261, 1571], [3210, 1802]]
    ]) winding(provinces, border.map(([x, y]) => ({ x, y })));

    const cities = [
      { x: 136, y: -630, name: "桂崖市" }, { x: 1630, y: -643, name: "松宁市" },
      { x: 2798, y: -543, name: "青麓市" }, { x: -654, y: 595, name: "石浦市" },
      { x: -447, y: 1510, name: "梅川市" }, { x: 3654, y: 179, name: "云汀市" },
      { x: 3425, y: 1269, name: "望海市" }, { x: 555, y: 2264, name: "雁岭市" },
      { x: 1968, y: 2495, name: "澜屿市" }, { x: 2980, y: 2249, name: "鹤原市" }
    ];
    const settlements = new Path2D();
    const ruralStreets = new Path2D();
    cities.forEach((city, i) => {
      for (let n = 0; n < 8; n++) {
        const x = city.x + (noise(`${i}:town:${n}:x`) - 0.5) * (150 + i * 4);
        const y = city.y + (noise(`${i}:town:${n}:y`) - 0.5) * (120 + i * 4);
        settlements.addPath(pond(x, y, 25 + noise(n + "blockx") * 53, 18 + noise(n + "blocky") * 43, i + n));
        winding(ruralStreets, [city, { x: (x + city.x) / 2 + (n % 2 * 21) - 10, y: (y + city.y) / 2 }, { x, y }]);
      }
    });

    const routes = new Path2D();
    const link = (...points) => winding(routes, points.map(p => Array.isArray(p) ? { x: p[0], y: p[1] } : p));
    const [gui, song, qing, shi, mei, yun, wang, yan, lan, he] = cities;
    link(gui, [480, -646], [690, -530], [742, -293], local(-1, 11, 0));
    link(song, [1835, -463], [1790, -221], local(1, 4, 0));
    link(qing, [2690, -424], [2650, -236], local(1, 12, 0));
    link(shi, [-305, 632], [-148, 596], [5, 610], local(-1, 18, 10));
    link(mei, [-212, 1454], [-85, 1472], local(-1, 18, 22));
    link(yun, [3314, 173], [3221, 287], [2983, 295], [2820, 418], local(1, 18, 7));
    link(wang, [3170, 1285], [3032, 1174], local(1, 18, 18));
    link(yan, [621, 2103], local(-1, 12, 29));
    link(lan, [1863, 2316], [1931, 2114], local(1, 8, 29));
    link(he, [2806, 2083], local(1, 16, 29));
    link(gui, [-228, -410], [-400, -221], [-537, 195], shi, [-488, 761], [-425, 1060], mei);
    link(gui, [528, -752], [891, -699], [1230, -585], song, [2003, -798], [2415, -764], qing);
    link(qing, [3176, -558], [3430, -398], [3498, -119], yun);
    link(yun, [3490, 497], [3781, 655], [3688, 953], wang, [3453, 1564], [3332, 1844], he);
    link(mei, [-286, 1771], [-246, 2002], [127, 2118], yan, [744, 2082], [1034, 2238], [1397, 2383], lan);
    link(lan, [2252, 2344], [2451, 2387], [2739, 2305], he);

    return { land, ranges, lakes, verge, provinces, cities, settlements, ruralStreets, routes };
  }

  function addEdge(a, b, tier, bend = 0) {
    const points = [a];
    if (bend) {
      const span = distance(a, b);
      for (const t of [0.25, 0.5, 0.75]) {
        const shift = Math.sin(t * Math.PI) * bend;
        points.push({
          x: a.x + (b.x - a.x) * t + (b.y - a.y) / span * shift,
          y: a.y + (b.y - a.y) * t - (b.x - a.x) / span * shift
        });
      }
    }
    points.push(b);
    let length = 0;
    for (let i = 1; i < points.length; i++) length += distance(points[i - 1], points[i]);
    const cost = length * [1, 0.93, 0.78, 0.66][tier];
    a.edges.push({ to: b, points, cost, length });
    b.edges.push({ to: a, points: [...points].reverse(), cost, length });
    return points;
  }

  function makeLandscape(regions) {
    const nodes = [];
    const grids = new Map();
    const roads = ROAD_STYLES.map(() => new Path2D());
    const fringeRoads = ROAD_STYLES.slice(0, 2).map(() => new Path2D());
    const bridgePath = new Path2D();
    const waterways = new Path2D();
    const waterbanks = new Path2D();
    const parkShapes = [];
    const blockPaths = Array.from({ length: 5 }, () => new Path2D());
    const fringeBlocks = new Path2D();
    const streetLabels = [];
    const missedLinks = [];
    const local = (side, c, r) => grids.get(side)[r][c];
    const parkInterior = (side, c, r) => PARKS.some(([bank, left, right, top, bottom]) =>
      side === bank && c > left && c < right && r > top && r < bottom);

    for (const side of [-1, 1]) {
      const grid = LATITUDES.map((latitude, r) => BANK_GAP.map((gap, c) => {
        const salt = `${side}:${r}:${c}`;
        const suburban = r < 9 || r > 20 || c > 13;
        const twist = Math.sin(c * 0.39 + r * 0.57 + side) * (suburban ? 30 : 16);
        const slope = Math.sin(r * 0.32 + 1.8 * side) * c * (suburban ? 3.2 : 2.2);
        const y = latitude + twist * Math.min(1, c / 4) + slope + (noise(salt + "y") - 0.5) * 25;
        const swell = Math.sin(r * 0.36 + c * 0.47 + side) * Math.min(suburban ? 45 : 32, c * 4)
          + Math.cos(c * 0.81 - r * 0.29) * Math.min(16, c * 3);
        const x = riverCentre(y) + side * (gap + swell + (noise(salt + "x") - 0.5) * 22);
        const node = { x, y, c, r, side, index: nodes.length, edges: [] };
        nodes.push(node);
        return node;
      }));
      grids.set(side, grid);
    }

    const join = (a, b, tier, target) => {
      const turn = (noise(`${a.index}>${b.index}`) - 0.5) * 2;
      const bend = turn * Math.min(distance(a, b) * 0.19, tier >= 2 ? 18 : 15);
      const nearRim = (a.r < 3 && b.r < 3) || (a.r > 26 && b.r > 26);
      trace(target ?? (tier < 2 && nearRim ? fringeRoads[tier] : roads[tier]), addEdge(a, b, tier, bend));
    };

    const addLocal = (a, b, tier, horizontal) => {
      const fringe = a.c > 13 || a.r < 8 || a.r > 22;
      const cuts = horizontal ? fringe ? 0.46 : 0.23 : fringe ? 0.36 : 0.18;
      if (tier === 0 && noise(`${a.index}~${b.index}`) < cuts) {
        missedLinks.push([a, b]);
      } else {
        join(a, b, tier);
      }
    };

    for (const side of [-1, 1]) {
      const grid = grids.get(side);
      for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
          const a = local(side, c, r);
          if (parkInterior(side, c, r)) continue;

          if (c + 1 < grid[r].length && !parkInterior(side, c + 1, r)) {
            const tier = BRIDGES.includes(r) ? (r === 15 || r === 25 ? 3 : 2) : [6, 12, 18, 23].includes(r) ? 1 : 0;
            addLocal(a, local(side, c + 1, r), tier, true);
          }
          if (r + 1 < grid.length && !parkInterior(side, c, r + 1)) {
            const tier = c === 1 || c === 12 ? 2 : [4, 8, 15].includes(c) ? 1 : 0;
            addLocal(a, local(side, c, r + 1), tier, false);
          }
          if (c + 1 >= grid[r].length || r + 1 >= grid.length) continue;
          if (PARKS.some(([bank, l, rr, t, b]) => side === bank && c >= l && c < rr && r >= t && r < b)) continue;
          const corners = [a, local(side, c + 1, r), local(side, c + 1, r + 1), local(side, c, r + 1)];
          const centre = corners.reduce((p, q) => ({ x: p.x + q.x / 4, y: p.y + q.y / 4 }), { x: 0, y: 0 });
          const shade = hash(`${side}${r}${c}`) % blockPaths.length;
          const inset = corners.map(p => ({ x: p.x * 0.92 + centre.x * 0.08, y: p.y * 0.92 + centre.y * 0.08 }));
          const fringe = Math.abs(r - 14) + Math.sin(c * 0.52 + side) * 1.6;
          if (fringe < 14.4) trace(fringe > 11.3 ? fringeBlocks : blockPaths[shade], inset, true);
          if (c > 2 && c < 17 && noise(`${side}/${c}/${r}/cut`) > (r < 8 || r > 21 ? 0.89 : 0.95)) {
            const reverse = noise(`${side}/${c}/${r}/hand`) > 0.5;
            join(corners[reverse ? 1 : 0], corners[reverse ? 3 : 2], 1);
          }
        }
      }
    }

    // Recover a junction that lost every usable path without restoring the surrounding grid.
    const connected = new Set();
    const visit = first => {
      const queue = [first];
      connected.add(first.index);
      for (let head = 0; head < queue.length; head++) {
        for (const { to } of queue[head].edges) {
          if (connected.has(to.index)) continue;
          connected.add(to.index);
          queue.push(to);
        }
      }
    };
    visit(local(-1, 1, 15));
    visit(local(1, 1, 15));
    let restored;
    do {
      restored = false;
      for (const [a, b] of missedLinks) {
        if (connected.has(a.index) === connected.has(b.index)) continue;
        join(a, b, 0);
        visit(connected.has(a.index) ? b : a);
        restored = true;
      }
    } while (restored);

    // Short residential lanes end inside the larger blocks on the edge of town.
    for (const [side, c, r] of [[-1, 7, 7], [-1, 3, 12], [-1, 10, 23], [-1, 15, 10],
      [1, 6, 4], [1, 8, 10], [1, 6, 19], [1, 15, 20], [1, 16, 25]]) {
      const start = local(side, c, r);
      const across = local(side, c + 1, r + 1);
      if (!start.edges.length) continue;
      const tip = { x: start.x * 0.54 + across.x * 0.46, y: start.y * 0.54 + across.y * 0.46, index: nodes.length, edges: [] };
      nodes.push(tip);
      join(start, tip, 0);
    }

    const bridgeNames = ["新港大桥", "栖霞桥", "滨江高架", "长汀大桥", "东环跨江桥"];
    BRIDGES.forEach((r, i) => {
      const west = local(-1, 0, r);
      const east = local(1, 0, r);
      join(west, east, 3, bridgePath);
      streetLabels.push({ x: (west.x + east.x) / 2, y: (west.y + east.y) / 2, angle: 0, name: bridgeNames[i] });
    });

    // Connect the bypass to actual junctions so it can be used by routes.
    for (const side of [-1, 1]) {
      for (const [start, end, col] of [[7, 10, 16], [14, 16, 15], [21, 24, 17]]) {
        const a = local(side, col, start);
        const b = local(side, col + 1, end);
        if (a.edges.length && b.edges.length) {
          trace(roads[3], addEdge(a, b, 3, side * 60));
        }
      }
    }

    const country = makeCountry(local);
    const shoreline = Array.from({ length: 288 }, (_, i) => -1150 + i * 15);
    const buffer = y => 19 * clamp((y + 1150) / 850, 0.16, 1);
    trace(waterbanks, [
      ...shoreline.map(y => ({ x: extendRiver(y) - extendedRiverWidth(y) - buffer(y), y })),
      ...[...shoreline].reverse().map(y => ({ x: extendRiver(y) + extendedRiverWidth(y) + buffer(y), y }))
    ], true);
    trace(waterways, [
      ...shoreline.map(y => ({ x: extendRiver(y) - extendedRiverWidth(y), y })),
      ...[...shoreline].reverse().map(y => ({ x: extendRiver(y) + extendedRiverWidth(y), y }))
    ], true);

    PARKS.forEach(([side, l, r, t, b], i) => {
      const border = [];
      for (let c = l; c < r; c++) border.push(local(side, c, t));
      for (let row = t; row < b; row++) border.push(local(side, r, row));
      for (let c = r; c > l; c--) border.push(local(side, c, b));
      for (let row = b; row > t; row--) border.push(local(side, l, row));
      const a = local(side, l, t);
      const z = local(side, r, b);
      const x = (a.x + z.x) / 2;
      const y = (a.y + z.y) / 2;
      const rx = Math.abs(a.x - z.x) * 0.29;
      const ry = Math.abs(a.y - z.y) * 0.28;
      const path = shape(border);
      const grove = pond(x, y, Math.max(34, rx), Math.max(28, ry), i);
      const water = [1, 3, 7].includes(i) ? pond(x - 12, y + 5, Math.max(24, rx * 0.73), ry * 0.75, i + 23) : null;
      const contours = [0.5, 0.7, 0.9].map(factor => pond(x, y, rx * factor, ry * factor, i));
      parkShapes.push({ path, grove, water, contours, i });
    });

    const rail = new Path2D();
    const railLine = Array.from({ length: 146 }, (_, i) => -120 + i * 15);
    trace(rail, railLine.map(y => ({ x: riverCentre(y) + 342 + 42 * Math.sin(y / 350), y })));
    const railStops = [293, 673, 1171, 1685].map(y => ({ x: riverCentre(y) + 342 + 42 * Math.sin(y / 350), y }));
    const roadNames = [
      [-1, 7, 7, "青桐大道"], [-1, 4, 9, "临河西路"], [-1, 9, 15, "沿江快速路"],
      [-1, 10, 20, "西环路"], [-1, 8, 25, "云山大道"], [-1, 3, 12, "槐安街"],
      [1, 8, 4, "望江大道"], [1, 5, 9, "滨河东路"], [1, 10, 15, "沿江快速路"],
      [1, 9, 20, "东江大道"], [1, 9, 25, "金港路"], [1, 4, 13, "新城中路"]
    ];
    for (const [side, c, r, name] of roadNames) {
      const a = local(side, c, r);
      const b = local(side, c + 1, r);
      const angle = Math.atan((b.y - a.y) / (b.x - a.x));
      streetLabels.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, angle, name });
    }

    const districtLabels = DISTRICTS.map(([side, band], index) => {
      const p = local(side, 9, [6, 15, 24][band]);
      const entry = regions[index];
      return { x: p.x, y: p.y + 21, name: typeof entry === "string" ? entry : entry?.name };
    });

    return { nodes, grids, roads, fringeRoads, bridgePath, waterways, waterbanks, blockPaths, fringeBlocks, parkShapes, rail, railStops, districtLabels, streetLabels, country };
  }

  function routeTo(graph, start, destination) {
    const costs = new Float64Array(graph.nodes.length).fill(Infinity);
    const solved = new Set();
    const front = new Set([start.index]);
    const prev = new Map();
    costs[start.index] = 0;

    while (front.size) {
      let current = -1;
      for (const index of front) {
        if (current === -1 || costs[index] < costs[current]) current = index;
      }
      if (current === destination.index) break;
      front.delete(current);
      solved.add(current);
      for (const edge of graph.nodes[current].edges) {
        const next = edge.to.index;
        const cost = costs[current] + edge.cost;
        if (solved.has(next) || cost >= costs[next]) continue;
        front.add(next);
        costs[next] = cost;
        prev.set(next, { from: current, edge });
      }
    }

    const sections = [];
    let total = 0;
    for (let index = destination.index; index !== start.index;) {
      const step = prev.get(index);
      if (!step) return null;
      sections.push(step.edge.points.slice(1));
      total += step.edge.length;
      index = step.from;
    }
    const points = [start, ...sections.reverse().flat()].map(({ x, y }) => ({ x, y }));
    return { points, km: Math.max(0.2, Math.round(total * 0.007 * 10) / 10) };
  }

  class DideMap {
    constructor(container, data, { onSelect = () => {} } = {}) {
      this.container = container;
      this.onSelect = onSelect;
      this.canvas = document.createElement("canvas");
      this.canvas.setAttribute("aria-label", "地图。方向键移动，按加号或减号缩放，按回车选择中心最近的地点。");
      this.canvas.tabIndex = 0;
      this.canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none;cursor:grab;outline-offset:-2px";
      container.append(this.canvas);
      this.ctx = this.canvas.getContext("2d");
      this.basemap = document.createElement("canvas");
      this.basemapCtx = this.basemap.getContext("2d");
      this.graph = makeLandscape(data.regions ?? []);
      this.origin = this.graph.grids.get(-1)[15][2];
      this.home = { x: this.origin.x, y: this.origin.y };
      this.places = this.assignPlaces(data.places);
      this.routes = new Map();
      this.pointers = new Map();
      this.visited = new Set();
      this.selected = null;
      this.activeRoute = null;
      this.vehicle = null;
      this.hitTargets = [];
      this.changedView = false;
      this.overview = false;
      this.scale = 1;
      this.centre = { ...this.home };
      this.frame = 0;
      this.bindInteraction();
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe(container);
      this.resize();
    }

    assignPlaces(places) {
      const occupied = new Set([this.origin.index]);
      return new Map(places.map((place, index) => {
        const [side, band] = DISTRICTS[Number(place.region)] ?? DISTRICTS[index % DISTRICTS.length];
        const candidates = this.graph.nodes.filter(node => node.side === side && node.r >= 1 + band * 9
          && node.r < 10 + band * 9 && node.c >= 1 && node.c <= 16 && node.edges.length > 1
          && !occupied.has(node.index));
        const idealX = 2 + noise(place.id + "column") * 13;
        const idealY = 1 + band * 9 + noise(place.id + "row") * 8;
        const sortScore = n => (n.c - idealX) ** 2 + (n.r - idealY) ** 2;
        candidates.sort((a, b) => sortScore(a) - sortScore(b));
        const node = candidates[0];
        if (!node) throw new Error(`地图地点超出区域容量：${place.id}`);
        occupied.add(node.index);
        return [place.id, { ...place, node }];
      }));
    }

    position(id) {
      const node = this.places.get(id)?.node;
      return node ? { x: node.x, y: node.y } : null;
    }

    route(id) {
      if (!this.places.has(id)) return null;
      if (!this.routes.has(id)) {
        this.routes.set(id, routeTo(this.graph, this.origin, this.places.get(id).node));
      }
      return this.routes.get(id);
    }

    pickupRoute(seed) {
      const grid = this.graph.grids.get(-1);
      const options = [grid[13][2], grid[17][3], grid[14][5], grid[17][0], grid[12][1], grid[16][5]];
      return routeTo(this.graph, options[hash(seed) % options.length], this.origin);
    }

    setRoute(route) {
      if (route === this.activeRoute) return;
      this.activeRoute = route;
      if (route?.points.length) this.fitRoute(route.points);
      this.schedule();
    }

    setVehicle(point, angleRadians = 0) {
      this.vehicle = point ? { ...point, angle: angleRadians } : null;
      this.schedule();
    }

    setVisited(ids) {
      this.visited = new Set(ids);
      this.schedule();
    }

    setSelected(id) {
      this.selected = id;
      this.schedule();
    }

    resize() {
      this.width = Math.max(1, this.container.clientWidth);
      this.height = Math.max(1, this.container.clientHeight);
      this.dpr = Math.min(2.5, Number(window.devicePixelRatio) || 1);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.basemap.width = this.canvas.width;
      this.basemap.height = this.canvas.height;
      this.viewStamp = null;
      if (this.activeRoute) this.fitRoute(this.activeRoute.points);
      else if (this.overview) this.showCountry();
      else if (!this.changedView) this.resetView();
      this.schedule();
    }

    viewBox() {
      if (this.width <= 700) {
        return { x: 12, y: 23, width: this.width - 62, height: Math.max(80, this.height * 0.47 - 23) };
      }
      return { x: 406, y: 32, width: Math.max(160, this.width - 470), height: this.height - 96 };
    }

    fitRoute(points) {
      this.overview = false;
      const box = this.viewBox();
      const xs = points.map(p => p.x);
      const ys = points.map(p => p.y);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      this.scale = clamp(Math.min((box.width - 47) / Math.max(125, maxX - minX), (box.height - 45) / Math.max(95, maxY - minY)), 0.1, 0.96);
      this.anchor({ x: (minX + maxX) / 2, y: (minY + maxY) / 2 }, box.x + box.width / 2, box.y + box.height / 2);
    }

    anchor(point, x, y) {
      this.centre = { x: point.x + (this.width / 2 - x) / this.scale, y: point.y + (this.height / 2 - y) / this.scale };
    }

    focusPlace(id) {
      const p = this.position(id);
      if (!p) return;
      const box = this.viewBox();
      this.changedView = true;
      this.overview = false;
      this.scale = Math.max(this.scale, this.width <= 700 ? 0.52 : 0.68);
      this.anchor(p, box.x + box.width / 2, box.y + box.height * 0.48);
      this.schedule();
    }

    resetView() {
      this.changedView = false;
      this.overview = false;
      const mobile = this.width <= 700;
      this.scale = mobile ? clamp(this.width / 840, 0.36, 0.63) : clamp(Math.min(this.width / 1675, this.height / 1120), 0.51, 0.92);
      this.anchor(this.home, mobile ? this.width * 0.52 : Math.max(445, this.width * 0.60), this.height * (mobile ? 0.37 : 0.49));
      this.schedule();
    }

    overviewScale() {
      const box = this.viewBox();
      const countryWidth = COUNTRY.east - COUNTRY.west;
      const countryHeight = COUNTRY.south - COUNTRY.north;
      return Math.min(Math.max(30, box.width - 20) / countryWidth, Math.max(30, box.height - 20) / countryHeight);
    }

    showCountry() {
      const box = this.viewBox();
      const centre = { x: (COUNTRY.west + COUNTRY.east) / 2, y: (COUNTRY.north + COUNTRY.south) / 2 };
      this.scale = this.overviewScale();
      this.anchor(centre, box.x + box.width / 2, box.y + box.height / 2);
      this.overview = true;
      this.changedView = true;
      this.schedule();
    }

    boundView() {
      const box = this.viewBox();
      const offsetX = (this.width / 2 - box.x - box.width / 2) / this.scale;
      const offsetY = (this.height / 2 - box.y - box.height / 2) / this.scale;
      this.centre.x = clamp(this.centre.x, COUNTRY.west + offsetX, COUNTRY.east + offsetX);
      this.centre.y = clamp(this.centre.y, COUNTRY.north + offsetY, COUNTRY.south + offsetY);
    }

    zoomBy(multiplier, x, y) {
      const previous = this.scale;
      const minimum = this.overviewScale();
      if (previous * multiplier <= minimum) {
        this.showCountry();
        return;
      }
      const box = this.viewBox();
      x ??= box.x + box.width / 2;
      y ??= box.y + box.height / 2;
      this.overview = false;
      this.scale = Math.min(previous * multiplier, 2.5);
      this.centre.x += (x - this.width / 2) * (1 / previous - 1 / this.scale);
      this.centre.y += (y - this.height / 2) * (1 / previous - 1 / this.scale);
      this.boundView();
      this.changedView = true;
      this.schedule();
    }

    pan(dx, dy) {
      this.centre.x -= dx / this.scale;
      this.centre.y -= dy / this.scale;
      this.boundView();
      this.changedView = true;
      this.schedule();
    }

    bindInteraction() {
      const canvas = this.canvas;
      const pointer = event => {
        const bounds = canvas.getBoundingClientRect();
        return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
      };
      canvas.addEventListener("pointerdown", event => {
        if (event.button !== 0 && event.pointerType === "mouse") return;
        const p = pointer(event);
        if (!this.pointers.size) {
          this.pressOrigin = p;
          this.dragged = false;
        } else {
          this.dragged = true;
        }
        this.pointers.set(event.pointerId, p);
        canvas.setPointerCapture(event.pointerId);
        canvas.style.cursor = "grabbing";
      });
      canvas.addEventListener("pointermove", event => {
        const p = pointer(event);
        if (!this.pointers.has(event.pointerId)) {
          canvas.style.cursor = this.nearest(p, 15) ? "pointer" : "grab";
          return;
        }
        const previous = this.pointers.get(event.pointerId);
        this.pointers.set(event.pointerId, p);
        if (this.pointers.size > 1) {
          const other = [...this.pointers.entries()].find(([id]) => id !== event.pointerId)[1];
          const previousDistance = distance(previous, other);
          this.pan((p.x - previous.x) / 2, (p.y - previous.y) / 2);
          if (previousDistance > 4) this.zoomBy(distance(p, other) / previousDistance, (p.x + other.x) / 2, (p.y + other.y) / 2);
        } else if (this.dragged || distance(p, this.pressOrigin) > 5) {
          const start = this.dragged ? previous : this.pressOrigin;
          this.dragged = true;
          this.pan(p.x - start.x, p.y - start.y);
        }
      });
      const end = event => {
        if (!this.pointers.delete(event.pointerId)) return;
        if (!this.pointers.size) canvas.style.cursor = "grab";
        if (event.type !== "pointerup" || this.dragged || this.pointers.size) return;
        const hit = this.nearest(pointer(event), event.pointerType === "touch" ? 23 : 16);
        if (hit) this.onSelect(hit.id);
      };
      canvas.addEventListener("pointerup", end);
      canvas.addEventListener("pointercancel", end);
      canvas.addEventListener("lostpointercapture", end);
      canvas.addEventListener("wheel", event => {
        event.preventDefault();
        const p = pointer(event);
        const delta = event.deltaY * (event.deltaMode === 1 ? 15 : 1);
        this.zoomBy(Math.exp(-clamp(delta, -259, 259) * 0.0019), p.x, p.y);
      }, { passive: false });
      canvas.addEventListener("keydown", event => {
        const move = { ArrowLeft: [52, 0], ArrowRight: [-52, 0], ArrowUp: [0, 52], ArrowDown: [0, -52] };
        if (move[event.key]) this.pan(...move[event.key]);
        else if (event.key === "+" || event.key === "=") this.zoomBy(1.25);
        else if (event.key === "-") this.zoomBy(0.8);
        else if (event.key === "Enter") {
          const box = this.viewBox();
          const hit = this.nearest({ x: box.x + box.width / 2, y: box.y + box.height / 2 }, Infinity);
          if (hit) this.onSelect(hit.id);
        } else return;
        event.preventDefault();
      });
    }

    nearest(point, radius) {
      let target = null;
      let label = null;
      let marker = null;
      let markerDistance = Infinity;
      for (const hit of this.hitTargets) {
        const d = distance(point, hit);
        if (d <= hit.radius + 1 && d < markerDistance) {
          marker = hit;
          markerDistance = d;
        }
        if (!label && hit.label && point.x >= hit.label.x && point.x <= hit.label.x + hit.label.w &&
          point.y >= hit.label.y && point.y <= hit.label.y + hit.label.h) label = hit;
        if (d >= radius) continue;
        radius = d;
        target = hit;
      }
      return marker ?? label ?? target;
    }

    schedule() {
      if (this.frame) return;
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this.draw();
      });
    }

    screen(point) {
      return {
        x: (point.x - this.centre.x) * this.scale + this.width / 2,
        y: (point.y - this.centre.y) * this.scale + this.height / 2
      };
    }

    draw() {
      const ctx = this.ctx;
      const { width, height, scale, dpr } = this;
      const stamp = `${this.centre.x}/${this.centre.y}/${scale}`;
      if (stamp !== this.viewStamp) {
        this.drawBasemap();
        this.viewStamp = stamp;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.drawImage(this.basemap, 0, 0, width, height);
      this.drawRoute();
      this.drawPlaces();
      this.drawOrigin();
      this.drawVehicle();
    }

    drawBasemap() {
      const ctx = this.basemapCtx;
      const { width, height, scale, dpr } = this;
      const offset = this.screen({ x: 0, y: 0 });
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#c2e6ef";
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.translate(offset.x, offset.y);
      ctx.scale(scale, scale);
      const country = this.graph.country;
      ctx.fillStyle = "#f2f3ec";
      ctx.fill(country.land);
      ctx.save();
      ctx.clip(country.land);
      this.drawCountryTerrain(ctx);
      this.drawTerrain(ctx);
      this.drawCountryRoads(ctx);
      this.drawRoads(ctx);
      ctx.restore();
      ctx.strokeStyle = "#83b7b7";
      ctx.lineWidth = Math.max(2.3, 0.87 / scale);
      ctx.stroke(country.land);
      ctx.restore();
      this.drawLabels(ctx);
    }

    drawCountryTerrain(ctx) {
      const country = this.graph.country;
      for (const range of country.ranges) {
        ctx.fillStyle = range.dense ? "#d1e5cf" : "#dbe9d6";
        ctx.fill(range.canopy);
        ctx.strokeStyle = "#b4ccb1";
        ctx.lineWidth = 1.1;
        for (const ridge of range.ridges) ctx.stroke(ridge);
      }
      ctx.fillStyle = "#b1dce8";
      for (const lake of country.lakes) ctx.fill(lake);
      ctx.fillStyle = "#eaf0e4";
      for (const meadow of country.verge) ctx.fill(meadow);
      ctx.fillStyle = "#e7eae0";
      ctx.fill(country.settlements);
      ctx.strokeStyle = "#afb9ac";
      ctx.lineWidth = Math.max(1.5, 0.7 / this.scale);
      ctx.setLineDash([13, 8]);
      ctx.stroke(country.provinces);
      ctx.setLineDash([]);
    }

    drawCountryRoads(ctx) {
      const country = this.graph.country;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#fcfcf6";
      ctx.stroke(country.ruralStreets);
      ctx.lineWidth = Math.max(8.4, 0.85 / this.scale);
      ctx.strokeStyle = "#dbd5bc";
      ctx.stroke(country.routes);
      ctx.lineWidth = Math.max(6.3, 0.55 / this.scale);
      ctx.strokeStyle = "#fcf1d3";
      ctx.stroke(country.routes);
    }

    drawTerrain(ctx) {
      const graph = this.graph;
      const colours = ["#efefe9", "#eeeee7", "#ebece5", "#f0efea", "#e8ede2"];
      ctx.fillStyle = "#eceee5";
      ctx.fill(graph.fringeBlocks);
      for (let i = 0; i < colours.length; i++) {
        ctx.fillStyle = colours[i];
        ctx.fill(graph.blockPaths[i]);
      }

      ctx.fillStyle = "#dbeedd";
      ctx.fill(graph.waterbanks);
      ctx.fillStyle = "#b7e2ed";
      ctx.fill(graph.waterways);

      for (const park of graph.parkShapes) {
        ctx.fillStyle = park.i % 3 === 0 ? "#d3e8d5" : "#dbeed9";
        ctx.fill(park.path);
        ctx.save();
        ctx.clip(park.path);
        ctx.fillStyle = "#cfe6d1";
        ctx.fill(park.grove);
        ctx.strokeStyle = "rgba(124,171,125,.19)";
        ctx.lineWidth = 0.8;
        for (const contour of park.contours) ctx.stroke(contour);
        if (park.water) {
          ctx.fillStyle = "#abdce8";
          ctx.fill(park.water);
        }
        ctx.restore();
      }
    }

    drawRoads(ctx) {
      const graph = this.graph;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const [index, path] of graph.fringeRoads.entries()) {
        ctx.lineWidth = ROAD_STYLES[index].width;
        ctx.strokeStyle = "#f8f9f3";
        ctx.stroke(path);
      }
      const paths = [...graph.roads, graph.bridgePath];
      const styles = [...ROAD_STYLES, ROAD_STYLES[3]];
      for (const [index, path] of paths.entries()) {
        const style = styles[index];
        ctx.strokeStyle = style.edge;
        ctx.lineWidth = style.width + (index >= 3 ? 2.6 : 1.8);
        ctx.stroke(path);
      }
      for (const [index, path] of paths.entries()) {
        const style = styles[index];
        ctx.strokeStyle = style.fill;
        ctx.lineWidth = style.width;
        ctx.stroke(path);
      }

      ctx.strokeStyle = "#a7b2ae";
      ctx.lineWidth = 1.35;
      ctx.stroke(graph.rail);
      ctx.strokeStyle = "#f8f9f5";
      ctx.lineWidth = 0.72;
      ctx.setLineDash([7, 6]);
      ctx.stroke(graph.rail);
      ctx.setLineDash([]);
      for (const p of graph.railStops) {
        ctx.fillStyle = "#fcfcf7";
        ctx.strokeStyle = "#99a6a0";
        ctx.beginPath();
        ctx.rect(p.x - 5, p.y - 5, 10, 10);
        ctx.fill();
        ctx.stroke();
      }
    }

    drawLabels(ctx) {
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      this.drawCountryLabels(ctx);
      if (this.scale < 0.24) return;
      ctx.font = "600 13px system-ui, sans-serif";
      ctx.fillStyle = "#78867d";
      ctx.strokeStyle = "rgba(249,250,244,.83)";
      ctx.lineWidth = 3.1;
      for (const p of this.graph.districtLabels) {
        if (!p.name) continue;
        const { x, y } = this.screen(p);
        ctx.strokeText(p.name, x, y);
        ctx.fillText(p.name, x, y);
      }
      if (this.scale < 0.41) return;

      ctx.font = "10px system-ui, sans-serif";
      ctx.fillStyle = "#8a806c";
      ctx.strokeStyle = "#fffaf1";
      ctx.lineWidth = 2.7;
      for (const p of this.graph.streetLabels) {
        const { x, y } = this.screen(p);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.angle);
        ctx.strokeText(p.name, 0, -1);
        ctx.fillText(p.name, 0, -1);
        ctx.restore();
      }
      ctx.fillStyle = "#5595a5";
      for (const y of [335, 1472]) {
        const p = this.screen({ x: riverCentre(y), y });
        ctx.fillText("临 江", p.x, p.y);
      }
    }

    drawCountryLabels(ctx) {
      const paint = (name, point, font, color, halo) => {
        const { x, y } = this.screen(point);
        if (x < -60 || x > this.width + 60 || y < -20 || y > this.height + 20) return;
        ctx.font = font;
        ctx.fillStyle = color;
        ctx.strokeStyle = halo;
        ctx.lineWidth = 3.1;
        ctx.strokeText(name, x, y);
        ctx.fillText(name, x, y);
      };
      if (this.scale < 0.37) {
        const colour = "#586f68";
        const halo = "#edf3e9";
        const compact = this.width <= 700 && this.scale < 0.12;
        const titleY = -1006 - (compact ? 9 / this.scale : 0);
        paint("岚 川 国", { x: 1390, y: titleY }, `700 ${compact ? 15 : 17}px system-ui, sans-serif`, colour, halo);
        if (this.scale > 0.08) {
          for (const [name, x, y] of [
            ["北岭州", 791, -404], ["西澜州", -619, 1005], ["东汀州", 3537, 895], ["南港州", 1515, 2695]
          ]) paint(name, { x, y }, "550 11px system-ui, sans-serif", "#739081", halo);
        }
        paint("东 岚 海", { x: 4375, y: 2188 }, "500 12px system-ui, sans-serif", "#538993", "#c2e6ef");
      }
      for (const city of this.graph.country.cities) {
        const p = this.screen(city);
        ctx.beginPath();
        ctx.arc(p.x, p.y, this.scale < 0.2 ? 2 : 2.8, 0, Math.PI * 2);
        ctx.fillStyle = "#84928a";
        ctx.strokeStyle = "#fbfbf6";
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
        paint(city.name, { x: city.x, y: city.y - 8 / this.scale }, "500 11px system-ui, sans-serif", "#56675f", "#f0f2e9");
      }
    }

    drawRoute() {
      if (!this.activeRoute?.points.length) return;
      const ctx = this.ctx;
      const path = new Path2D();
      trace(path, this.activeRoute.points.map(p => this.screen(p)));
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 8.2;
      ctx.stroke(path);
      ctx.strokeStyle = "#387cf0";
      ctx.lineWidth = 5.3;
      ctx.stroke(path);
    }

    drawPlaces() {
      const ctx = this.ctx;
      const targets = [];
      const labels = [];
      const home = this.screen(this.home);
      const reserved = [{ x: home.x - 13, y: home.y - 14, w: 80, h: 30 }];
      const slots = [...this.places.values()].map(place => {
        const active = place.id === this.selected;
        const visited = this.visited.has(place.id);
        const popular = Boolean(place.landmark);
        const radius = active ? 8 : visited ? 6.6 : popular ? 4.6 : this.scale >= 0.31 ? 3.6 : 2.3;
        return { place, ...this.screen(place.node), active, visited, radius, priority: (active ? 1000 : 0) + (popular ? 200 : 0) + (visited ? 40 : 0) };
      }).filter(p => (this.scale >= 0.17 || p.active || p.visited)
        && p.x >= -12 && p.y >= -12 && p.x <= this.width + 12 && p.y <= this.height + 12)
        .sort((a, b) => b.priority - a.priority);

      for (const p of slots) {
        const { x, y, place, active, visited, priority, radius } = p;
        const target = { id: place.id, x, y, radius };
        targets.push(target);
        this.drawMarker(p);
        if (!active && !visited && this.scale < (priority >= 200 ? 0.23 : 0.43)) continue;
        ctx.font = `${active ? 650 : 500} ${active ? 13 : 11.5}px system-ui, sans-serif`;
        const width = ctx.measureText(place.name).width + 5;
        const gap = visited || active ? 12 : 9;
        const choices = [
          { x: x + gap, y: y - 8, w: width, h: 16 },
          { x: x - gap - width, y: y - 8, w: width, h: 16 }
        ];
        if (active) choices.push({ x: x - width / 2, y: y - radius - 20, w: width, h: 16 });
        const box = choices.find(b => {
          if (b.x < 2 || b.y < 2 || b.x + b.w > this.width - 2 || b.y + b.h > this.height - 2) return false;
          if (reserved.some(r => b.x < r.x + r.w + 4 && b.x + b.w + 4 > r.x &&
            b.y < r.y + r.h + 2 && b.y + b.h + 2 > r.y)) return false;
          return !slots.some(dot => dot !== p && b.x <= dot.x + dot.radius + 1 &&
            b.x + b.w >= dot.x - dot.radius - 1 && b.y <= dot.y + dot.radius + 1 &&
            b.y + b.h >= dot.y - dot.radius - 1);
        }) ?? (active ? choices[0] : null);
        if (!box) continue;
        reserved.push(box);
        target.label = box;
        labels.push({ p, box });
      }

      ctx.lineJoin = "round";
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = "rgba(255,255,252,.94)";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      for (const { p, box } of labels) {
        ctx.font = `${p.active ? 650 : 500} ${p.active ? 13 : 11.5}px system-ui, sans-serif`;
        ctx.fillStyle = p.active ? "#2765d7" : p.visited ? "#405950" : "#465e58";
        ctx.strokeText(p.place.name, box.x, box.y + box.h / 2 + 0.4);
        ctx.fillText(p.place.name, box.x, box.y + box.h / 2 + 0.4);
      }
      this.hitTargets = targets;
    }

    drawMarker({ x, y, active, visited, place, radius }) {
      const ctx = this.ctx;
      const category = String(place.kind ?? "");
      const color = /车站|交通|轨道|机场/.test(category) ? "#6799b1" :
        /公园|山|林|湖/.test(category) ? "#77a083" :
          /酒店|旅馆|住宅/.test(category) ? "#a88d6e" : "#75918a";
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = active ? "#397bf1" : visited ? "#53696a" : color;
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = active ? 2.1 : 1.6;
      ctx.stroke();
      if (!visited) return;

      ctx.beginPath();
      ctx.moveTo(x - 3.3, y + 3.1);
      ctx.lineTo(x - 3.3, y - 0.6);
      ctx.quadraticCurveTo(x - 3.3, y - 3.9, x, y - 3.9);
      ctx.quadraticCurveTo(x + 3.3, y - 3.9, x + 3.3, y - 0.6);
      ctx.lineTo(x + 3.3, y + 3.1);
      ctx.closePath();
      ctx.fillStyle = "#f5f7f5";
      ctx.fill();
      ctx.strokeStyle = active ? "#397bf1" : "#53696a";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y - 2.1);
      ctx.lineTo(x, y + 0.8);
      ctx.moveTo(x - 1.4, y - 1);
      ctx.lineTo(x + 1.4, y - 1);
      ctx.stroke();
    }

    drawOrigin() {
      const ctx = this.ctx;
      const { x, y } = this.screen(this.home);
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(55,122,241,.18)";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = "#397bf1";
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2.6;
      ctx.fill();
      ctx.stroke();
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.font = "700 13px system-ui, sans-serif";
      ctx.lineWidth = 4;
      ctx.strokeText("家门口", x + 15, y);
      ctx.fillStyle = "#295aa8";
      ctx.fillText("家门口", x + 15, y);
    }

    drawVehicle() {
      if (!this.vehicle) return;
      const ctx = this.ctx;
      const { x, y } = this.screen(this.vehicle);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(this.vehicle.angle);
      ctx.shadowColor = "#2b456d55";
      ctx.shadowBlur = 5;
      ctx.beginPath();
      ctx.roundRect(-12, -7, 24, 14, 5);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#2966cb";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = "#9bbef5";
      ctx.fillRect(-5, -4.6, 8.5, 9.2);
      ctx.fillStyle = "#3d6bae";
      ctx.fillRect(5.3, -4.1, 2.7, 8.2);
      ctx.restore();
    }
  }

  window.DideMap = DideMap;
})();
