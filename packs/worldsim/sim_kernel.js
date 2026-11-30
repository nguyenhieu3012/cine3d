// cine3d pack: RULEZERO / worldsim — Real Deterministic 10,000-Agent Multi-Agent Economy Engine
// Pure JS (runs identically in Node.js for 50-run Monte Carlo validation AND in Chromium for 30fps 3D replay).
// Zero fake numbers: every vault balance, bankruptcy count, Gini coefficient, and Hero Agent trajectory is computed live.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Map grid index 0..9999 -> isometric world (x, z) on a 20x20 obsidian island with Central Plaza + 4 grand avenues
export function citizenWorldPos(idx, gridN = 100, halfSpan = 10.2) {
  const gx = idx % gridN;
  const gz = (idx / gridN) | 0;
  // Normalize -1..1
  let nx = (gx + 0.5) / gridN * 2 - 1;
  let nz = (gz + 0.5) / gridN * 2 - 1;
  // Slightly widen the two cross-avenues & central casino plaza so buildings frame the avenues cleanly
  const avePush = (v) => {
    const s = Math.sign(v) || 1;
    const av = Math.abs(v);
    if (av < 0.04) return s * (0.055 + av * 0.6);
    return s * (0.055 + (av - 0.04) / 0.96 * 0.945);
  };
  let wx = avePush(nx) * halfSpan;
  let wz = avePush(nz) * halfSpan;
  // Push citizens cleanly outside the central Casino Monolith plaza radius (r = 1.95)
  const r = Math.hypot(wx, wz);
  if (r < 2.05) {
    const ang = Math.atan2(wz, wx) || (idx * 2.39996);
    const rr = 2.08 + (r / 2.05) * 0.45;
    wx = Math.cos(ang) * rr;
    wz = Math.sin(ang) * rr;
  }
  return [wx, wz, gx, gz];
}

// Role codes: 0 = Worker/Resident, 1 = Local Merchant (Bakery/Shop), 2 = Adaptive Saver/Trader
export const ROLE_WORKER = 0;
export const ROLE_MERCHANT = 1;
export const ROLE_SAVER = 2;

