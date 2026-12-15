/* ==========================================================================
   Seoha's FaFa Lab — 4050 절세·은퇴 원클릭 계산기 UI Controller
   ========================================================================== */
(function () {
  "use strict";
  const E = window.FafaCalcEngine;
  const $ = (id) => document.getElementById(id);

  const state = {
    tab: "nhis",
    bpHousehold: "single",
    bpRegion: "metro",
    npsAge: 65,
    yetBracket: "under55",
    yetHometown: 20,
    yetChildren: 1,
    lastSummary: {}
  };

  function fmtWon(n) {
    return `${Math.round(n).toLocaleString("ko-KR")}원`;
  }
  function fmtMan(n, dec = 0) {
    const val = dec > 0 ? Number(n).toFixed(dec) : Math.round(n);
    return `${Number(val).toLocaleString("ko-KR")}만 원`;
  }

  function showToast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove("show"), 2400);
  }

  // Bidirectional sync between range slider and number input
  function bindPair(numId, rangeId, onUpdate) {
    const numEl = $(numId);
    const rngEl = $(rangeId);
    if (!numEl || !rngEl) return;
    rngEl.addEventListener("input", () => {
      numEl.value = rngEl.value;
      onUpdate();
    });
    numEl.addEventListener("input", () => {
      const v = Number(numEl.value) || 0;
      const clamped = Math.min(Number(rngEl.max), Math.max(Number(rngEl.min), v));
      rngEl.value = clamped;
      onUpdate();
    });
  }

  function bindSeg(groupId, onChange) {
    const grp = $(groupId);
    if (!grp) return;
    grp.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        grp.querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        onChange(btn.dataset.val);
      });
    });
  }

  // Tab switching + URL Hash support
  const validTabs = ["nhis", "basic-pension", "us-tax", "nps-breakeven", "year-end-tax"];
  function activateTab(tab, pushHash = true) {
    if (!validTabs.includes(tab)) tab = "nhis";
    state.tab = tab;
    document.querySelectorAll(".tab-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === tab);
    });
    document.querySelectorAll(".calc-panel").forEach((p) => {
      p.classList.toggle("active", p.id === `panel-${tab}`);
    });
    if (pushHash && window.location.hash !== `#${tab}`) {
      history.replaceState(null, "", `#${tab}`);
    }
  }

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => activateTab(btn.dataset.tab, true));
  });
  window.addEventListener("hashchange", () => {
    const h = window.location.hash.replace("#", "");
    if (validTabs.includes(h)) activateTab(h, false);
  });

  // =========================================================================
  // CALC 1: NHIS 2026
  // =========================================================================
  function updateNhis() {
    const res = E.calcNhis2026({
      publicPension: $("nhis-pub").value,
      privatePension: $("nhis-priv").value,
      finIncome: $("nhis-fin").value,
      bizIncome: $("nhis-biz").value,
      hasBizReg: $("nhis-bizreg").checked,
      otherIncome: $("nhis-other").value,
      propTaxBase: $("nhis-prop").value
    });

    const banner = $("nhis-banner");
    banner.className = "status-banner " + (res.isDependentEligible ? "pass" : "danger");
    if (res.isDependentEligible) {
      $("nhis-headline").textContent = "피부양자 자격 유지 가능 (건보료 0원)";
      $("nhis-sub").textContent = "2026년 소득·재산 요건을 모두 충족합니다. 가족 중 직장가입자 밑으로 피부양자 등재가 가능합니다.";
    } else {
      $("nhis-headline").textContent = "피부양자 탈락 → 지역가입자 전환 예상!";
      $("nhis-sub").textContent = "탈락 사유: " + res.reasons.join(" / ");
    }

    $("nhis-total-month").textContent = fmtWon(res.totalMonthlyWon);
    $("nhis-total-year").textContent = `연간 약 ${fmtWon(res.annualTotalWon)} (장기요양 포함)`;
    $("nhis-counted-inc").textContent = fmtMan(res.totalCountedIncome);
    $("nhis-b-inc").textContent = fmtWon(res.monthlyIncomePremiumWon);
    $("nhis-b-prop").textContent = fmtWon(res.monthlyPropPremiumWon);
    $("nhis-b-ltc").textContent = fmtWon(res.ltcWon);
    $("nhis-b-priv").textContent = `${fmtMan(res.privatePensionExcluded)} (건보료 0% 미반영)`;

    const alertEl = $("nhis-alert");
    if (res.finCliffWarning) {
      alertEl.className = "tip-box danger";
      alertEl.textContent = res.finCliffWarning + " 배당·이자 자산은 중개형 ISA·연금저축으로 분산해 1,000만 원 이하로 유지하세요.";
    } else if (!res.isDependentEligible) {
      alertEl.className = "tip-box warn";
      alertEl.textContent = "퇴직 직후 지역건보료가 직장 때보다 비싸다면, 퇴직 후 2개월 이내 ‘임의계속가입제도(최대 36개월)’를 신청해 직장 건보료 수준으로 방어하세요!";
    } else {
      alertEl.className = "tip-box";
      alertEl.textContent = "핵심 팁: 사적연금(연금저축·IRP)은 건보료 소득에 0% 반영됩니다. 은퇴 현금흐름을 사적연금·비과세 ISA 중심으로 설계하면 피부양자 자격을 오래 지킬 수 있습니다.";
    }

    state.lastSummary.nhis =
      `[2026 은퇴자 건보료 진단 결과]\n` +
      `• 피부양자 판정: ${res.isDependentEligible ? "유지 가능 (0원)" : "탈락 예상 (" + res.reasons[0] + ")"}\n` +
      `• 지역가입자 전환 시 예상: 월 ${fmtWon(res.totalMonthlyWon)} (연 ${fmtWon(res.annualTotalWon)})\n` +
      `• 건보 반영 연소득: ${fmtMan(res.totalCountedIncome)} (사적연금 ${fmtMan(res.privatePensionExcluded)} 제외)\n` +
      `👉 무료 계산기: https://calc.1ha2parks.co.kr/#nhis`;
  }

  // =========================================================================
  // CALC 2: BASIC PENSION 2026
  // =========================================================================
  function updateBp() {
    const res = E.calcBasicPension2026({
      household: state.bpHousehold,
      region: state.bpRegion,
      workMonthly: $("bp-work").value,
      publicPensionMonthly: $("bp-pub").value,
      privatePensionMonthly: $("bp-priv").value,
      generalAsset: $("bp-gen").value,
      finAsset: $("bp-fin").value,
      debt: $("bp-debt").value,
      hasLuxuryCar: $("bp-car").checked,
      luxuryCarValue: 4000
    });

    const banner = $("bp-banner");
    banner.className = "status-banner " + (res.eligible ? "pass" : "danger");
    if (res.eligible) {
      $("bp-headline").textContent = "2026년 기초연금 수급 가능 구간입니다!";
      $("bp-sub").textContent = `소득인정액(${fmtMan(res.totalRecognized, 1)})이 선정기준액(${fmtMan(res.cutoff, 1)}) 이하입니다.`;
    } else {
      $("bp-headline").textContent = `선정기준액 ${fmtMan(Math.abs(res.gap), 1)} 초과 (탈락 구간)`;
      $("bp-sub").textContent = res.carMonthlyEval > 0
        ? "4,000만 원 이상 고급차 보유 시 차량가액 100%가 월 소득으로 환산되어 즉시 탈락합니다!"
        : "부채(주택연금 포함) 활용 또는 55~64세 IRP 선인출 전략으로 65세 소득인정액을 낮출 수 있습니다.";
    }

    $("bp-recog-txt").textContent = fmtMan(res.totalRecognized, 1);
    $("bp-cut-txt").textContent = fmtMan(res.cutoff, 1);
    const meter = $("bp-meter");
    meter.style.width = `${Math.min(100, res.ratioPct)}%`;
    meter.className = "meter-fill" + (!res.eligible ? " danger" : (res.ratioPct > 85 ? " warn" : ""));

    $("bp-payout").textContent = res.eligible ? `최대 ${fmtMan(res.estMonthlyPayout, 2)}` : "0원 (탈락)";
    $("bp-25yr").textContent = `최대 수급 시 25년 누적 가치 약 ${(res.value25YrMan / 10000).toFixed(2)}억 원`;
    $("bp-gap").textContent = (res.gap >= 0 ? "+" : "") + fmtMan(res.gap, 1);
    $("bp-gap").style.color = res.gap >= 0 ? "#047857" : "#B91C1C";

    $("bp-b-inc").textContent = fmtMan(res.incomeEval, 1);
    $("bp-b-asset").textContent = fmtMan(res.assetMonthlyEval, 1);
    $("bp-b-car").textContent = fmtMan(res.carMonthlyEval, 0);

    const alertEl = $("bp-alert");
    const notes = [];
    if (res.privatePensionNote) notes.push(res.privatePensionNote);
    if (res.npsLinkageRisk) notes.push("참고: 국민연금이 기준연금액의 150%(약 월 52.5만 원)를 초과하므로 국민연금 연계감액(최대 50% 감액) 구간 여부를 13편에서 확인하세요.");
    if (!notes.length) notes.push("핵심 전략: 주택연금은 월 소득에 0원 반영되면서 누적 대출잔액이 부채로 100% 차감되어 기초연금 수급에 매우 유리합니다.");
    alertEl.className = "tip-box " + (res.privatePensionNote ? "warn" : "");
    alertEl.textContent = notes.join(" ");

    state.lastSummary.bp =
      `[2026 65세 기초연금 자가진단 결과]\n` +
      `• 가구/기준선: ${res.isCouple ? "부부가구" : "단독가구"} (월 ${fmtMan(res.cutoff, 1)})\n` +
      `• 내 월 소득인정액: ${fmtMan(res.totalRecognized, 1)} (${res.eligible ? "수급 가능" : "기준 초과"})\n` +
      `• 예상 월 수령액: ${res.eligible ? fmtMan(res.estMonthlyPayout, 2) : "0원"}\n` +
      `👉 무료 계산기: https://calc.1ha2parks.co.kr/#basic-pension`;
  }

  // =========================================================================
  // CALC 3: US STOCK TAX 22%
  // =========================================================================
  function updateUs() {
    const res = E.calcUsStockTax({
      realizedGain: $("us-gain").value,
      lossOffset: $("us-loss").value,
      giftCost: $("us-gcost").value,
      giftNow: $("us-gnow").value
    });

    const banner = $("us-banner");
    banner.className = "status-banner " + (res.harvestSaving > 0 ? "pass" : (res.taxAfter === 0 ? "pass" : "warn"));
    if (res.harvestSaving > 0) {
      $("us-headline").textContent = `12월 손익통산으로 ${fmtMan(res.harvestSaving, 1)} 즉시 절세!`;
      $("us-sub").textContent = `2026년 최종 매도 마감일(2026.12.29 화요일 미국 장) 전 체결해야 2026년 귀속으로 합산됩니다.`;
    } else if (res.taxAfter === 0) {
      $("us-headline").textContent = "기본공제(연 250만 원) 이내 — 양도세 0원!";
      $("us-sub").textContent = "매년 250만 원 비과세 한도는 이월되지 않으므로 12월 마감 전 ‘250만 원 익절 후 재매수’로 평단을 올려두세요.";
    } else {
      $("us-headline").textContent = `예상 납부세액 ${fmtMan(res.taxAfter, 1)} (22% 분류과세)`;
      $("us-sub").textContent = "보유 중인 평가손실 종목을 2026.12.29(화) 전 매도해 손익통산하면 세금을 즉시 줄일 수 있습니다.";
    }

    $("us-tax-after").textContent = fmtMan(res.taxAfter, 1);
    $("us-tax-before").textContent = `손익통산 전: ${fmtMan(res.taxBefore, 1)} (22%)`;
    $("us-gift-save").textContent = res.giftOver600m ? "6억 한도 초과" : fmtMan(res.spouseGiftSaving, 1);
    $("us-gift-note").textContent = res.giftOver600m
      ? "배우자 10년 증여 비과세 한도(6억) 초과분은 증여세 발생"
      : "2025 신설 1년 이월과세(만 1년 경과 후 매도) 준수 시";

    $("us-b-net").textContent = fmtMan(res.netGain, 1);
    $("us-b-base").textContent = fmtMan(res.taxableAfter, 1);
    $("us-b-inst").textContent = res.installmentEligible
      ? `가능! (국세 ${fmtMan(res.natTaxAfter, 1)} → 5월 + 7/31 무이자 2회 분납)`
      : `해당 없음 (국세 ${fmtMan(res.natTaxAfter, 1)}, 1,000만 초과 시 가능)`;

    const depEl = $("us-b-dep");
    depEl.textContent = res.dependentTrap ? "경고! 공제 전 100만 초과 → 부양가족 탈락" : "안전 (연 순차익 100만 이하)";
    depEl.style.color = res.dependentTrap ? "#B91C1C" : "#047857";

    const alertEl = $("us-alert");
    if (res.dependentTrap) {
      alertEl.className = "tip-box danger";
      alertEl.textContent = `부양가족 100만 원 함정 경고: 양도세가 0원이어도 250만 원 공제 전 순 양도차익(${fmtMan(res.netGain, 1)})이 100만 원을 넘으면 배우자·자녀 연말정산 기본공제·카드공제가 연쇄 추징됩니다! (단, 2026년부터 대학생 자녀 등록금은 예외 유지)`;
    } else {
      alertEl.className = "tip-box";
      alertEl.textContent = "팩트체크: 미국주식 양도차익은 분류과세이므로 얼마를 벌어도 건강보험료 피부양자(연 2,000만)와 금융소득종합과세에 0% 미반영됩니다! (단, 배당금은 합산)";
    }

    state.lastSummary.us =
      `[미국주식 양도세 22% 절세 시뮬레이션]\n` +
      `• 실현 수익 ${fmtMan(res.gain)} - 손익통산 ${fmtMan(res.lossOffset)} = 순차익 ${fmtMan(res.netGain)}\n` +
      `• 최종 양도세: ${fmtMan(res.taxAfter, 1)} (손익통산 절세액 ${fmtMan(res.harvestSaving, 1)})\n` +
      `• 배우자 증여(만 1년 보유) 절세: ${res.giftOver600m ? "6억 한도 초과" : fmtMan(res.spouseGiftSaving, 1)}\n` +
      `👉 무료 계산기: https://calc.1ha2parks.co.kr/#us-tax`;
  }

  // =========================================================================
  // CALC 4: NPS BREAKEVEN + SVG CHART
  // =========================================================================
  function renderNpsChart(res) {
    const svg = $("nps-svg");
    const W = 500, H = 220;
    const padL = 44, padR = 16, padT = 16, padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const minAge = res.series[0].age;
    const maxAge = res.series[res.series.length - 1].age;
    const maxVal = Math.max(
      10000,
      ...res.series.map((d) => Math.max(d.early, d.normal, d.delay))
    );
    const niceMax = Math.ceil(maxVal / 10000) * 10000; // 억 단위 올림

    const xOf = (age) => padL + ((age - minAge) / (maxAge - minAge)) * plotW;
    const yOf = (val) => padT + plotH - (val / niceMax) * plotH;

    const pathOf = (key) =>
      res.series
        .map((d, i) => `${i === 0 ? "M" : "L"}${xOf(d.age).toFixed(1)},${yOf(d[key]).toFixed(1)}`)
        .join(" ");

    let grid = "";
    const steps = 4;
    for (let i = 0; i <= steps; i++) {
      const val = (niceMax / steps) * i;
      const y = yOf(val);
      grid += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#E2E8F0" stroke-width="1"/>`;
      grid += `<text x="${padL - 6}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="#64748B">${(val / 10000).toFixed(1)}억</text>`;
    }
    for (let age = Math.ceil(minAge / 5) * 5; age <= maxAge; age += 5) {
      const x = xOf(age);
      grid += `<line x1="${x}" y1="${padT}" x2="${x}" y2="${padT + plotH}" stroke="#F1F5F9" stroke-width="1"/>`;
      grid += `<text x="${x}" y="${H - 8}" text-anchor="middle" font-size="10.5" fill="#64748B">${age}세</text>`;
    }

    // Breakeven vertical markers
    let markers = "";
    if (res.beNormalOverEarlyReal) {
      const mx = xOf(res.beNormalOverEarlyReal);
      const pt = res.series.find((d) => d.age === res.beNormalOverEarlyReal);
      if (pt) {
        const my = yOf(pt.normal);
        markers += `<circle cx="${mx}" cy="${my}" r="4.5" fill="#1D4ED8" stroke="#fff" stroke-width="1.5"/>`;
        markers += `<text x="${mx}" y="${Math.max(padT + 12, my - 10)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#1D4ED8">정상역전 ${res.beNormalOverEarlyReal}세</text>`;
      }
    }
    if (res.beDelayOverNormalReal) {
      const mx = xOf(res.beDelayOverNormalReal);
      const pt = res.series.find((d) => d.age === res.beDelayOverNormalReal);
      if (pt) {
        const my = yOf(pt.delay);
        markers += `<circle cx="${mx}" cy="${my}" r="4.5" fill="#047857" stroke="#fff" stroke-width="1.5"/>`;
        markers += `<text x="${mx}" y="${Math.min(padT + plotH - 8, my + 16)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#047857">연기역전 ${res.beDelayOverNormalReal}세</text>`;
      }
    }

    svg.innerHTML =
      grid +
      `<path d="${pathOf("early")}" fill="none" stroke="#D97706" stroke-width="2.6" stroke-linecap="round"/>` +
      `<path d="${pathOf("normal")}" fill="none" stroke="#1D4ED8" stroke-width="2.8" stroke-linecap="round"/>` +
      `<path d="${pathOf("delay")}" fill="none" stroke="#047857" stroke-width="2.8" stroke-linecap="round"/>` +
      markers;
  }

  function updateNps() {
    const res = E.calcNpsBreakeven({
      normalAge: state.npsAge,
      normalMonthly: $("nps-monthly").value,
      earlyYears: $("nps-early").value,
      delayYears: $("nps-delay").value,
      includeNhisPenalty: $("nps-nhis-on").checked,
      nhisPenaltyMonthly: $("nps-nhis-cost").value
    });

    const banner = $("nps-banner");
    const nhisShifted = res.beDelayOverNormalReal !== res.beDelayOverNormalNom;
    banner.className = "status-banner " + (nhisShifted ? "warn" : "pass");
    if (nhisShifted) {
      $("nps-headline").textContent = `건보료 탈락 반영 시 연기 손익분기점: ${res.beDelayOverNormalReal ? res.beDelayOverNormalReal + "세" : "95세 이후!"}`;
      $("nps-sub").textContent = `명목상으로는 ${res.beDelayOverNormalNom}세지만, 연기수령으로 연 2,000만 원을 넘어 피부양자에서 탈락하면 실질 손익분기점이 대폭 뒤로 밀립니다!`;
    } else {
      $("nps-headline").textContent = `정상 역전 ${res.beNormalOverEarlyReal || "95+"}세 / 연기 역전 ${res.beDelayOverNormalReal || "95+"}세`;
      $("nps-sub").textContent = "기대수명(85~90세)과 은퇴 후 건강보험 피부양자 유지 여부를 함께 고려해 개시 시점을 선택하세요.";
    }

    $("nps-be-en").textContent = res.beNormalOverEarlyReal ? `${res.beNormalOverEarlyReal}세` : "95세+";
    $("nps-be-en-sub").textContent = `명목 기준: ${res.beNormalOverEarlyNom || "95+"}세`;
    $("nps-be-nd").textContent = res.beDelayOverNormalReal ? `${res.beDelayOverNormalReal}세` : "95세+";
    $("nps-be-nd-sub").textContent = `명목 기준: ${res.beDelayOverNormalNom || "95+"}세`;

    $("nps-lbl-e").textContent = `${res.earlyAge}세`;
    $("nps-lbl-n").textContent = `${res.normalAge}세`;
    $("nps-lbl-d").textContent = `${res.delayAge}세`;
    $("nps-val-e").textContent = `${fmtMan(res.netEarlyMonthly, 1)}${res.earlyDropsNhis && $("nps-nhis-on").checked ? " (건보 차감)" : ""}`;
    $("nps-val-n").textContent = `${fmtMan(res.netNormalMonthly, 1)}${res.normalDropsNhis && $("nps-nhis-on").checked ? " (건보 차감)" : ""}`;
    $("nps-val-d").textContent = `${fmtMan(res.netDelayMonthly, 1)}${res.delayDropsNhis && $("nps-nhis-on").checked ? " (건보 차감)" : ""}`;

    renderNpsChart(res);

    state.lastSummary.nps =
      `[국민연금 조기 vs 연기 손익분기점 결과]\n` +
      `• 정상(${res.normalAge}세) 월 ${fmtMan(res.normalMonthly)} 기준\n` +
      `• 조기(${res.earlyAge}세) 월 ${fmtMan(res.netEarlyMonthly, 1)} / 연기(${res.delayAge}세) 월 ${fmtMan(res.netDelayMonthly, 1)}\n` +
      `• 실질 손익분기: 정상역전 ${res.beNormalOverEarlyReal || "95+"}세 · 연기역전 ${res.beDelayOverNormalReal || "95+"}세\n` +
      `👉 무료 계산기: https://calc.1ha2parks.co.kr/#nps-breakeven`;
  }

  // =========================================================================
  // CALC 5: 2026 YEAR-END TAX
  // =========================================================================
  function updateYet() {
    const res = E.calcYearEndTax2026({
      salaryBracket: state.yetBracket,
      pensionDeposit: $("yet-pension").value,
      isaTransfer: $("yet-isa").value,
      hometownDonation: state.yetHometown,
      childrenCount: state.yetChildren,
      elemArtsFee: $("yet-arts").value,
      rentAnnual: $("yet-rent").value,
      married2026: $("yet-married").checked,
      estDeterminedTax: $("yet-det").value
    });

    const banner = $("yet-banner");
    banner.className = "status-banner " + (res.cappedByDetermined ? "warn" : "pass");
    if (res.cappedByDetermined) {
      $("yet-headline").textContent = `실제 환급 한도 ${fmtMan(res.effectiveCashRefund, 1)} (결정세액 0원 도달!)`;
      $("yet-sub").textContent = `계산된 세액공제(${fmtMan(res.totalTaxCredit, 1)}) 중 결정세액 초과분 ${fmtMan(res.unusedCredit, 1)}은 당해 환급 불가 → 연금 미공제 원금 확인서 등록으로 추후 비과세/이월 구제하세요!`;
    } else {
      $("yet-headline").textContent = `총 세액공제 ${fmtMan(res.totalTaxCredit, 1)}${res.hometownGift > 0 ? " (+답례품 " + res.hometownGift + "만)" : ""}`;
      $("yet-sub").textContent = `2026.12.31(목) 마감 전 실행 시 지방소득세 포함 실질 세금 절감 효과입니다.`;
    }

    $("yet-last3").textContent = fmtMan(res.lastCall3Refund, 1);
    $("yet-gift-note").textContent = res.hometownGift > 0
      ? `답례품 +${res.hometownGift}만 포함 총 ${fmtMan(res.lastCall3Refund + res.hometownGift, 1)} 혜택`
      : "연금·ISA·고향사랑 3종 막차 합산";

    $("yet-card-lim").textContent = fmtMan(res.cardBasicLimit, 0);
    $("yet-card-bonus").textContent = res.cardLimitBonus > 0
      ? `2026 자녀 수 반영 +${res.cardLimitBonus}만 원 자동 상향!`
      : "기본한도 적용 (자녀 1명 +50/25만 · 2명↑ +100/50만)";

    $("yet-prate").textContent = `${res.pensionRatePct}%`;
    $("yet-b-pen").textContent = fmtMan(res.pensionRefund, 1);
    $("yet-b-isa").textContent = fmtMan(res.isaRefund, 1);
    $("yet-b-ht").textContent = res.hometown > 0
      ? `${fmtMan(res.hometownRefund, 1)} (+답례품 ${res.hometownGift}만)`
      : "0원";
    $("yet-b-child").textContent = fmtMan(res.childRefund + res.elemArtsRefund, 1);
    $("yet-b-rent").textContent = !res.rentEligible && Number($("yet-rent").value) > 0
      ? `월세 제외(총급여 8천만↑) / 결혼 ${fmtMan(res.marriageRefund, 1)}`
      : fmtMan(res.rentRefund + res.marriageRefund, 1);

    const alertEl = $("yet-alert");
    if (res.cappedByDetermined) {
      alertEl.className = "tip-box warn";
      alertEl.textContent = "결정세액 주의: 12월 말 막차 입금 전 국세청 홈택스 ‘연말정산 미리보기’에서 예상 결정세액을 꼭 확인하세요. 초과 납입한 연금 원금은 5월 이후 ‘연금보험료 등 공제확인서’를 증권사에 제출해 비과세·이월 처리할 수 있습니다.";
    } else if (Number($("yet-arts").value) > 0) {
      alertEl.className = "tip-box";
      alertEl.textContent = "2026년 첫 시행 팁: 초등 1~2학년 예체능 학원비(태권도·피아노·미술 등)는 홈택스 간소화 자동 조회에서 누락될 확률이 높으니 1월에 학원 납입증명서를 꼭 직접 발급받으세요! (대학생 자녀 등록금은 2026년부터 소득요건 전면 폐지!)";
    } else {
      alertEl.className = "tip-box";
      alertEl.textContent = "마감 타임라인: 연금·ISA 전환은 12월 30~31일 16시 전, 고향사랑기부제는 12월 31일 23:30 전 결제 완료! 2027년 1월 20일(수) 이후 확정 PDF를 다운받으면 누락을 막을 수 있습니다.";
    }

    state.lastSummary.yet =
      `[2026년 귀속 연말정산 12/31 막차 환급 시뮬레이션]\n` +
      `• 12/31 막차 3종(연금+ISA+고향사랑): ${fmtMan(res.lastCall3Refund, 1)}${res.hometownGift > 0 ? " (+답례 " + res.hometownGift + "만)" : ""}\n` +
      `• 전체 예상 세액공제: ${fmtMan(res.totalTaxCredit, 1)} / 2026 카드 기본한도: ${fmtMan(res.cardBasicLimit)}\n` +
      `👉 무료 계산기: https://calc.1ha2parks.co.kr/#year-end-tax`;
  }

  // Bind all controls
  bindPair("nhis-pub", "nhis-pub-r", updateNhis);
  bindPair("nhis-priv", "nhis-priv-r", updateNhis);
  bindPair("nhis-fin", "nhis-fin-r", updateNhis);
  bindPair("nhis-biz", "nhis-biz-r", updateNhis);
  bindPair("nhis-other", "nhis-other-r", updateNhis);
  bindPair("nhis-prop", "nhis-prop-r", updateNhis);
  $("nhis-bizreg").addEventListener("change", updateNhis);

  bindSeg("bp-house-group", (v) => { state.bpHousehold = v; updateBp(); });
  bindSeg("bp-region-group", (v) => { state.bpRegion = v; updateBp(); });
  bindPair("bp-work", "bp-work-r", updateBp);
  bindPair("bp-pub", "bp-pub-r", updateBp);
  bindPair("bp-priv", "bp-priv-r", updateBp);
  bindPair("bp-gen", "bp-gen-r", updateBp);
  bindPair("bp-fin", "bp-fin-r", updateBp);
  bindPair("bp-debt", "bp-debt-r", updateBp);
  $("bp-car").addEventListener("change", updateBp);

  bindPair("us-gain", "us-gain-r", updateUs);
  bindPair("us-loss", "us-loss-r", updateUs);
  bindPair("us-gcost", "us-gcost-r", updateUs);
  bindPair("us-gnow", "us-gnow-r", updateUs);

  bindSeg("nps-age-group", (v) => { state.npsAge = Number(v); updateNps(); });
  bindPair("nps-monthly", "nps-monthly-r", updateNps);
  bindPair("nps-early", "nps-early-r", updateNps);
  bindPair("nps-delay", "nps-delay-r", updateNps);
  bindPair("nps-nhis-cost", "nps-nhis-cost-r", updateNps);
  $("nps-nhis-on").addEventListener("change", updateNps);

  bindSeg("yet-bracket-group", (v) => { state.yetBracket = v; updateYet(); });
  bindSeg("yet-hometown-group", (v) => { state.yetHometown = Number(v); updateYet(); });
  bindSeg("yet-child-group", (v) => { state.yetChildren = Number(v); updateYet(); });
  bindPair("yet-pension", "yet-pension-r", updateYet);
  bindPair("yet-isa", "yet-isa-r", updateYet);
  bindPair("yet-arts", "yet-arts-r", updateYet);
  bindPair("yet-rent", "yet-rent-r", updateYet);
  bindPair("yet-det", "yet-det-r", updateYet);
  $("yet-married").addEventListener("change", updateYet);

  // Copy buttons
  document.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.copy;
      const txt = state.lastSummary[key] || "";
      if (navigator.clipboard && txt) {
        navigator.clipboard.writeText(txt).then(() => showToast("계산 결과가 복사되었습니다! 카페·카톡에 붙여넣어 공유하세요."));
      } else {
        showToast("복사할 결과를 준비했습니다.");
      }
    });
  });

  // Initial render
  const initHash = window.location.hash.replace("#", "");
  if (validTabs.includes(initHash)) activateTab(initHash, false);
  updateNhis();
  updateBp();
  updateUs();
  updateNps();
  updateYet();
})();
