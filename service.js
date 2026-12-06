(() => {
  "use strict";

  const fleets = [
    { id: "umbrella", name: "保护伞出行", etaSeconds: 13, baseCents: 1290, kmCents: 234, waitCents: 65, bookingCents: 220 },
    { id: "vault-tec", name: "避难所科技接驳", etaSeconds: 15, baseCents: 1380, kmCents: 218, waitCents: 58, bookingCents: 180 },
    { id: "fazbear", name: "费斯熊娱乐接送", etaSeconds: 17, baseCents: 1050, kmCents: 202, waitCents: 52, bookingCents: 135 },
    { id: "linhe", name: "临河出租", etaSeconds: 12, baseCents: 1180, kmCents: 211, waitCents: 57, bookingCents: 95 },
    { id: "huancheng", name: "环城电召", etaSeconds: 14, baseCents: 1160, kmCents: 204, waitCents: 54, bookingCents: 125 },
    { id: "gangwan", name: "港湾出租", etaSeconds: 20, baseCents: 990, kmCents: 216, waitCents: 49, bookingCents: 170 },
    { id: "beiling", name: "北岭联运", etaSeconds: 18, baseCents: 1490, kmCents: 190, waitCents: 70, bookingCents: 180 },
    { id: "laojie", name: "老街车队", etaSeconds: 19, baseCents: 1000, kmCents: 182, waitCents: 45, bookingCents: 155 },
    { id: "nanzhan", name: "南站客运", etaSeconds: 16, baseCents: 1190, kmCents: 228, waitCents: 55, bookingCents: 200 },
    { id: "chengdong", name: "城东巡游", etaSeconds: 12, baseCents: 1080, kmCents: 221, waitCents: 61, bookingCents: 260 },
    { id: "anxing", name: "安行用车", etaSeconds: 22, baseCents: 1260, kmCents: 191, waitCents: 48, bookingCents: 200 },
    { id: "zhuanshengben", name: "专升本接送", etaSeconds: 26, baseCents: 480, kmCents: 94, waitCents: 27, bookingCents: 85 },
  ];

  const modes = [
    { id: "fixed", name: "一口价" },
    { id: "meter", name: "打表" },
  ];

  const fleetById = new Map(fleets.map((fleet) => [fleet.id, fleet]));

  function distance(km) {
    return Number.isFinite(km) ? Math.max(0, km) : 0;
  }

  function quote(fleetId, modeId, km) {
    const fleet = fleetById.get(fleetId);
    if (!fleet || (modeId !== "fixed" && modeId !== "meter")) return null;

    const tripKm = distance(km);
    const common = { fleetId, modeId, etaSeconds: fleet.etaSeconds };

    if (modeId === "fixed") {
      const cents = fleet.baseCents + fleet.bookingCents + Math.round(tripKm * fleet.kmCents);
      return { ...common, estimateCents: cents, minCents: cents, maxCents: cents };
    }

    const distanceTicks = Math.ceil(tripKm * 2);
    const slowTicks = 2 + Math.floor(tripKm / 5);
    const distanceStepCents = Math.round(fleet.kmCents / 2);
    const estimateCents = fleet.baseCents + distanceTicks * distanceStepCents + slowTicks * fleet.waitCents;

    return {
      ...common,
      estimateCents,
      minCents: estimateCents - fleet.waitCents,
      maxCents: estimateCents + fleet.waitCents * 2,
      baseCents: fleet.baseCents,
      distanceTicks,
      slowTicks,
      distanceStepCents,
      waitCents: fleet.waitCents,
    };
  }

  function dispatch(fleetIds, modeIds, km) {
    const selectedFleets = new Set(fleetIds);
    const selectedModes = new Set(modeIds);
    let winner = null;

    for (const fleet of fleets) {
      if (!selectedFleets.has(fleet.id)) continue;
      for (const mode of modes) {
        if (!selectedModes.has(mode.id)) continue;
        const candidate = quote(fleet.id, mode.id, km);
        const sameEtaAndCheaper = winner && candidate.etaSeconds === winner.etaSeconds && candidate.estimateCents < winner.estimateCents;
        if (!winner || candidate.etaSeconds < winner.etaSeconds || sameEtaAndCheaper) {
          winner = candidate;
        }
      }
    }

    return winner;
  }

  function meter(offer, tripProgress) {
    if (offer.modeId === "fixed") return offer.estimateCents;

    const progress = Math.min(1, Math.max(0, tripProgress));
    // Slow-speed increments fall near departure and arrival. Distance ticks
    // continue between them, so the running amount advances even on short rides.
    const slowProgress = progress < 0.5 ? progress * 1.4 : 0.7 + (progress - 0.5) * 0.6;
    return offer.baseCents
      + Math.floor(progress * offer.distanceTicks) * offer.distanceStepCents
      + Math.floor(slowProgress * offer.slowTicks) * offer.waitCents;
  }

  function rideSeconds(km) {
    return Math.round(Math.min(80, 35 + distance(km) * 1.9));
  }

  const surnames = ["张", "周", "陈", "王", "何", "赵", "孙", "严", "林", "蒋", "许", "方"];
  const cars = ["白色大众朗逸", "银色丰田卡罗拉", "白色比亚迪秦", "银色日产轩逸", "白色现代伊兰特", "灰色吉利帝豪"];
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";

  function makeDriver(fleetId, seed) {
    let hash = 2166136261;
    for (const character of `${fleetId}/${seed}`) {
      hash = Math.imul(hash ^ character.codePointAt(0), 16777619);
    }

    const number = hash >>> 0;
    const prefix = letters.charAt((number >>> 8) % letters.length);
    const suffix = (number % 10000).toString().padStart(4, "0");
    return {
      name: `${surnames[number % surnames.length]}师傅`,
      plate: `临A·${prefix}${suffix}`,
      car: cars[(number >>> 16) % cars.length],
      tail: ((number >>> 5) % 10000).toString().padStart(4, "0"),
    };
  }

  function formatMoney(cents) {
    return `¥${(cents / 100).toFixed(2)}`;
  }

  window.DideService = { fleets, modes, quote, dispatch, meter, rideSeconds, makeDriver, formatMoney };
})();