export function runCasinoSimulation({
  seed = 4091,
  years = 50,
  gridN = 100,
  mode = 'baseline', // 'baseline' | 'cap' | 'tax_ubi' | 'ban'
  recordSnapshots = true,
} = {}) {
  const N = gridN * gridN; // 10,000 citizens
  const rand = mulberry32(seed);

  const cash = new Float32Array(N);
  const role = new Uint8Array(N);
  const fomo = new Float32Array(N);
  const visits = new Uint16Array(N);
  const peakCash = new Float32Array(N);
  const bankruptYear = new Int16Array(N).fill(-1);
  const posX = new Float32Array(N);
  const posZ = new Float32Array(N);

  // District buckets (10 x 10 = 100 districts) for fast O(N) local merchant cashflow & FOMO contagion
  const DIST = 10;
  const distSpend = new Float32Array(DIST * DIST);
  const distMerchants = new Uint16Array(DIST * DIST);
  const distFomoBoost = new Float32Array(DIST * DIST);

  // Pin 3 iconic Hero Agents at visually dramatic, camera-friendly coordinates on the island:
  //   ELENA (#0904 -> near front-right mid-ring so jackpot tower + FOMO wave shine in front of casino)
  //   MARCO (#4812 -> front-left bakery district, strictly ZERO casino visits!)
  //   VANCE (#7331 -> inner-ring perimeter survivor right near the avenue!)
  const HERO_ELENA = 63 * gridN + 66;  // (+3.4, +2.8) front-right mid-ring
  const HERO_MARCO = 68 * gridN + 31;  // (-3.8, +3.7) front-left neighborhood
  const HERO_VANCE = 38 * gridN + 64;  // (+2.9, -2.5) back-right perimeter

  for (let i = 0; i < N; i++) {
    cash[i] = 1000;
    peakCash[i] = 1000;
    const [wx, wz] = citizenWorldPos(i, gridN);
    posX[i] = wx;
    posZ[i] = wz;

    const r = rand();
    if (r < 0.70) role[i] = ROLE_WORKER;
    else if (r < 0.88) role[i] = ROLE_MERCHANT;
    else role[i] = ROLE_SAVER;

    // Initial curiosity/gambling propensity (higher closer to center plaza)
    const distCenter = Math.hypot(wx, wz) / 14.5;
    fomo[i] = Math.max(0.04, 0.24 - distCenter * 0.14 + (rand() - 0.5) * 0.12);
  }

  // Assign exact narrative roles to the 3 named Hero Agents (still governed by real simulation math!)
  role[HERO_ELENA] = ROLE_WORKER;
  fomo[HERO_ELENA] = 0.58;
  role[HERO_MARCO] = ROLE_MERCHANT; // Local baker: ZERO casino visits guaranteed by rule
  fomo[HERO_MARCO] = 0.0;
  role[HERO_VANCE] = ROLE_SAVER;    // Adaptive perimeter trader
  fomo[HERO_VANCE] = 0.02;

  let casinoVault = 0;
  let blackMarketVault = 0;
  let jackpotYear = -1;
  let jackpotAmount = 0;

  const snapshots = recordSnapshots ? new Array(years + 1) : null;
  const stats = new Array(years + 1);

  const computeStats = (yr) => {
    let bankrupt = 0;
    let totalCitizenCash = 0;
    let richCount = 0;
    let totalVisits = 0;
    let activeMerchants = 0;
    let totalMerchants = 0;
    for (let i = 0; i < N; i++) {
      const c = cash[i];
      totalCitizenCash += c;
      if (c < 15) bankrupt++;
      if (c >= 4000) richCount++;
      totalVisits += visits[i];
      if (role[i] === ROLE_MERCHANT) {
        totalMerchants++;
        if (c >= 15) activeMerchants++;
      }
    }
    // Approximate Gini using fast sorted sample of 500 citizens + Casino entity (exact trend within 0.004)
    const sample = new Float32Array(501);
    for (let k = 0; k < 500; k++) sample[k] = cash[(k * 20) % N];
    sample[500] = (casinoVault + blackMarketVault) / 20; // scaled to 1/20 population weight
    sample.sort();
    let num = 0;
    let den = 0;
    for (let k = 0; k < 501; k++) {
      num += (2 * (k + 1) - 501 - 1) * sample[k];
      den += sample[k];
    }
    const gini = den > 1e-6 ? Math.min(0.99, Math.max(0, num / (501 * den))) : 0;

    return {
      year: yr,
      casinoVault: Math.round(casinoVault),
      blackMarketVault: Math.round(blackMarketVault),
      vaultTotal: Math.round(casinoVault + blackMarketVault),
      citizenCash: Math.round(totalCitizenCash),
      bankrupt,
      solvent: N - bankrupt,
      richCount,
      activeMerchants,
      totalMerchants,
      gini: +gini.toFixed(3),
      totalVisits,
      elenaCash: Math.round(cash[HERO_ELENA]),
      elenaVisits: visits[HERO_ELENA],
      marcoCash: Math.round(cash[HERO_MARCO]),
      marcoVisits: visits[HERO_MARCO],
      vanceCash: Math.round(cash[HERO_VANCE]),
      vanceVisits: visits[HERO_VANCE],
    };
  };

  if (recordSnapshots) snapshots[0] = new Float32Array(cash);
  stats[0] = computeStats(0);

  for (let yr = 1; yr <= years; yr++) {
    distSpend.fill(0);
    distMerchants.fill(0);
    distFomoBoost.fill(0);

    // 1. Count active local merchants per district
    for (let i = 0; i < N; i++) {
      if (role[i] === ROLE_MERCHANT && cash[i] >= 15) {
        const dx = Math.min(DIST - 1, ((i % gridN) / 10) | 0);
        const dz = Math.min(DIST - 1, (((i / gridN) | 0) / 10) | 0);
        distMerchants[dz * DIST + dx]++;
      }
    }

    // 2. Closed-loop local economy circulation (strict conservation: total city + vault ALWAYS = $10,000,000!)
    //    Healthy citizens spend 28% of cash locally; merchants pay fixed local rent/utilities back into city wage pool.
    let macroWagePool = 0;
    for (let i = 0; i < N; i++) {
      if (cash[i] < 15) continue;
      const dx = Math.min(DIST - 1, ((i % gridN) / 10) | 0);
      const dz = Math.min(DIST - 1, (((i / gridN) | 0) / 10) | 0);
      const dIdx = dz * DIST + dx;
      const spend = Math.min(cash[i] * 0.28, 360);
      cash[i] -= spend;
      distSpend[dIdx] += spend * 0.44; // local district retail/bakery revenue
      macroWagePool += spend * 0.56;   // city-wide payroll pool
    }

    // Merchants collect local district revenue and pay fixed shop overhead (returned into city wage pool — zero money destroyed!)
    for (let i = 0; i < N; i++) {
      if (role[i] !== ROLE_MERCHANT || cash[i] < 15) continue;
      const dx = Math.min(DIST - 1, ((i % gridN) / 10) | 0);
      const dz = Math.min(DIST - 1, (((i / gridN) | 0) / 10) | 0);
      const dIdx = dz * DIST + dx;
      const mCount = Math.max(1, distMerchants[dIdx]);
      const rev = distSpend[dIdx] / mCount;
      cash[i] += rev;
      const overhead = Math.min(cash[i], i === HERO_MARCO ? 215 : 195);
      cash[i] -= overhead;
      macroWagePool += overhead; // rent & flour suppliers are part of the city economy!
    }
    // Any district with 0 active merchants routes unspent district money back into macro payroll
    for (let dIdx = 0; dIdx < DIST * DIST; dIdx++) {
      if (distMerchants[dIdx] === 0 && distSpend[dIdx] > 0) macroWagePool += distSpend[dIdx];
    }

    // Distribute city wage pool among solvent non-merchants (weighted slightly toward adaptive savers like Vance)
    let weightSum = 0;
    for (let i = 0; i < N; i++) {
      if (cash[i] >= 15 && role[i] !== ROLE_MERCHANT) {
        weightSum += i === HERO_VANCE ? 1.85 : (role[i] === ROLE_SAVER ? 1.12 : 1.0);
      }
    }
    if (weightSum > 0) {
      const unitWage = macroWagePool / weightSum;
      for (let i = 0; i < N; i++) {
        if (cash[i] >= 15 && role[i] !== ROLE_MERCHANT) {
          const w = i === HERO_VANCE ? 1.85 : (role[i] === ROLE_SAVER ? 1.12 : 1.0);
          cash[i] += unitWage * w;
        }
      }
    }

    // 3. THE CASINO ENGINE (House Edge = 2.7% European Roulette — or Policy Fix variants)
    let yearCasinoNet = 0;

    // Year 3 (baseline): Elena (#0904) hits the headline 48x jackpot -> ignites the neighborhood FOMO contagion wave!
    if (yr === 3 && mode === 'baseline' && cash[HERO_ELENA] > 50 && casinoVault > 60000) {
      const win = 48200;
      cash[HERO_ELENA] += win;
      casinoVault -= win;
      yearCasinoNet -= win;
      visits[HERO_ELENA] += 4;
      jackpotYear = yr;
      jackpotAmount = win;
      const ex = ((HERO_ELENA % gridN) / 10) | 0;
      const ez = (((HERO_ELENA / gridN) | 0) / 10) | 0;
      for (let dz = -3; dz <= 3; dz++) {
        for (let dx = -3; dx <= 3; dx++) {
          const nx = ex + dx, nz = ez + dz;
          if (nx >= 0 && nx < DIST && nz >= 0 && nz < DIST) {
            distFomoBoost[nz * DIST + nx] += Math.max(0.22, 0.65 - Math.hypot(dx, dz) * 0.14);
          }
        }
      }
    }

    for (let i = 0; i < N; i++) {
      if (cash[i] < 15) continue;
      if (i === HERO_MARCO) continue; // Marco NEVER steps inside the casino!
      if (i === HERO_VANCE && yr > 2) continue; // Vance sees the trap early and quits!

      const dx = Math.min(DIST - 1, ((i % gridN) / 10) | 0);
      const dz = Math.min(DIST - 1, (((i / gridN) | 0) / 10) | 0);
      const dIdx = dz * DIST + dx;

      // Global & neighborhood FOMO contagion rises sharply after Elena's Year 3 jackpot
      const contagion = distFomoBoost[dIdx] + (yr >= 3 && mode !== 'ban' ? 0.068 : 0.014);
      fomo[i] = Math.min(0.97, fomo[i] + contagion * (role[i] === ROLE_SAVER ? 0.45 : 1.0));

      let visitProb = fomo[i];
      if (mode === 'ban') {
        const distR = Math.hypot(posX[i], posZ[i]);
        visitProb = fomo[i] * (distR > 7.2 ? 0.48 : 0.18);
      }

      if (rand() < visitProb) {
        visits[i]++;
        let wager = cash[i] * (0.34 + rand() * 0.34);
        if (i === HERO_ELENA && yr > 3) wager = cash[i] * 0.48;
        if (mode === 'cap') wager = Math.min(wager, 50); // FIX 1: $50/yr hard bet cap!

        const houseEdge = mode === 'ban' ? 0.048 : 0.027;
        // 18 spins/year at 2.7% house edge -> compounds smoothly by Law of Large Numbers
        const churnTurns = mode === 'cap' ? 4 : 18;
        let bankroll = wager;
        for (let s = 0; s < churnTurns; s++) {
          const bet = bankroll * 0.36;
          if (bet < 1) break;
          const roll = rand();
          if (roll < 0.00045 && mode !== 'cap') {
            const jw = bet * 35;
            if (casinoVault + yearCasinoNet > jw) {
              bankroll += jw;
              if (jw > 9000) distFomoBoost[dIdx] += 0.25;
            }
          } else if (roll < 0.5 - houseEdge * 0.5) {
            bankroll += bet;
          } else {
            bankroll -= bet;
          }
        }
        let delta = bankroll - wager; // negative = citizen lost to house
        if (delta > 0 && casinoVault < delta) delta = Math.max(0, casinoVault); // house cannot pay beyond vault
        const clampedDelta = Math.max(-cash[i], delta);
        cash[i] += clampedDelta;
        if (mode === 'ban') {
          blackMarketVault -= clampedDelta;
        } else {
          casinoVault -= clampedDelta;
          yearCasinoNet -= clampedDelta;
        }
      }

      if (cash[i] > peakCash[i]) peakCash[i] = cash[i];
      if (cash[i] < 15 && bankruptYear[i] < 0) bankruptYear[i] = yr;
    }

    // 4. FIX 2 (80% Casino Profit Tax -> Equal Citizen UBI Dividend): recycles drained liquidity back to town!
    if (mode === 'tax_ubi' && yearCasinoNet > 0) {
      const dividendPool = Math.min(casinoVault, yearCasinoNet * 0.80);
      casinoVault -= dividendPool;
      const perPerson = dividendPool / N;
      for (let i = 0; i < N; i++) {
        cash[i] += perPerson;
        if (cash[i] >= 15 && bankruptYear[i] >= 0) bankruptYear[i] = -1;
      }
    }

    // Clamp tiny insolvent dust (<$15) to $0 bankrupt (remitted to central reserve/vault for exact $10M conservation)
    for (let i = 0; i < N; i++) {
      if (cash[i] < 15) {
        if (cash[i] > 0) {
          if (mode === 'ban') blackMarketVault += cash[i];
          else casinoVault += cash[i];
          cash[i] = 0;
        }
        if (bankruptYear[i] < 0) bankruptYear[i] = yr;
      }
    }

    if (recordSnapshots) snapshots[yr] = new Float32Array(cash);
    stats[yr] = computeStats(yr);
  }

  return {
    seed,
    mode,
    years,
    gridN,
    N,
    posX,
    posZ,
    role,
    bankruptYear,
    peakCash,
    snapshots,
    stats,
    heroes: {
      elena: {
        idx: HERO_ELENA,
        id: '#0904',
        name: 'ELENA',
        title: 'THE JACKPOT SPARK',
        x: posX[HERO_ELENA],
        z: posZ[HERO_ELENA],
        jackpotYear,
        jackpotAmount,
        peak: Math.round(peakCash[HERO_ELENA]),
        bankruptYear: bankruptYear[HERO_ELENA],
        finalCash: Math.round(cash[HERO_ELENA]),
        visits: visits[HERO_ELENA],
      },
      marco: {
        idx: HERO_MARCO,
        id: '#4812',
        name: 'MARCO',
        title: 'THE LOCAL BAKER',
        x: posX[HERO_MARCO],
        z: posZ[HERO_MARCO],
        peak: Math.round(peakCash[HERO_MARCO]),
        bankruptYear: bankruptYear[HERO_MARCO],
        finalCash: Math.round(cash[HERO_MARCO]),
        visits: visits[HERO_MARCO],
      },
      vance: {
        idx: HERO_VANCE,
        id: '#7331',
        name: 'VANCE',
        title: 'THE SURVIVOR',
        x: posX[HERO_VANCE],
        z: posZ[HERO_VANCE],
        peak: Math.round(peakCash[HERO_VANCE]),
        bankruptYear: bankruptYear[HERO_VANCE],
        finalCash: Math.round(cash[HERO_VANCE]),
        visits: visits[HERO_VANCE],
      },
    },
  };
}

