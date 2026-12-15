/* ==========================================================================
   Seoha's FaFa Lab — 4050 절세·은퇴 원클릭 계산기 엔진 (2026년 확정 법령 기준)
   All calculations are pure functions (Node + Browser dual-compatible for testing)
   ========================================================================== */

(function (globalScope) {
  "use strict";

  const CONST_2026 = {
    // 2026년 건강보험료 기준
    NHIS_RATE: 0.0719,             // 2026 건강보험료율 7.19%
    LTC_RATIO: 0.1314,             // 장기요양보험료율 (건보료의 13.14%, 2026 확정 기준 근사/공식 0.9448%/7.19%)
    NHIS_PROP_DEDUCTION: 10000,    // 지역가입자 재산 기본공제 1억 원 (만 원 단위: 10,000)
    NHIS_POINT_VALUE: 211.5,       // 2026 재산 부과점수당 금액 211.5원
    NHIS_DEP_INCOME_LIMIT: 2000,   // 피부양자 연소득 상한 2,000만 원
    NHIS_DEP_PROP_HARD: 90000,     // 피부양자 재산과표 무조건 탈락선 9억 원
    NHIS_DEP_PROP_COND: 54000,     // 피부양자 조건부 재산과표 5.4억 원
    NHIS_DEP_COND_INC: 1000,       // 5.4억~9억 구간 연소득 상한 1,000만 원

    // 2026년 기초연금 기준 (보건복지부 고시)
    BP_CUTOFF_SINGLE: 247.0,       // 단독가구 선정기준액 월 247만 원
    BP_CUTOFF_COUPLE: 395.2,       // 부부가구 선정기준액 월 395.2만 원
    BP_MAX_SINGLE: 34.97,          // 단독가구 월 최대 34만 9,700원
    BP_MAX_COUPLE: 55.952,         // 부부가구 월 최대 55만 9,520원 (20% 부부감액 적용)
    BP_WORK_DEDUCT: 116.0,         // 근로소득 기본공제 월 116만 원
    BP_FIN_DEDUCT: 2000,           // 금융재산 공제 2,000만 원
    BP_REGION_DEDUCT: {
      metro: 13500,                // 대도시 1억 3,500만 원
      city: 8500,                  // 중소도시 8,500만 원
      rural: 7250                  // 농어촌 7,250만 원
    },

    // 해외주식 양도소득세 기준
    US_TAX_DEDUCT: 250,            // 연 기본공제 250만 원
    US_TAX_RATE: 0.22,             // 양도세 20% + 지방소득세 2%
    US_TAX_NAT_RATE: 0.20,         // 국세 20% (1,000만 초과 시 무이자 2개월 분납 판정)
    SPOUSE_GIFT_EXEMPT: 60000,     // 배우자 10년 증여재산공제 6억 원

    // 국민연금 조기/연기 증감률
    NPS_EARLY_RATE: 0.06,          // 연 6% 감액 (최대 5년 -30%)
    NPS_DELAY_RATE: 0.072,         // 연 7.2% 증액 (최대 5년 +36%)

    // 2026년 귀속 연말정산 확정 기준 (법률 제21221호 등 2026.1.1 시행)
    YET_PENSION_MAX: 900,          // 연금저축(600)+IRP 합산 연 900만 원
    YET_ISA_TRANSFER_MAX: 300,     // ISA 만기전환 10%, 최대 300만 원 추가
    YET_ELEM_ARTS_MAX: 300,        // 초등 저학년(9세↓·초2↓) 예체능 학원비 연 300만 원 (2026 신설)
    YET_RENT_MAX: 1000             // 무주택 월세 연 1,000만 원 (주말부부 각자·3자녀 100㎡ 완화)
  };

  /**
   * 지역가입자 재산 과세표준(1억 공제 후, 만 원 단위) -> 근사 부과점수 구간표 (국민건강보험법 시행령 별표4 기반 60등급 간이 근사)
   */
  function estimateNhisPropertyScore(netPropMan) {
    if (netPropMan <= 0) return 0;
    // 과표 공제후 구간별 대표 점수 (만 원 -> 점수)
    const table = [
      [450, 22], [900, 44], [1350, 68], [1800, 92], [2250, 117],
      [2700, 143], [3300, 173], [3900, 203], [4500, 232], [5200, 265],
      [6000, 300], [7000, 340], [8000, 378], [9000, 415], [10000, 450],
      [12000, 505], [15000, 580], [20000, 685], [25000, 775], [30000, 855],
      [40000, 995], [50000, 1110], [60000, 1215], [75000, 1345], [90000, 1465],
      [120000, 1650], [150000, 1805], [200000, 2015], [300000, 2320]
    ];
    for (let i = 0; i < table.length; i++) {
      if (netPropMan <= table[i][0]) return table[i][1];
    }
    return 2500;
  }

  /**
   * 1. 2026 은퇴자 건강보험료 & 피부양자 탈락 판독기
   * 모든 금액 단위: 만 원 (연간 소득, 재산세 과세표준)
   */
  function calcNhis2026(input) {
    const publicPension = Math.max(0, Number(input.publicPension) || 0);      // 공적연금 연액 (100% 반영)
    const privatePension = Math.max(0, Number(input.privatePension) || 0);    // 사적연금 연액 (0% 미반영!)
    const finIncome = Math.max(0, Number(input.finIncome) || 0);              // 이자·배당 연액
    const bizIncome = Math.max(0, Number(input.bizIncome) || 0);              // 사업소득 연액
    const hasBizReg = Boolean(input.hasBizReg);                               // 사업자등록 여부
    const otherIncome = Math.max(0, Number(input.otherIncome) || 0);          // 근로·기타 연액
    const propTaxBase = Math.max(0, Number(input.propTaxBase) || 0);          // 재산세 과세표준 (만 원)

    // 1,000만 원 초과 금융소득은 전액 반영 (1,000만 이하 0원 - 지역·피부양자 합산 1,000만 절벽!)
    const countedFin = finIncome > 1000 ? finIncome : 0;
    const totalCountedIncome = publicPension + countedFin + bizIncome + otherIncome;

    // 피부양자 탈락 사유 판정
    const reasons = [];
    if (hasBizReg && bizIncome > 0) {
      reasons.push("사업자등록이 있는 상태에서 사업소득이 1원 이상 발생 (즉시 탈락)");
    } else if (!hasBizReg && bizIncome > 500) {
      reasons.push(`미등록 사업소득(${bizIncome.toLocaleString()}만 원)이 연 500만 원 초과`);
    }
    if (totalCountedIncome > CONST_2026.NHIS_DEP_INCOME_LIMIT) {
      reasons.push(`건보 반영 합산 연소득(${totalCountedIncome.toLocaleString()}만 원)이 2,000만 원 초과`);
    }
    if (propTaxBase > CONST_2026.NHIS_DEP_PROP_HARD) {
      reasons.push(`재산세 과세표준(${(propTaxBase / 10000).toFixed(2)}억 원)이 9억 원 초과`);
    } else if (propTaxBase > CONST_2026.NHIS_DEP_PROP_COND && totalCountedIncome > CONST_2026.NHIS_DEP_COND_INC) {
      reasons.push(`재산 과표 5.4억~9억 구간에서 연소득(${totalCountedIncome.toLocaleString()}만 원)이 1,000만 원 초과`);
    }

    const isDependentEligible = reasons.length === 0;

    // 지역가입자 전환 시 월 보험료 산정 (공적연금은 지역가입자 소득 산정 시 50% 반영! 단, 피부양자 판정은 100%)
    const localIncomeBaseAnnual = (publicPension * 0.5) + countedFin + bizIncome + otherIncome;
    const monthlyIncomePremiumWon = Math.round(((localIncomeBaseAnnual * 10000) / 12) * CONST_2026.NHIS_RATE);

    const netProp = Math.max(0, propTaxBase - CONST_2026.NHIS_PROP_DEDUCTION);
    const propScore = estimateNhisPropertyScore(netProp);
    const monthlyPropPremiumWon = Math.round(propScore * CONST_2026.NHIS_POINT_VALUE);

    // 최저보험료 보정 (2026 약 20,160원 수준)
    const rawNhisWon = Math.max(20160, monthlyIncomePremiumWon + monthlyPropPremiumWon);
    const ltcWon = Math.round(rawNhisWon * CONST_2026.LTC_RATIO);
    const totalMonthlyWon = rawNhisWon + ltcWon;

    // 금융소득 1,000만 원 절벽 경고
    const finCliffWarning = finIncome > 900 && finIncome <= 1000
      ? "금융소득이 1,000만 원 절벽에 근접했습니다! 1,001만 원이 되는 순간 전액 건보 소득에 합산됩니다."
      : (finIncome > 1000 ? `금융소득 ${finIncome.toLocaleString()}만 원이 1,000만 원을 초과해 전액 건보 소득에 합산되었습니다.` : "");

    return {
      isDependentEligible,
      reasons,
      totalCountedIncome,
      countedFin,
      privatePensionExcluded: privatePension,
      monthlyIncomePremiumWon,
      monthlyPropPremiumWon,
      rawNhisWon,
      ltcWon,
      totalMonthlyWon,
      annualTotalWon: totalMonthlyWon * 12,
      finCliffWarning
    };
  }

  /**
   * 2. 2026 65세 기초연금 소득인정액 & 탈락 자가진단기
   * 금액 단위: 소득은 월 만 원, 재산/부채/차량은 만 원
   */
  function calcBasicPension2026(input) {
    const isCouple = input.household === "couple";
    const region = input.region || "metro";
    const workMonthly = Math.max(0, Number(input.workMonthly) || 0);
    const publicPensionMonthly = Math.max(0, Number(input.publicPensionMonthly) || 0);
    const privatePensionMonthly = Math.max(0, Number(input.privatePensionMonthly) || 0); // 시행령 제2조 포함!
    const otherMonthly = Math.max(0, Number(input.otherMonthly) || 0);

    const generalAsset = Math.max(0, Number(input.generalAsset) || 0);         // 주택·토지 시가표준액(만 원)
    const finAsset = Math.max(0, Number(input.finAsset) || 0);                 // 금융재산(만 원)
    const debt = Math.max(0, Number(input.debt) || 0);                         // 부채+주택연금 누적(만 원)
    const hasLuxuryCar = Boolean(input.hasLuxuryCar);                          // 4,000만 원 이상 고급차
    const luxuryCarValue = hasLuxuryCar ? Math.max(4000, Number(input.luxuryCarValue) || 4000) : 0;

    // 1) 월 소득평가액 (근로소득: 116만 공제 후 30% 추가 공제 → 0.7 곱함)
    const countedWork = workMonthly > CONST_2026.BP_WORK_DEDUCT
      ? (workMonthly - CONST_2026.BP_WORK_DEDUCT) * 0.7
      : 0;
    const incomeEval = countedWork + publicPensionMonthly + privatePensionMonthly + otherMonthly;

    // 2) 재산의 월 소득환산액
    const regionDeduct = CONST_2026.BP_REGION_DEDUCT[region] || 13500;
    const netGeneral = Math.max(0, generalAsset - regionDeduct);
    const netFin = Math.max(0, finAsset - CONST_2026.BP_FIN_DEDUCT);
    const netAssetAfterDebt = Math.max(0, (netGeneral + netFin) - debt);

    // 연 4% / 12개월 + 고급차 100% 월 환산
    const assetMonthlyEval = (netAssetAfterDebt * 0.04) / 12;
    const carMonthlyEval = hasLuxuryCar ? luxuryCarValue : 0;

    const totalRecognized = incomeEval + assetMonthlyEval + carMonthlyEval;
    const cutoff = isCouple ? CONST_2026.BP_CUTOFF_COUPLE : CONST_2026.BP_CUTOFF_SINGLE;
    const maxPayout = isCouple ? CONST_2026.BP_MAX_COUPLE : CONST_2026.BP_MAX_SINGLE;

    const eligible = totalRecognized <= cutoff;
    const gap = cutoff - totalRecognized; // 양수면 여유, 음수면 초과

    // 국민연금 150% 연계감액 참고 (단독 기준연금액 34.97만 × 150% = 약 52.45만 원 초과 시 연계감액 구간 진입 가능)
    const npsLinkageRisk = publicPensionMonthly > (CONST_2026.BP_MAX_SINGLE * 1.5);

    // 소득역전방지 감액 반영 근사 예상 수령액
    let estMonthlyPayout = 0;
    if (eligible) {
      estMonthlyPayout = Math.min(maxPayout, Math.max(3.5, cutoff - totalRecognized > maxPayout ? maxPayout : Math.ceil((cutoff - totalRecognized) / 2) * 2));
      if (cutoff - totalRecognized >= maxPayout) estMonthlyPayout = maxPayout;
    }

    return {
      isCouple,
      cutoff,
      maxPayout,
      countedWork: Number(countedWork.toFixed(2)),
      incomeEval: Number(incomeEval.toFixed(2)),
      netAssetAfterDebt: Math.round(netAssetAfterDebt),
      assetMonthlyEval: Number(assetMonthlyEval.toFixed(2)),
      carMonthlyEval,
      totalRecognized: Number(totalRecognized.toFixed(2)),
      eligible,
      gap: Number(gap.toFixed(2)),
      ratioPct: Math.min(150, Math.round((totalRecognized / cutoff) * 100)),
      estMonthlyPayout: Number(estMonthlyPayout.toFixed(2)),
      value25YrMan: Math.round(maxPayout * 12 * 25),
      npsLinkageRisk,
      privatePensionNote: privatePensionMonthly > 0
        ? `주의: 사적연금(연금저축·IRP) 월 ${privatePensionMonthly}만 원은 건보료에는 0원이지만, 기초연금법 시행령 제2조상 기초연금 소득평가액에는 100% 합산됩니다.`
        : ""
    };
  }

  /**
   * 3. 미국주식 양도소득세 22% & 12월 손익통산·배우자 증여 시뮬레이터
   * 금액 단위: 만 원
   */
  function calcUsStockTax(input) {
    const gain = Math.max(0, Number(input.realizedGain) || 0);           // 올해 실현 수익(만 원)
    const lossOffset = Math.max(0, Number(input.lossOffset) || 0);       // 12월 손익통산 매도 손실액(만 원)
    const giftCost = Math.max(0, Number(input.giftCost) || 0);           // 배우자 증여 종목 취득원가(만 원)
    const giftNow = Math.max(0, Number(input.giftNow) || 0);             // 배우자 증여 종목 현재 평가액(만 원)

    // 기본 세액 (손익통산 전)
    const taxableBefore = Math.max(0, gain - CONST_2026.US_TAX_DEDUCT);
    const taxBefore = Math.round(taxableBefore * CONST_2026.US_TAX_RATE * 10) / 10;

    // 12월 손익통산 후
    const netGain = Math.max(0, gain - lossOffset);
    const taxableAfter = Math.max(0, netGain - CONST_2026.US_TAX_DEDUCT);
    const taxAfter = Math.round(taxableAfter * CONST_2026.US_TAX_RATE * 10) / 10;
    const harvestSaving = Math.round((taxBefore - taxAfter) * 10) / 10;

    // 국세 1,000만 원 초과 시 무이자 2개월 분납 여부 (소득세법 제112조)
    const natTaxAfter = Math.round(taxableAfter * CONST_2026.US_TAX_NAT_RATE * 10) / 10;
    const installmentEligible = natTaxAfter > 1000;

    // 연말정산 부양가족 100만 원 함정 (250만 기본공제 차감 전 순차익 기준!)
    const dependentTrap = netGain > 100;

    // 배우자 증여 (6억 비과세 + 2025 신설 1년 보유 후 매도 시 절세액)
    const giftGain = Math.max(0, giftNow - giftCost);
    const giftDirectTax = Math.round(Math.max(0, giftGain - CONST_2026.US_TAX_DEDUCT) * CONST_2026.US_TAX_RATE * 10) / 10;
    const giftOver600m = giftNow > CONST_2026.SPOUSE_GIFT_EXEMPT;
    const spouseGiftSaving = giftOver600m ? 0 : giftDirectTax; // 6억 이내 증여세 0원, 만 1년 경과 후 매도 시 양도세 0원(시가=취득가)

    return {
      gain,
      lossOffset,
      netGain,
      taxableBefore,
      taxBefore,
      taxableAfter,
      taxAfter,
      harvestSaving,
      natTaxAfter,
      installmentEligible,
      dependentTrap,
      giftGain,
      giftDirectTax,
      giftOver600m,
      spouseGiftSaving
    };
  }

  /**
   * 4. 국민연금 조기수령 vs 연기수령 실질 손익분기점 시뮬레이터 (60~95세)
   * normalMonthlyMan: 정상 개시 시 월 수령액(만 원)
   * normalAge: 63, 64, 65
   * earlyYears: 1~5 (조기)
   * delayYears: 1~5 (연기)
   * includeNhisPenalty: 연 2,000만 원 초과 시 월 지역건보료 차감 여부
   * nhisPenaltyMonthlyMan: 피부양자 탈락 시 추가 부담 월 건보료(만 원, 기본 20만 원)
   */
  function calcNpsBreakeven(input) {
    const normalAge = Number(input.normalAge) || 65;
    const normalMonthly = Math.max(10, Number(input.normalMonthly) || 150);
    const earlyYears = Math.min(5, Math.max(1, Number(input.earlyYears) || 5));
    const delayYears = Math.min(5, Math.max(1, Number(input.delayYears) || 5));
    const includeNhis = Boolean(input.includeNhisPenalty);
    const nhisMonthly = Math.max(0, Number(input.nhisPenaltyMonthly) || 20);

    const earlyAge = normalAge - earlyYears;
    const delayAge = normalAge + delayYears;

    const earlyMonthly = Number((normalMonthly * (1 - earlyYears * CONST_2026.NPS_EARLY_RATE)).toFixed(2));
    const delayMonthly = Number((normalMonthly * (1 + delayYears * CONST_2026.NPS_DELAY_RATE)).toFixed(2));

    // 연 2,000만 원(월 166.67만 원) 초과 시 피부양자 탈락 건보료 차감
    const netEarlyMonthly = (includeNhis && earlyMonthly * 12 > 2000) ? Math.max(0, earlyMonthly - nhisMonthly) : earlyMonthly;
    const netNormalMonthly = (includeNhis && normalMonthly * 12 > 2000) ? Math.max(0, normalMonthly - nhisMonthly) : normalMonthly;
    const netDelayMonthly = (includeNhis && delayMonthly * 12 > 2000) ? Math.max(0, delayMonthly - nhisMonthly) : delayMonthly;

    const series = [];
    let cumEarly = 0, cumNormal = 0, cumDelay = 0;
    let cumEarlyNom = 0, cumNormalNom = 0, cumDelayNom = 0;
    let beNormalOverEarlyNom = null, beDelayOverNormalNom = null;
    let beNormalOverEarlyReal = null, beDelayOverNormalReal = null;

    for (let age = earlyAge; age <= 95; age++) {
      if (age >= earlyAge) {
        cumEarlyNom += earlyMonthly * 12;
        cumEarly += netEarlyMonthly * 12;
      }
      if (age >= normalAge) {
        cumNormalNom += normalMonthly * 12;
        cumNormal += netNormalMonthly * 12;
      }
      if (age >= delayAge) {
        cumDelayNom += delayMonthly * 12;
        cumDelay += netDelayMonthly * 12;
      }
      if (age > normalAge && beNormalOverEarlyNom === null && cumNormalNom >= cumEarlyNom) beNormalOverEarlyNom = age;
      if (age > delayAge && beDelayOverNormalNom === null && cumDelayNom >= cumNormalNom) beDelayOverNormalNom = age;
      if (age > normalAge && beNormalOverEarlyReal === null && cumNormal >= cumEarly) beNormalOverEarlyReal = age;
      if (age > delayAge && beDelayOverNormalReal === null && cumDelay >= cumNormal) beDelayOverNormalReal = age;

      series.push({
        age,
        early: Math.round(cumEarly),
        normal: Math.round(cumNormal),
        delay: Math.round(cumDelay)
      });
    }

    return {
      earlyAge,
      normalAge,
      delayAge,
      earlyMonthly,
      normalMonthly,
      delayMonthly,
      netEarlyMonthly: Number(netEarlyMonthly.toFixed(2)),
      netNormalMonthly: Number(netNormalMonthly.toFixed(2)),
      netDelayMonthly: Number(netDelayMonthly.toFixed(2)),
      earlyDropsNhis: earlyMonthly * 12 > 2000,
      normalDropsNhis: normalMonthly * 12 > 2000,
      delayDropsNhis: delayMonthly * 12 > 2000,
      beNormalOverEarlyNom,
      beDelayOverNormalNom,
      beNormalOverEarlyReal,
      beDelayOverNormalReal,
      series
    };
  }

  /**
   * 5. 2026년 귀속 연말정산 12/31 막차 환급 & 6대 개정 시뮬레이터
   * 금액 단위: 만 원 (지방소득세 10% 포함 실질 환급 기준)
   */
  function calcYearEndTax2026(input) {
    const bracket = input.salaryBracket || "under55"; // under55 | 55to70 | 70to80 | over80
    const pensionDeposit = Math.min(CONST_2026.YET_PENSION_MAX, Math.max(0, Number(input.pensionDeposit) || 0));
    const isaTransfer = Math.max(0, Number(input.isaTransfer) || 0);
    const hometown = Number(input.hometownDonation) || 0; // 0 | 10 | 20
    const children = Math.min(5, Math.max(0, Number(input.childrenCount) || 0));
    const elemArts = Math.min(CONST_2026.YET_ELEM_ARTS_MAX, Math.max(0, Number(input.elemArtsFee) || 0));
    const rentAnnual = Math.min(CONST_2026.YET_RENT_MAX, Math.max(0, Number(input.rentAnnual) || 0));
    const married2026 = Boolean(input.married2026);
    const estDeterminedTax = Math.max(0, Number(input.estDeterminedTax) || 0);

    const isUnder55 = bracket === "under55";
    const isUnder70 = bracket === "under55" || bracket === "55to70";
    const isUnder80 = isUnder70 || bracket === "70to80";

    // 1) 연금저축+IRP (지방소득세 포함 16.5% / 13.2%)
    const pensionRate = isUnder55 ? 0.165 : 0.132;
    const pensionRefund = Number((pensionDeposit * pensionRate).toFixed(1));

    // 2) ISA 3년 만기전환 (전환액 10%, 최대 300만 원 × 16.5%/13.2%)
    const isaEligible = Math.min(CONST_2026.YET_ISA_TRANSFER_MAX, isaTransfer * 0.1);
    const isaRefund = Number((isaEligible * pensionRate).toFixed(1));

    // 3) 고향사랑기부제 (2026 신설: 10만 이하 100%, 10~20만 구간 44% + 답례품 30%)
    let hometownRefund = 0;
    let hometownGift = 0;
    if (hometown === 10) {
      hometownRefund = 10.0;
      hometownGift = 3.0;
    } else if (hometown === 20) {
      hometownRefund = 14.4;
      hometownGift = 6.0;
    }

    // 4) 자녀 세액공제 (첫째 25만, 둘째 30만, 셋째↑ 40만 — 국세 기준, 지방세 포함 ×1.1)
    let childBase = 0;
    if (children === 1) childBase = 25;
    else if (children === 2) childBase = 55;
    else if (children >= 3) childBase = 55 + (children - 2) * 40;
    const childRefund = Number((childBase * 1.1).toFixed(1));

    // 5) 2026 신설 초등 저학년 예체능 학원비 (15% × 지방세 1.1 = 16.5%)
    const elemArtsRefund = Number((elemArts * 0.165).toFixed(1));

    // 6) 월세 세액공제 (총급여 8,000만 이하 무주택: 5,500만↓ 17% / 8,000만↓ 15%, 지방세 포함 ×1.1)
    const rentRate = isUnder55 ? 0.17 : (isUnder80 ? 0.15 : 0);
    const rentRefund = Number((rentAnnual * rentRate * 1.1).toFixed(1));

    // 7) 결혼 세액공제 (2026.12.31 현행 일몰 막차 — 1인 50만 × 지방세 1.1 = 55만)
    const marriageRefund = married2026 ? 55.0 : 0;

    // 2026 신규 자녀 수별 신용카드 기본한도
    let cardBasicLimit = isUnder70 ? 300 : 250;
    if (children === 1) cardBasicLimit = isUnder70 ? 350 : 275;
    else if (children >= 2) cardBasicLimit = isUnder70 ? 400 : 300;
    const cardLimitBonus = cardBasicLimit - (isUnder70 ? 300 : 250);

    // 12/31 막차 3종(연금+ISA+고향사랑) 소계 vs 전체 세액공제 합계
    const lastCall3Refund = Number((pensionRefund + isaRefund + hometownRefund).toFixed(1));
    const totalTaxCredit = Number((
      pensionRefund + isaRefund + hometownRefund + childRefund + elemArtsRefund + rentRefund + marriageRefund
    ).toFixed(1));
    const totalWithGift = Number((totalTaxCredit + hometownGift).toFixed(1));

    // 결정세액 한도 초과(결정세액 0원 함정) 판정
    const cappedByDetermined = estDeterminedTax > 0 && totalTaxCredit > estDeterminedTax;
    const effectiveCashRefund = estDeterminedTax > 0 ? Math.min(totalTaxCredit, estDeterminedTax) : totalTaxCredit;
    const unusedCredit = cappedByDetermined ? Number((totalTaxCredit - estDeterminedTax).toFixed(1)) : 0;

    return {
      bracket,
      pensionRatePct: isUnder55 ? 16.5 : 13.2,
      pensionRefund,
      isaEligible: Number(isaEligible.toFixed(1)),
      isaRefund,
      hometown,
      hometownRefund,
      hometownGift,
      childRefund,
      elemArtsRefund,
      rentRefund,
      rentEligible: isUnder80,
      marriageRefund,
      cardBasicLimit,
      cardLimitBonus,
      lastCall3Refund,
      totalTaxCredit,
      totalWithGift,
      estDeterminedTax,
      cappedByDetermined,
      effectiveCashRefund: Number(effectiveCashRefund.toFixed(1)),
      unusedCredit
    };
  }

  const api = {
    CONST_2026,
    calcNhis2026,
    calcBasicPension2026,
    calcUsStockTax,
    calcNpsBreakeven,
    calcYearEndTax2026
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    globalScope.FafaCalcEngine = api;
  }
})(typeof window !== "undefined" ? window : global);
