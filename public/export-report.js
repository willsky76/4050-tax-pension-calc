/* ==========================================================================
   Seoha's FaFa Lab — 고해상도 PNG 결과카드(카톡·텔레그램 공유용) & A4 PDF 리포트 생성기
   Zero external dependencies · 100% client-side · Works offline on Mobile & Desktop
   ========================================================================== */
(function (globalScope) {
  "use strict";

  const FONT_FAMILY = "'Pretendard', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif";

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function fillRoundRect(ctx, x, y, w, h, r, fill, stroke, lineWidth) {
    roundRectPath(ctx, x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth || 2;
      ctx.stroke();
    }
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    const words = String(text || "").split(/\s+/);
    const lines = [];
    let current = "";
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const test = current ? current + " " + word : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        // Handle very long single Korean token without spaces
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = "";
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxWidth) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
      if (maxLines && lines.length >= maxLines) break;
    }
    if (current && (!maxLines || lines.length < maxLines)) {
      lines.push(current);
    }
    return maxLines ? lines.slice(0, maxLines) : lines;
  }

  function drawWrapped(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const lines = wrapLines(ctx, text, maxWidth, maxLines);
    lines.forEach((line, idx) => {
      ctx.fillText(line, x, y + idx * lineHeight);
    });
    return y + lines.length * lineHeight;
  }

  function getTodayLabel() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}.${m}.${day}`;
  }

  /**
   * Draw 1080x1350 (4:5 mobile/KakaoTalk/Telegram golden ratio) crisp PNG report card
   */
  function renderReportCanvas(report) {
    const W = 1080;
    const H = 1350;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // 1. Background
    ctx.fillStyle = "#F1F5F9";
    ctx.fillRect(0, 0, W, H);

    // 2. Top Navy Header Band
    const grad = ctx.createLinearGradient(0, 0, W, 200);
    grad.addColorStop(0, "#0B132B");
    grad.addColorStop(1, "#1C2541");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 205);
    ctx.fillStyle = "#10B981";
    ctx.fillRect(0, 199, W, 6);

    // Badge pill
    fillRoundRect(ctx, 56, 36, 460, 40, 20, "rgba(16,185,129,0.2)", "rgba(110,231,183,0.45)", 1.5);
    ctx.font = `700 20px ${FONT_FAMILY}`;
    ctx.fillStyle = "#A7F3D0";
    ctx.textBaseline = "middle";
    ctx.fillText("Seoha's FaFa Lab · 2026년 확정 법령 리포트", 78, 56);

    // Date on right
    ctx.textAlign = "right";
    ctx.font = `600 20px ${FONT_FAMILY}`;
    ctx.fillStyle = "#94A3B8";
    ctx.fillText(`산출일 ${getTodayLabel()}`, W - 56, 56);
    ctx.textAlign = "left";

    // Header Title & Subtitle
    ctx.font = `800 38px ${FONT_FAMILY}`;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(report.title, 56, 118);

    ctx.font = `500 22px ${FONT_FAMILY}`;
    ctx.fillStyle = "#CBD5E1";
    ctx.fillText(report.subtitle, 56, 164);

    let y = 236;

    // 3. Status Verdict Banner
    const toneMap = {
      pass: { bg: "#ECFDF5", bd: "#34D399", lbl: "#047857", txt: "#065F46" },
      warn: { bg: "#FFFBEB", bd: "#FBBF24", lbl: "#B45309", txt: "#92400E" },
      danger: { bg: "#FEF2F2", bd: "#F87171", lbl: "#B91C1C", txt: "#991B1B" }
    };
    const tone = toneMap[report.tone] || toneMap.pass;
    fillRoundRect(ctx, 56, y, W - 112, 168, 22, tone.bg, tone.bd, 2.5);

    ctx.font = `800 20px ${FONT_FAMILY}`;
    ctx.fillStyle = tone.lbl;
    ctx.fillText(report.statusLabel, 86, y + 36);

    ctx.font = `800 34px ${FONT_FAMILY}`;
    ctx.fillStyle = tone.txt;
    ctx.fillText(report.headline, 86, y + 84);

    ctx.font = `500 21px ${FONT_FAMILY}`;
    ctx.fillStyle = tone.txt;
    drawWrapped(ctx, report.statusSub, 86, y + 124, W - 172, 28, 2);

    y += 192;

    // 4. Two KPI Boxes
    const boxW = (W - 112 - 24) / 2;
    const boxH = 148;

    // Left KPI (Dark Navy Highlight)
    fillRoundRect(ctx, 56, y, boxW, boxH, 20, "#0B132B");
    ctx.font = `700 20px ${FONT_FAMILY}`;
    ctx.fillStyle = "#6EE7B7";
    ctx.fillText(report.kpi1.name, 82, y + 36);
    ctx.font = `800 40px ${FONT_FAMILY}`;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(report.kpi1.val, 82, y + 86);
    ctx.font = `500 18px ${FONT_FAMILY}`;
    ctx.fillStyle = "#CBD5E1";
    ctx.fillText(report.kpi1.note, 82, y + 124);

    // Right KPI (Crisp White)
    const rx = 56 + boxW + 24;
    fillRoundRect(ctx, rx, y, boxW, boxH, 20, "#FFFFFF", "#CBD5E1", 2);
    ctx.font = `700 20px ${FONT_FAMILY}`;
    ctx.fillStyle = "#475569";
    ctx.fillText(report.kpi2.name, rx + 26, y + 36);
    ctx.font = `800 40px ${FONT_FAMILY}`;
    ctx.fillStyle = report.kpi2.color || "#0B132B";
    ctx.fillText(report.kpi2.val, rx + 26, y + 86);
    ctx.font = `500 18px ${FONT_FAMILY}`;
    ctx.fillStyle = "#64748B";
    ctx.fillText(report.kpi2.note, rx + 26, y + 124);

    y += boxH + 24;

    // 5. Middle Visual Card: NPS Breakeven Chart OR Input Summary Chips
    if (report.npsSeries && report.npsSeries.length > 0) {
      const chH = 276;
      fillRoundRect(ctx, 56, y, W - 112, chH, 20, "#FFFFFF", "#CBD5E1", 2);

      // Legend
      ctx.font = `700 19px ${FONT_FAMILY}`;
      const legItems = [
        { c: "#D97706", t: "조기수령" },
        { c: "#1D4ED8", t: "정상수령" },
        { c: "#047857", t: "연기수령" }
      ];
      let lx = 84;
      legItems.forEach((it) => {
        ctx.fillStyle = it.c;
        ctx.beginPath();
        ctx.arc(lx + 7, y + 32, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#0F172A";
        ctx.fillText(it.t, lx + 20, y + 32);
        lx += 130;
      });
      ctx.textAlign = "right";
      ctx.fillStyle = "#64748B";
      ctx.font = `600 18px ${FONT_FAMILY}`;
      ctx.fillText("누적 실수령액 비교 (60~95세 · 억 원)", W - 84, y + 32);
      ctx.textAlign = "left";

      // Plot area
      const pL = 138, pR = W - 88, pT = y + 60, pB = y + chH - 42;
      const pW = pR - pL, pH = pB - pT;
      const series = report.npsSeries;
      const minAge = series[0].age;
      const maxAge = series[series.length - 1].age;
      const maxVal = Math.max(10000, ...series.map((d) => Math.max(d.early, d.normal, d.delay)));
      const niceMax = Math.ceil(maxVal / 10000) * 10000;

      const xOf = (age) => pL + ((age - minAge) / (maxAge - minAge)) * pW;
      const yOf = (val) => pB - (val / niceMax) * pH;

      // Grid lines
      ctx.font = `600 16px ${FONT_FAMILY}`;
      for (let i = 0; i <= 4; i++) {
        const v = (niceMax / 4) * i;
        const gy = yOf(v);
        ctx.strokeStyle = "#E2E8F0";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(pL, gy);
        ctx.lineTo(pR, gy);
        ctx.stroke();
        ctx.fillStyle = "#64748B";
        ctx.textAlign = "right";
        ctx.fillText(`${(v / 10000).toFixed(1)}억`, pL - 12, gy);
      }
      ctx.textAlign = "center";
      for (let a = Math.ceil(minAge / 5) * 5; a <= maxAge; a += 5) {
        const gx = xOf(a);
        ctx.fillStyle = "#64748B";
        ctx.fillText(`${a}세`, gx, pB + 22);
      }
      ctx.textAlign = "left";

      // Curves
      const drawLine = (key, color) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 4.5;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        series.forEach((d, idx) => {
          const px = xOf(d.age), py = yOf(d[key]);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      };
      drawLine("early", "#D97706");
      drawLine("normal", "#1D4ED8");
      drawLine("delay", "#047857");

      // Breakeven markers
      if (report.npsMarkers) {
        report.npsMarkers.forEach((m) => {
          if (!m.age) return;
          const pt = series.find((d) => d.age === m.age);
          if (!pt) return;
          const mx = xOf(m.age), my = yOf(pt[m.key]);
          ctx.fillStyle = m.color;
          ctx.beginPath();
          ctx.arc(mx, my, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#FFFFFF";
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.font = `800 18px ${FONT_FAMILY}`;
          ctx.fillStyle = m.color;
          ctx.textAlign = "center";
          ctx.fillText(`${m.label} ${m.age}세`, mx, m.above ? Math.max(pT + 14, my - 18) : Math.min(pB - 12, my + 24));
          ctx.textAlign = "left";
        });
      }

      y += chH + 22;
    } else {
      // Input Summary Grid Card
      const rows = report.inputs || [];
      const inH = 162;
      fillRoundRect(ctx, 56, y, W - 112, inH, 20, "#FFFFFF", "#CBD5E1", 2);
      ctx.font = `800 20px ${FONT_FAMILY}`;
      ctx.fillStyle = "#0B132B";
      ctx.fillText("입력 조건 요약", 84, y + 34);

      const cols = 3;
      const cellW = (W - 112 - 56) / cols;
      rows.slice(0, 6).forEach((item, idx) => {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        const cx = 84 + c * cellW;
        const cy = y + 64 + r * 44;
        ctx.font = `600 17px ${FONT_FAMILY}`;
        ctx.fillStyle = "#64748B";
        ctx.fillText(item.k, cx, cy);
        ctx.font = `800 20px ${FONT_FAMILY}`;
        ctx.fillStyle = "#0F172A";
        ctx.fillText(item.v, cx, cy + 22);
      });

      y += inH + 22;
    }

    // 6. Detailed Breakdown Table Card
    const bRows = report.breakdown || [];
    const rowH = 48;
    const bH = 54 + bRows.length * rowH + 14;
    fillRoundRect(ctx, 56, y, W - 112, bH, 20, "#FFFFFF", "#CBD5E1", 2);

    ctx.font = `800 20px ${FONT_FAMILY}`;
    ctx.fillStyle = "#0B132B";
    ctx.fillText("세부 산출 내역", 84, y + 34);

    bRows.forEach((row, idx) => {
      const ry = y + 66 + idx * rowH;
      if (idx > 0) {
        ctx.strokeStyle = "#E2E8F0";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(84, ry - 18);
        ctx.lineTo(W - 84, ry - 18);
        ctx.stroke();
      }
      ctx.font = `600 20px ${FONT_FAMILY}`;
      ctx.fillStyle = "#334155";
      ctx.fillText(row.k, 84, ry + 6);

      ctx.textAlign = "right";
      ctx.font = `800 21px ${FONT_FAMILY}`;
      ctx.fillStyle = row.color || "#0B132B";
      ctx.fillText(row.v, W - 84, ry + 6);
      ctx.textAlign = "left";
    });

    y += bH + 20;

    // 7. Key Action Tip Box (fills neatly above footer)
    const footerTop = H - 122;
    const tipH = Math.max(94, footerTop - y - 18);
    fillRoundRect(ctx, 56, y, W - 112, tipH, 16, "#EFF6FF", "#93C5FD", 2);
    fillRoundRect(ctx, 56, y, 10, tipH, 5, "#1D4ED8");

    ctx.font = `800 19px ${FONT_FAMILY}`;
    ctx.fillStyle = "#1E3A8A";
    ctx.fillText("실전 핵심 체크포인트", 86, y + 30);

    ctx.font = `600 19px ${FONT_FAMILY}`;
    ctx.fillStyle = "#1E40AF";
    drawWrapped(ctx, report.tip, 86, y + 62, W - 172, 27, 3);

    // 8. Branded Viral Footer
    ctx.fillStyle = "#0B132B";
    ctx.fillRect(0, footerTop, W, H - footerTop);
    ctx.fillStyle = "#10B981";
    ctx.fillRect(0, footerTop, W, 4);

    ctx.font = `800 24px ${FONT_FAMILY}`;
    ctx.fillStyle = "#6EE7B7";
    ctx.fillText("무료 10초 계산기: https://calc.1ha2parks.co.kr", 56, footerTop + 42);

    ctx.textAlign = "right";
    ctx.font = `700 20px ${FONT_FAMILY}`;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText("심층 가이드: blog.1ha2parks.co.kr", W - 56, footerTop + 42);
    ctx.textAlign = "left";

    ctx.font = `500 16px ${FONT_FAMILY}`;
    ctx.fillStyle = "#94A3B8";
    ctx.fillText("※ 2026년 확정 법령 기반 시뮬레이션 참고용이며, 최종 세액·급여는 국세청·공단 공식 산정 결과를 확인하시기 바랍니다.", 56, footerTop + 84);

    return canvas;
  }

  /**
   * Download PNG Image directly
   */
  function downloadPng(report, onDone) {
    const canvas = renderReportCanvas(report);
    const fname = `${report.fileSlug || "fafa_calc"}_${getTodayLabel().replace(/\./g, "")}.png`;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      if (onDone) onDone(`이미지(${fname})가 저장되었습니다! 카톡·텔레그램에 바로 전송하세요.`);
    }, "image/png");
  }

  /**
   * Share PNG Card directly via Mobile Native Share Sheet (KakaoTalk / Telegram / SMS)
   * Falls back to PNG download + text copy on Desktop browsers without File Web Share
   */
  function sharePngCard(report, textSummary, onDone) {
    const canvas = renderReportCanvas(report);
    const fname = `${report.fileSlug || "fafa_calc"}_${getTodayLabel().replace(/\./g, "")}.png`;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], fname, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            title: report.title,
            text: textSummary || `${report.title} — https://calc.1ha2parks.co.kr/`,
            files: [file]
          });
          if (onDone) onDone("공유 시트를 열었습니다!");
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
      }
      // Desktop fallback: download PNG AND copy text summary
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      if (navigator.clipboard && textSummary) {
        try { await navigator.clipboard.writeText(textSummary); } catch (_) {}
      }
      if (onDone) onDone("PC 브라우저: PNG 이미지 저장 + 요약 텍스트 복사 완료! 카톡·텔레그램에 바로 붙여넣으세요.");
    }, "image/png");
  }

  /**
   * Export Clean 1-Page A4 PDF Report (Dedicated Print Window / @media print)
   */
  function exportPdfReport(report, onDone) {
    const canvas = renderReportCanvas(report);
    const imgDataUrl = canvas.toDataURL("image/png");

    // Create dedicated hidden print container inside current document (zero popup blocker risk!)
    let printRoot = document.getElementById("fafa-print-root");
    if (!printRoot) {
      printRoot = document.createElement("div");
      printRoot.id = "fafa-print-root";
      document.body.appendChild(printRoot);
    }

    const inputItemsHtml = (report.inputs || [])
      .map((it) => `<tr><td>${it.k}</td><td style="text-align:right;font-weight:700;">${it.v}</td></tr>`)
      .join("");
    const breakdownHtml = (report.breakdown || [])
      .map((it) => `<tr><td>${it.k}</td><td style="text-align:right;font-weight:800;color:${it.color || "#0B132B"};">${it.v}</td></tr>`)
      .join("");

    printRoot.innerHTML = `
      <div class="pdf-sheet">
        <div class="pdf-head">
          <div>
            <div class="pdf-brand">Seoha's FaFa Lab · 2026년 확정 법령 시뮬레이션 리포트</div>
            <h1>${report.title}</h1>
            <p>${report.subtitle}</p>
          </div>
          <div class="pdf-meta">
            <div><strong>산출일:</strong> ${getTodayLabel()}</div>
            <div><strong>웹 계산기:</strong> calc.1ha2parks.co.kr</div>
          </div>
        </div>
        <div class="pdf-visual">
          <img src="${imgDataUrl}" alt="${report.title}" />
        </div>
        <div class="pdf-tables">
          <div class="pdf-box">
            <h3>입력 조건</h3>
            <table>${inputItemsHtml}</table>
          </div>
          <div class="pdf-box">
            <h3>세부 산출 내역</h3>
            <table>${breakdownHtml}</table>
          </div>
        </div>
        <div class="pdf-foot">
          <strong>면책 고지:</strong> 본 PDF 리포트는 2026년 12월 기준 시행 법령에 따른 시뮬레이션 참고 자료입니다. 실제 세액·보험료·연금액은 국세청 홈택스·국민건강보험공단·국민연금공단·복지로 공식 산정 결과를 반드시 확인하시기 바랍니다. | 무료 계산기: https://calc.1ha2parks.co.kr · 심층 가이드: https://blog.1ha2parks.co.kr
        </div>
      </div>
    `;

    const imgEl = printRoot.querySelector("img");
    const triggerPrint = () => {
      document.body.classList.add("printing-report");
      if (onDone) onDone("PDF 저장/인쇄 창을 엽니다. 대상에서 ‘PDF로 저장’을 선택하세요!");
      setTimeout(() => {
        window.print();
        document.body.classList.remove("printing-report");
      }, 120);
    };

    if (imgEl.complete) triggerPrint();
    else imgEl.onload = triggerPrint;
  }

  globalScope.FafaReportExporter = {
    renderReportCanvas,
    downloadPng,
    sharePngCard,
    exportPdfReport
  };
})(window);