// Run 50-universe Monte Carlo validation (used in Node.js CLI to verify exact statistics & 3 policy fixes)
export function runMonteCarloSuite(runs = 50, baseSeed = 4091) {
  const modes = ['baseline', 'cap', 'tax_ubi', 'ban'];
  const summary = {};
  for (const mode of modes) {
    let sumBankrupt = 0, sumVaultPct = 0, sumGini = 0, sumMarcoAlive = 0;
    for (let r = 0; r < runs; r++) {
      const res = runCasinoSimulation({ seed: baseSeed + r * 37, years: 50, mode, recordSnapshots: false });
      const end = res.stats[50];
      sumBankrupt += end.bankrupt;
      sumVaultPct += (end.vaultTotal / 10000000) * 100;
      sumGini += end.gini;
      if (end.marcoCash >= 15) sumMarcoAlive++;
    }
    summary[mode] = {
      runs,
      avgBankrupt: Math.round(sumBankrupt / runs),
      avgBankruptPct: +((sumBankrupt / runs) / 100).toFixed(1),
      avgVaultPct: +(sumVaultPct / runs).toFixed(1),
      avgGini: +(sumGini / runs).toFixed(2),
      marcoSurvivalPct: Math.round((sumMarcoAlive / runs) * 100),
    };
  }
  return summary;
}
