(function () {
  "use strict";

  const DATA = window.DASHBOARD_DATA;
  if (!DATA) {
    console.error("DASHBOARD_DATA not found. Run python/clean_and_merge.py first.");
    return;
  }

  // Index marks by student_id and subject_code for O(1) lookup
  const marksByStudent = new Map();
  const marksBySubject = new Map();
  DATA.marks.forEach((m) => {
    if (!marksByStudent.has(m.student_id)) marksByStudent.set(m.student_id, []);
    marksByStudent.get(m.student_id).push(m);

    if (!marksBySubject.has(m.subject_code)) marksBySubject.set(m.subject_code, []);
    marksBySubject.get(m.subject_code).push(m);
  });

  const subjectNameByCode = new Map(DATA.subjects.map((s) => [s.subject_code, s.subject_name]));

  const state = {
    search: "",
    studentId: "ALL",
    subjectCode: "ALL",
    section: "ALL",
    attendance: "ALL",
    result: "ALL",
    sortCol: "dense_class_rank",
    sortDir: "asc",
    activeTab: "overview",
  };

  // DOM Elements
  const el = {
    filterSearch: document.getElementById("filterSearch"),
    filterStudent: document.getElementById("filterStudent"),
    filterSubject: document.getElementById("filterSubject"),
    filterSection: document.getElementById("filterSection"),
    filterAttendance: document.getElementById("filterAttendance"),
    filterResult: document.getElementById("filterResult"),
    btnResetFilters: document.getElementById("btnResetFilters"),
    btnExportCsv: document.getElementById("btnExportCsv"),
    activeFilterChips: document.getElementById("activeFilterChips"),
    filteredCountLabel: document.getElementById("filteredCountLabel"),
    datasetMetaText: document.getElementById("datasetMetaText"),

    kpiTotalStudents: document.getElementById("kpiTotalStudents"),
    kpiTotalBadge: document.getElementById("kpiTotalBadge"),
    kpiTotalSub: document.getElementById("kpiTotalSub"),
    kpiAvgMarksLabel: document.getElementById("kpiAvgMarksLabel"),
    kpiMarksBadge: document.getElementById("kpiMarksBadge"),
    kpiAvgMarks: document.getElementById("kpiAvgMarks"),
    kpiAvgMarksSub: document.getElementById("kpiAvgMarksSub"),
    kpiPassRate: document.getElementById("kpiPassRate"),
    kpiPassBadge: document.getElementById("kpiPassBadge"),
    kpiPassSub: document.getElementById("kpiPassSub"),
    kpiAvgAttendance: document.getElementById("kpiAvgAttendance"),
    kpiAttBadge: document.getElementById("kpiAttBadge"),
    kpiAvgAttSub: document.getElementById("kpiAvgAttSub"),

    subjectChartWrap: document.getElementById("subjectChartWrap"),
    subjectChartTag: document.getElementById("subjectChartTag"),
    scatterChartWrap: document.getElementById("scatterChartWrap"),
    scatterHint: document.getElementById("scatterHint"),
    gradeChartWrap: document.getElementById("gradeChartWrap"),
    gradeChartTag: document.getElementById("gradeChartTag"),

    topperHint: document.getElementById("topperHint"),
    topperTableBody: document.getElementById("topperTableBody"),
    lowAttTag: document.getElementById("lowAttTag"),
    lowAttTableBody: document.getElementById("lowAttTableBody"),

    matrixCountTag: document.getElementById("matrixCountTag"),
    matrixTableBody: document.getElementById("matrixTableBody"),
    qualityIssueTag: document.getElementById("qualityIssueTag"),
    qualityTableBody: document.getElementById("qualityTableBody"),

    studentModal: document.getElementById("studentModal"),
    modalStudentName: document.getElementById("modalStudentName"),
    modalStudentMeta: document.getElementById("modalStudentMeta"),
    modalStats: document.getElementById("modalStats"),
    modalMarksBody: document.getElementById("modalMarksBody"),
    btnCloseModal: document.getElementById("btnCloseModal"),

    tooltip: document.getElementById("pbiTooltip"),
  };

  function initDropdowns() {
    const sortedStudents = [...DATA.students].sort((a, b) => a.student_id.localeCompare(b.student_id));
    sortedStudents.forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s.student_id;
      opt.textContent = `${s.student_id} — ${s.full_name} (${s.section})`;
      el.filterStudent.appendChild(opt);
    });

    DATA.subjects.forEach((sub) => {
      const opt = document.createElement("option");
      opt.value = sub.subject_code;
      opt.textContent = `${sub.subject_name} (${sub.subject_code})`;
      el.filterSubject.appendChild(opt);
    });

    el.datasetMetaText.textContent = `${DATA.metadata.total_students} Students \u2022 ${DATA.metadata.total_subjects} Subjects \u2022 ${DATA.metadata.anomalies_cleaned} Anomalies Cleaned`;
  }

  function getStudentSubjectRecord(studentId, subjectCode) {
    const list = marksByStudent.get(studentId) || [];
    return list.find((m) => m.subject_code === subjectCode) || null;
  }

  function getActiveMetricForStudent(student) {
    if (state.subjectCode === "ALL") {
      return {
        marks: student.average_marks,
        grade: student.overall_grade,
        status: student.result_status,
        isAbsent: student.absent_subjects > 0,
        scoreLabel: `${student.total_marks}/${student.max_total_marks} (${student.average_marks.toFixed(1)}%)`,
      };
    }
    const subRec = getStudentSubjectRecord(student.student_id, state.subjectCode);
    if (!subRec) {
      return { marks: 0, grade: "N/A", status: "FAIL", isAbsent: true, scoreLabel: "N/A" };
    }
    return {
      marks: subRec.effective_marks,
      grade: subRec.subject_grade,
      status: subRec.subject_status === "PASS" ? "PASS" : "FAIL",
      isAbsent: subRec.is_absent,
      scoreLabel: subRec.is_absent ? "AB (0/100)" : `${subRec.effective_marks}/100`,
    };
  }

  function getFilteredStudents() {
    const q = state.search.trim().toLowerCase();
    return DATA.students.filter((s) => {
      if (q && !s.full_name.toLowerCase().includes(q) && !s.student_id.toLowerCase().includes(q)) {
        return false;
      }
      if (state.studentId !== "ALL" && s.student_id !== state.studentId) return false;
      if (state.section !== "ALL" && s.section !== state.section) return false;
      if (state.attendance !== "ALL" && s.attendance_status !== state.attendance) return false;

      const metric = getActiveMetricForStudent(s);
      if (state.result === "PASS" && metric.status !== "PASS") return false;
      if (state.result === "FAIL" && metric.status !== "FAIL") return false;
      if (state.result.startsWith("GRADE:")) {
        const g = state.result.split(":")[1];
        if (metric.grade !== g) return false;
      }
      return true;
    });
  }

  function pearsonCorrelation(xs, ys) {
    const n = xs.length;
    if (n < 2) return null;
    const meanX = xs.reduce((a, b) => a + b, 0) / n;
    const meanY = ys.reduce((a, b) => a + b, 0) / n;
    let num = 0;
    let denX = 0;
    let denY = 0;
    for (let i = 0; i < n; i++) {
      const dx = xs[i] - meanX;
      const dy = ys[i] - meanY;
      num += dx * dy;
      denX += dx * dx;
      denY += dy * dy;
    }
    const den = Math.sqrt(denX * denY);
    return den === 0 ? 0 : num / den;
  }

  function renderFilterChips(filteredCount) {
    el.filteredCountLabel.textContent = `Showing ${filteredCount} of ${DATA.metadata.total_students} students`;
    const chips = [];

    if (state.search.trim()) chips.push({ key: "search", label: `Search: "${state.search.trim()}"` });
    if (state.studentId !== "ALL") chips.push({ key: "studentId", label: `Student: ${state.studentId}` });
    if (state.subjectCode !== "ALL") {
      chips.push({ key: "subjectCode", label: `Subject: ${subjectNameByCode.get(state.subjectCode)}` });
    }
    if (state.section !== "ALL") chips.push({ key: "section", label: `Section: ${state.section}` });
    if (state.attendance !== "ALL") {
      chips.push({ key: "attendance", label: state.attendance === "LOW_ATTENDANCE" ? "Attendance < 75%" : "Attendance >= 75%" });
    }
    if (state.result !== "ALL") chips.push({ key: "result", label: `Filter: ${state.result.replace("GRADE:", "Grade ")}` });

    if (chips.length === 0) {
      el.activeFilterChips.innerHTML = "<span>Active Slicers: None (Showing full cohort)</span>";
      return;
    }

    el.activeFilterChips.innerHTML = "";
    chips.forEach((c) => {
      const span = document.createElement("span");
      span.className = "chip";
      span.innerHTML = `${escapeHtml(c.label)} <button type="button" aria-label="Remove filter">&times;</button>`;
      span.querySelector("button").addEventListener("click", () => {
        if (c.key === "search") { state.search = ""; el.filterSearch.value = ""; }
        if (c.key === "studentId") { state.studentId = "ALL"; el.filterStudent.value = "ALL"; }
        if (c.key === "subjectCode") { state.subjectCode = "ALL"; el.filterSubject.value = "ALL"; }
        if (c.key === "section") { state.section = "ALL"; el.filterSection.value = "ALL"; }
        if (c.key === "attendance") { state.attendance = "ALL"; el.filterAttendance.value = "ALL"; }
        if (c.key === "result") { state.result = "ALL"; el.filterResult.value = "ALL"; }
        renderAll();
      });
      el.activeFilterChips.appendChild(span);
    });
  }

  function renderKPIs(students) {
    const n = students.length;
    el.kpiTotalStudents.textContent = String(n);
    el.kpiTotalBadge.textContent = n === DATA.metadata.total_students ? "Full Cohort" : "Filtered";

    if (n === 0) {
      el.kpiTotalSub.textContent = "No matching students";
      el.kpiAvgMarks.textContent = "0.00%";
      el.kpiAvgMarksSub.textContent = "Adjust filters";
      el.kpiPassRate.textContent = "0.0%";
      el.kpiPassSub.textContent = "0 Passed";
      el.kpiAvgAttendance.textContent = "0.00%";
      el.kpiAttBadge.className = "kpi-badge";
      el.kpiAttBadge.textContent = "0 Below 75%";
      el.kpiAvgAttSub.textContent = "Adjust filters";
      return;
    }

    const metrics = students.map((s) => ({ s, m: getActiveMetricForStudent(s) }));
    const passCount = metrics.filter((x) => x.m.status === "PASS").length;
    const failCount = n - passCount;
    const absCount = metrics.filter((x) => x.m.isAbsent).length;

    const avgMarks = metrics.reduce((acc, x) => acc + x.m.marks, 0) / n;
    const minM = Math.min(...metrics.map((x) => x.m.marks));
    const maxM = Math.max(...metrics.map((x) => x.m.marks));

    const passRate = (passCount / n) * 100;
    const avgAtt = students.reduce((acc, s) => acc + s.attendance_pct, 0) / n;
    const lowAttCount = students.filter((s) => s.attendance_pct < 75).length;

    el.kpiTotalSub.textContent = `${passCount} Passed \u2022 ${failCount} Failed${absCount > 0 ? ` (${absCount} w/ Absent)` : ""}`;
    el.kpiAvgMarksLabel.textContent = state.subjectCode === "ALL" ? "Average Marks" : `${subjectNameByCode.get(state.subjectCode)} Avg`;
    el.kpiMarksBadge.textContent = state.subjectCode === "ALL" ? "5 Subjects" : state.subjectCode;
    el.kpiAvgMarks.textContent = `${avgMarks.toFixed(2)}%`;
    el.kpiAvgMarksSub.textContent = `Range: ${minM.toFixed(1)}% \u2013 ${maxM.toFixed(1)}%`;

    el.kpiPassRate.textContent = `${passRate.toFixed(1)}%`;
    el.kpiPassBadge.className = `kpi-badge ${passRate >= 80 ? "good" : passRate >= 60 ? "warn" : "bad"}`;
    el.kpiPassSub.textContent = `${passCount} of ${n} met \u2265 40% in all subjects`;

    el.kpiAvgAttendance.textContent = `${avgAtt.toFixed(2)}%`;
    el.kpiAttBadge.className = `kpi-badge ${lowAttCount === 0 ? "good" : "warn"}`;
    el.kpiAttBadge.textContent = `${lowAttCount} Below 75%`;
    el.kpiAvgAttSub.textContent = lowAttCount > 0 ? `${((lowAttCount / n) * 100).toFixed(0)}% cohort requires attendance action` : "All filtered students \u2265 75%";
  }

  function showTooltip(evt, title, rows) {
    let html = `<div class="tt-title">${escapeHtml(title)}</div>`;
    rows.forEach(([k, v]) => {
      html += `<div class="tt-row"><span>${escapeHtml(k)}</span><strong>${escapeHtml(String(v))}</strong></div>`;
    });
    el.tooltip.innerHTML = html;
    el.tooltip.classList.add("visible");
    positionTooltip(evt);
  }

  function positionTooltip(evt) {
    const pad = 14;
    const rect = el.tooltip.getBoundingClientRect();
    let left = evt.clientX + pad;
    let top = evt.clientY + pad;
    if (left + rect.width > window.innerWidth - 10) left = evt.clientX - rect.width - pad;
    if (top + rect.height > window.innerHeight - 10) top = evt.clientY - rect.height - pad;
    el.tooltip.style.left = `${Math.max(8, left)}px`;
    el.tooltip.style.top = `${Math.max(8, top)}px`;
  }

  function hideTooltip() {
    el.tooltip.classList.remove("visible");
  }

  function renderSubjectChart(students) {
    // Recompute subject stats across the non-subject filters (students filtered by search/section/attendance/etc.)
    const studentSet = new Set(
      DATA.students
        .filter((s) => {
          const q = state.search.trim().toLowerCase();
          if (q && !s.full_name.toLowerCase().includes(q) && !s.student_id.toLowerCase().includes(q)) return false;
          if (state.studentId !== "ALL" && s.student_id !== state.studentId) return false;
          if (state.section !== "ALL" && s.section !== state.section) return false;
          if (state.attendance !== "ALL" && s.attendance_status !== state.attendance) return false;
          return true;
        })
        .map((s) => s.student_id)
    );

    const stats = DATA.subjects.map((sub) => {
      const rows = (marksBySubject.get(sub.subject_code) || []).filter((m) => studentSet.has(m.student_id));
      const presentRows = rows.filter((r) => !r.is_absent && r.marks_obtained !== null);
      const avgPresent = presentRows.length
        ? presentRows.reduce((a, b) => a + b.marks_obtained, 0) / presentRows.length
        : 0;
      const passCnt = rows.filter((r) => r.subject_status === "PASS").length;
      const passPct = rows.length ? (passCnt / rows.length) * 100 : 0;
      const absCnt = rows.filter((r) => r.is_absent).length;
      return {
        code: sub.subject_code,
        name: sub.subject_name,
        shortName: sub.subject_name === "Computer Science" ? "Comp. Sci" : sub.subject_name,
        avgPresent,
        passPct,
        absCnt,
        count: rows.length,
      };
    });

    el.subjectChartTag.textContent = state.subjectCode === "ALL" ? "All 5 Subjects" : subjectNameByCode.get(state.subjectCode);

    const W = 480;
    const H = 250;
    const margin = { top: 20, right: 16, bottom: 42, left: 36 };
    const iw = W - margin.left - margin.right;
    const ih = H - margin.top - margin.bottom;

    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Subject-wise Performance Chart">`;
    // Gridlines
    [0, 25, 50, 75, 100].forEach((val) => {
      const y = margin.top + ih - (val / 100) * ih;
      svg += `<line x1="${margin.left}" y1="${y}" x2="${W - margin.right}" y2="${y}" stroke="#edebe9" stroke-dasharray="${val === 40 ? "4,3" : "none"}" />`;
      svg += `<text x="${margin.left - 6}" y="${y + 3}" text-anchor="end" font-size="10" fill="#8a8886">${val}</text>`;
    });

    const slotW = iw / stats.length;
    const barW = Math.min(24, slotW * 0.3);

    stats.forEach((st, i) => {
      const cx = margin.left + i * slotW + slotW / 2;
      const isSelected = state.subjectCode === st.code;
      const dimmed = state.subjectCode !== "ALL" && !isSelected;
      const opacity = dimmed ? "0.35" : "1";

      const hAvg = (st.avgPresent / 100) * ih;
      const yAvg = margin.top + ih - hAvg;
      const hPass = (st.passPct / 100) * ih;
      const yPass = margin.top + ih - hPass;

      const avgColor = isSelected ? "#f2c811" : "#118dff";

      svg += `<g class="subj-group" data-code="${st.code}" style="cursor:pointer; opacity:${opacity};">`;
      svg += `<rect x="${cx - slotW * 0.44}" y="${margin.top}" width="${slotW * 0.88}" height="${ih + 36}" fill="transparent" />`;
      svg += `<rect x="${cx - barW - 2}" y="${yAvg}" width="${barW}" height="${hAvg}" rx="3" fill="${avgColor}" />`;
      svg += `<text x="${cx - barW / 2 - 2}" y="${yAvg - 4}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#252423">${st.avgPresent.toFixed(0)}</text>`;

      svg += `<rect x="${cx + 2}" y="${yPass}" width="${barW}" height="${hPass}" rx="3" fill="#00b294" />`;
      svg += `<text x="${cx + barW / 2 + 2}" y="${yPass - 4}" text-anchor="middle" font-size="9.5" font-weight="600" fill="#007a65">${st.passPct.toFixed(0)}%</text>`;

      svg += `<text x="${cx}" y="${H - 22}" text-anchor="middle" font-size="10.5" font-weight="${isSelected ? "700" : "600"}" fill="#252423">${escapeHtml(st.shortName)}</text>`;
      svg += `<text x="${cx}" y="${H - 9}" text-anchor="middle" font-size="9" fill="#8a8886">${st.code}</text>`;
      svg += `</g>`;
    });

    svg += `</svg>`;
    el.subjectChartWrap.innerHTML = svg;

    el.subjectChartWrap.querySelectorAll(".subj-group").forEach((g) => {
      const code = g.getAttribute("data-code");
      const st = stats.find((x) => x.code === code);
      g.addEventListener("mousemove", (evt) => {
        showTooltip(evt, st.name, [
          ["Present Avg Marks", `${st.avgPresent.toFixed(2)}%`],
          ["Pass Rate", `${st.passPct.toFixed(1)}%`],
          ["Absent Count", st.absCnt],
          ["Action", state.subjectCode === code ? "Click to clear filter" : "Click to filter by subject"],
        ]);
      });
      g.addEventListener("mouseleave", hideTooltip);
      g.addEventListener("click", () => {
        state.subjectCode = state.subjectCode === code ? "ALL" : code;
        el.filterSubject.value = state.subjectCode;
        renderAll();
      });
    });
  }

  function renderScatterChart(students) {
    const W = 480;
    const H = 250;
    const margin = { top: 18, right: 18, bottom: 38, left: 40 };
    const iw = W - margin.left - margin.right;
    const ih = H - margin.top - margin.bottom;

    const xMin = 50;
    const xMax = 100;
    const yMin = 0;
    const yMax = 100;
    const scaleX = (v) => margin.left + ((Math.max(xMin, Math.min(xMax, v)) - xMin) / (xMax - xMin)) * iw;
    const scaleY = (v) => margin.top + ih - ((Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin)) * ih;

    const xs = students.map((s) => s.attendance_pct);
    const ys = students.map((s) => getActiveMetricForStudent(s).marks);
    const r = pearsonCorrelation(xs, ys);
    el.scatterHint.textContent =
      r === null
        ? "Select 2+ students to compute correlation"
        : `Correlation r = ${r.toFixed(3)} \u2022 Click dot to inspect / filter`;

    const x75 = scaleX(75);
    const y40 = scaleY(40);

    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Attendance vs Marks Scatter Plot">`;
    // Shaded low-attendance risk zone (<75%)
    svg += `<rect x="${margin.left}" y="${margin.top}" width="${x75 - margin.left}" height="${ih}" fill="#fde7e9" opacity="0.28" />`;

    // Axes & Grid
    [0, 25, 40, 60, 80, 100].forEach((val) => {
      const y = scaleY(val);
      svg += `<line x1="${margin.left}" y1="${y}" x2="${W - margin.right}" y2="${y}" stroke="${val === 40 ? "#d13438" : "#edebe9"}" stroke-dasharray="${val === 40 ? "4,3" : "none"}" stroke-width="${val === 40 ? "1.3" : "1"}" />`;
      svg += `<text x="${margin.left - 6}" y="${y + 3}" text-anchor="end" font-size="9.5" fill="${val === 40 ? "#d13438" : "#8a8886"}">${val}%</text>`;
    });

    [50, 60, 70, 75, 80, 90, 100].forEach((val) => {
      const x = scaleX(val);
      svg += `<line x1="${x}" y1="${margin.top}" x2="${x}" y2="${margin.top + ih}" stroke="${val === 75 ? "#ca5010" : "#edebe9"}" stroke-dasharray="${val === 75 ? "4,3" : "none"}" stroke-width="${val === 75 ? "1.4" : "1"}" />`;
      svg += `<text x="${x}" y="${H - 18}" text-anchor="middle" font-size="9.5" fill="${val === 75 ? "#ca5010" : "#8a8886"}">${val}%</text>`;
    });

    svg += `<text x="${margin.left + 4}" y="${margin.top + 11}" font-size="9" font-weight="700" fill="#a4262c">LOW ATTENDANCE (&lt;75%)</text>`;
    svg += `<text x="${W - margin.right - 4}" y="${y40 - 4}" text-anchor="end" font-size="9" font-weight="600" fill="#d13438">40% Pass Line</text>`;
    svg += `<text x="${margin.left + iw / 2}" y="${H - 4}" text-anchor="middle" font-size="10" font-weight="600" fill="#605e5c">Attendance Percentage</text>`;

    // Plot points
    students.forEach((s) => {
      const m = getActiveMetricForStudent(s);
      const cx = scaleX(s.attendance_pct);
      const cy = scaleY(m.marks);
      let color = "#118dff";
      if (m.status === "FAIL") color = "#d13438";
      else if (s.attendance_pct < 75) color = "#ca5010";

      const isPicked = state.studentId === s.student_id;
      svg += `<circle class="scatter-dot" data-sid="${s.student_id}" cx="${cx}" cy="${cy}" r="${isPicked ? 7.5 : 5.5}" fill="${color}" stroke="#ffffff" stroke-width="1.6" style="cursor:pointer;" />`;
    });

    svg += `</svg>`;
    el.scatterChartWrap.innerHTML = svg;

    el.scatterChartWrap.querySelectorAll(".scatter-dot").forEach((dot) => {
      const sid = dot.getAttribute("data-sid");
      const s = students.find((x) => x.student_id === sid);
      const m = getActiveMetricForStudent(s);
      dot.addEventListener("mousemove", (evt) => {
        showTooltip(evt, `${s.full_name} (${s.student_id})`, [
          ["Section", s.section],
          ["Attendance", `${s.attendance_pct.toFixed(1)}%`],
          [state.subjectCode === "ALL" ? "Avg Marks" : subjectNameByCode.get(state.subjectCode), m.scoreLabel],
          ["Grade / Status", `${m.grade} (${m.status})`],
          ["Click", "Open detailed report card"],
        ]);
      });
      dot.addEventListener("mouseleave", hideTooltip);
      dot.addEventListener("click", () => openStudentModal(sid));
    });
  }

  function renderGradeChart(students) {
    const order = ["A+", "A", "B+", "B", "C", "D", "F", "AB"];
    const counts = Object.fromEntries(order.map((g) => [g, 0]));
    students.forEach((s) => {
      const g = getActiveMetricForStudent(s).grade;
      if (counts[g] !== undefined) counts[g] += 1;
    });

    const visibleGrades = order.filter((g) => counts[g] > 0 || ["A+", "A", "B+", "B", "C", "F"].includes(g));
    const maxCnt = Math.max(1, ...visibleGrades.map((g) => counts[g]));

    const W = 360;
    const H = 250;
    const margin = { top: 14, right: 34, bottom: 20, left: 38 };
    const iw = W - margin.left - margin.right;
    const ih = H - margin.top - margin.bottom;
    const rowH = ih / visibleGrades.length;

    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Grade Distribution Chart">`;
    visibleGrades.forEach((g, idx) => {
      const cnt = counts[g];
      const y = margin.top + idx * rowH + rowH * 0.18;
      const bh = Math.max(12, rowH * 0.62);
      const bw = (cnt / maxCnt) * iw;

      let fill = "#118dff";
      if (g === "A+" || g === "A") fill = "#107c10";
      if (g === "F" || g === "AB") fill = "#d13438";

      const isSelected = state.result === `GRADE:${g}`;
      const opacity = state.result.startsWith("GRADE:") && !isSelected ? "0.35" : "1";

      svg += `<g class="grade-bar" data-grade="${g}" style="cursor:pointer; opacity:${opacity};">`;
      svg += `<rect x="${margin.left}" y="${margin.top + idx * rowH}" width="${iw + 30}" height="${rowH}" fill="transparent" />`;
      svg += `<text x="${margin.left - 8}" y="${y + bh / 2 + 4}" text-anchor="end" font-size="11.5" font-weight="700" fill="#252423">${g}</text>`;
      svg += `<rect x="${margin.left}" y="${y}" width="${Math.max(bw, cnt > 0 ? 4 : 0)}" height="${bh}" rx="4" fill="${isSelected ? "#f2c811" : fill}" />`;
      svg += `<text x="${margin.left + bw + 6}" y="${y + bh / 2 + 4}" font-size="11" font-weight="700" fill="#605e5c">${cnt}</text>`;
      svg += `</g>`;
    });
    svg += `</svg>`;
    el.gradeChartWrap.innerHTML = svg;

    el.gradeChartWrap.querySelectorAll(".grade-bar").forEach((bar) => {
      const g = bar.getAttribute("data-grade");
      bar.addEventListener("mousemove", (evt) => {
        showTooltip(evt, `Grade ${g}`, [
          ["Students", counts[g]],
          ["Action", state.result === `GRADE:${g}` ? "Click to clear filter" : "Click to filter by grade"],
        ]);
      });
      bar.addEventListener("mouseleave", hideTooltip);
      bar.addEventListener("click", () => {
        const target = `GRADE:${g}`;
        state.result = state.result === target ? "ALL" : target;
        el.filterResult.value = state.result;
        renderAll();
      });
    });
  }

  function renderToppers(students) {
    const passed = students
      .map((s) => ({ s, m: getActiveMetricForStudent(s) }))
      .filter((x) => x.m.status === "PASS")
      .sort((a, b) => b.m.marks - a.m.marks || a.s.student_id.localeCompare(b.s.student_id));

    if (passed.length === 0) {
      el.topperTableBody.innerHTML = `<tr><td colspan="6" class="empty-state">No passed students in current filter selection.</td></tr>`;
      return;
    }

    // Compute dense rank and tie counts dynamically (even when filtered by subject or section!)
    let currentRank = 0;
    let prevScore = null;
    const scoreCounts = new Map();
    passed.forEach((x) => {
      const key = state.subjectCode === "ALL" ? x.s.total_marks : x.m.marks;
      scoreCounts.set(key, (scoreCounts.get(key) || 0) + 1);
    });

    const ranked = passed.map((x) => {
      const key = state.subjectCode === "ALL" ? x.s.total_marks : x.m.marks;
      if (prevScore === null || key < prevScore) {
        currentRank += 1;
        prevScore = key;
      }
      return { ...x, denseRank: currentRank, isTied: scoreCounts.get(key) > 1 };
    });

    const topRows = ranked.filter((x) => x.denseRank <= 4);
    el.topperHint.textContent =
      state.subjectCode === "ALL"
        ? "Top dense ranks across overall total (500) \u2022 Ties flagged"
        : `Top dense ranks in ${subjectNameByCode.get(state.subjectCode)} (100) \u2022 Ties flagged`;

    el.topperTableBody.innerHTML = topRows
      .map(({ s, m, denseRank, isTied }) => {
        const rankCls = denseRank <= 3 ? `rank-${denseRank}` : "";
        return `
          <tr class="clickable-row" data-sid="${s.student_id}">
            <td>
              <span class="rank-badge ${rankCls}">#${denseRank}</span>
              ${isTied ? `<span class="pill pill-tied" style="margin-left:4px;">TIED</span>` : ""}
            </td>
            <td><strong>${escapeHtml(s.full_name)}</strong><br><span style="font-size:11px;color:#8a8886;">${s.student_id}</span></td>
            <td class="nowrap">${s.section}</td>
            <td class="num"><strong>${escapeHtml(m.scoreLabel)}</strong></td>
            <td class="num" style="color:${s.attendance_pct < 75 ? "#ca5010" : "#107c10"};font-weight:600;">${s.attendance_pct.toFixed(1)}%</td>
            <td><span class="pill pill-grade">${m.grade}</span></td>
          </tr>
        `;
      })
      .join("");

    el.topperTableBody.querySelectorAll("tr.clickable-row").forEach((row) => {
      row.addEventListener("click", () => openStudentModal(row.getAttribute("data-sid")));
    });
  }

  function renderLowAttendance(students) {
    const low = students
      .filter((s) => s.attendance_pct < 75)
      .sort((a, b) => a.attendance_pct - b.attendance_pct);

    el.lowAttTag.textContent = `${low.length} Flagged`;

    if (low.length === 0) {
      el.lowAttTableBody.innerHTML = `<tr><td colspan="6" class="empty-state">No students below 75% attendance in current filter.</td></tr>`;
      return;
    }

    el.lowAttTableBody.innerHTML = low
      .map((s) => {
        const m = getActiveMetricForStudent(s);
        const shortfall = (75 - s.attendance_pct).toFixed(1);
        const isHighScorer = m.marks >= 75 && m.status === "PASS";
        return `
          <tr class="clickable-row" data-sid="${s.student_id}">
            <td><strong>${escapeHtml(s.full_name)}</strong><br><span style="font-size:11px;color:#8a8886;">${s.student_id} (${s.classes_attended}/${s.classes_held})</span></td>
            <td class="nowrap">${s.section}</td>
            <td>
              <div class="mini-bar-wrap">
                <div class="mini-bar-track"><div class="mini-bar-fill" style="width:${s.attendance_pct}%;background:${s.attendance_pct < 65 ? "#d13438" : "#ca5010"};"></div></div>
                <strong style="font-size:12px;">${s.attendance_pct.toFixed(1)}%</strong>
              </div>
            </td>
            <td class="num" style="color:#d13438;font-weight:600;">-${shortfall}%</td>
            <td class="num">${m.marks.toFixed(1)}%</td>
            <td>
              ${
                isHighScorer
                  ? `<span class="pill pill-warn">High Score / Low Att</span>`
                  : `<span class="pill ${m.status === "PASS" ? "pill-warn" : "pill-fail"}">${m.status === "PASS" ? "At-Risk" : "Fail + Low Att"}</span>`
              }
            </td>
          </tr>
        `;
      })
      .join("");

    el.lowAttTableBody.querySelectorAll("tr.clickable-row").forEach((row) => {
      row.addEventListener("click", () => openStudentModal(row.getAttribute("data-sid")));
    });
  }

  function getSortValue(student, col) {
    if (col.startsWith("SUB")) {
      const rec = getStudentSubjectRecord(student.student_id, col);
      return rec ? rec.effective_marks : -1;
    }
    return student[col];
  }

  function renderMatrix(students) {
    el.matrixCountTag.textContent = `${students.length} Records`;
    if (students.length === 0) {
      el.matrixTableBody.innerHTML = `<tr><td colspan="14" class="empty-state">No records match the active filters.</td></tr>`;
      return;
    }

    const sorted = [...students].sort((a, b) => {
      const va = getSortValue(a, state.sortCol);
      const vb = getSortValue(b, state.sortCol);
      let cmp = 0;
      if (typeof va === "number" && typeof vb === "number") cmp = va - vb;
      else cmp = String(va).localeCompare(String(vb));
      return state.sortDir === "asc" ? cmp : -cmp;
    });

    const tieCounts = new Map();
    students.forEach((s) => tieCounts.set(s.total_marks, (tieCounts.get(s.total_marks) || 0) + 1));

    const codes = ["SUB101", "SUB102", "SUB103", "SUB104", "SUB105"];
    el.matrixTableBody.innerHTML = sorted
      .map((s) => {
        const isTied = tieCounts.get(s.total_marks) > 1;
        const subjectCells = codes
          .map((code) => {
            const rec = getStudentSubjectRecord(s.student_id, code);
            if (!rec) return `<td class="num">-</td>`;
            if (rec.is_absent) return `<td class="num"><span class="pill pill-ab">AB</span></td>`;
            const color = rec.subject_status === "FAIL" ? "#d13438" : rec.effective_marks >= 90 ? "#107c10" : "#252423";
            const weight = rec.subject_status === "FAIL" || rec.effective_marks >= 90 ? "700" : "500";
            return `<td class="num" style="color:${color};font-weight:${weight};">${rec.effective_marks.toFixed(0)}</td>`;
          })
          .join("");

        return `
          <tr class="clickable-row" data-sid="${s.student_id}">
            <td><strong>#${s.dense_class_rank}</strong>${isTied ? ` <span class="pill pill-tied">TIE</span>` : ""}</td>
            <td><code>${s.student_id}</code></td>
            <td><strong>${escapeHtml(s.full_name)}</strong></td>
            <td class="nowrap">${s.section}</td>
            ${subjectCells}
            <td class="num"><strong>${s.total_marks.toFixed(0)}</strong></td>
            <td class="num">${s.average_marks.toFixed(1)}%</td>
            <td class="num" style="color:${s.attendance_pct < 75 ? "#d13438" : "#107c10"};font-weight:700;">${s.attendance_pct.toFixed(1)}%</td>
            <td><span class="pill pill-grade">${s.overall_grade}</span></td>
            <td><span class="pill ${s.result_status === "PASS" ? "pill-pass" : "pill-fail"}">${s.result_status}</span></td>
          </tr>
        `;
      })
      .join("");

    el.matrixTableBody.querySelectorAll("tr.clickable-row").forEach((row) => {
      row.addEventListener("click", () => openStudentModal(row.getAttribute("data-sid")));
    });
  }

  function renderQualityTable() {
    el.qualityIssueTag.textContent = `${DATA.quality_issues.length} Remediated`;
    el.qualityTableBody.innerHTML = DATA.quality_issues
      .map(
        (q) => `
        <tr>
          <td><code>${escapeHtml(q.dataset)}</code></td>
          <td><code>${escapeHtml(q.record_key)}</code></td>
          <td><strong>${escapeHtml(q.issue_type)}</strong></td>
          <td style="color:#d13438;"><code>${escapeHtml(q.raw_value)}</code></td>
          <td style="color:#107c10;"><code>${escapeHtml(q.cleaned_value)}</code></td>
        </tr>`
      )
      .join("");
  }

  function openStudentModal(studentId) {
    const s = DATA.students.find((x) => x.student_id === studentId);
    if (!s) return;

    el.modalStudentName.textContent = `${s.full_name} (${s.student_id})`;
    el.modalStudentMeta.textContent = `Section ${s.section} \u2022 ${s.gender} \u2022 ${s.email}`;

    el.modalStats.innerHTML = `
      <div class="modal-stat-box">
        <div class="lbl">Total Score</div>
        <div class="val">${s.total_marks.toFixed(0)} / ${s.max_total_marks}</div>
      </div>
      <div class="modal-stat-box">
        <div class="lbl">Average / Grade</div>
        <div class="val">${s.average_marks.toFixed(1)}% (${s.overall_grade})</div>
      </div>
      <div class="modal-stat-box">
        <div class="lbl">Attendance</div>
        <div class="val" style="color:${s.attendance_pct < 75 ? "#d13438" : "#107c10"};">${s.attendance_pct.toFixed(1)}%</div>
      </div>
      <div class="modal-stat-box">
        <div class="lbl">Class Rank / Result</div>
        <div class="val">#${s.dense_class_rank} (${s.result_status})</div>
      </div>
    `;

    const subMarks = marksByStudent.get(studentId) || [];
    el.modalMarksBody.innerHTML = subMarks
      .map((m) => {
        const badgeCls =
          m.subject_status === "PASS" ? "pill-pass" : m.subject_status === "ABSENT" ? "pill-ab" : "pill-fail";
        return `
          <tr>
            <td><code>${m.subject_code}</code></td>
            <td><strong>${escapeHtml(m.subject_name)}</strong></td>
            <td class="num">${m.is_absent ? "AB (0)" : `${m.effective_marks.toFixed(0)} / 100`}</td>
            <td><span class="pill pill-grade">${m.subject_grade}</span></td>
            <td><span class="pill ${badgeCls}">${m.subject_status}</span></td>
          </tr>
        `;
      })
      .join("");

    el.studentModal.classList.add("open");
  }

  function exportFilteredCsv() {
    const students = getFilteredStudents();
    const headers = [
      "student_id",
      "full_name",
      "section",
      "total_marks",
      "average_marks",
      "overall_grade",
      "result_status",
      "attendance_pct",
      "attendance_status",
      "dense_class_rank",
    ];
    const rows = [headers.join(",")];
    students.forEach((s) => {
      rows.push(headers.map((h) => `"${String(s[h] ?? "").replace(/"/g, '""')}"`).join(","));
    });

    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "filtered_student_performance.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderAll() {
    const filtered = getFilteredStudents();
    renderFilterChips(filtered.length);
    renderKPIs(filtered);
    renderSubjectChart(filtered);
    renderScatterChart(filtered);
    renderGradeChart(filtered);
    renderToppers(filtered);
    renderLowAttendance(filtered);
    renderMatrix(filtered);
  }

  function bindEvents() {
    el.filterSearch.addEventListener("input", (e) => { state.search = e.target.value; renderAll(); });
    el.filterStudent.addEventListener("change", (e) => { state.studentId = e.target.value; renderAll(); });
    el.filterSubject.addEventListener("change", (e) => { state.subjectCode = e.target.value; renderAll(); });
    el.filterSection.addEventListener("change", (e) => { state.section = e.target.value; renderAll(); });
    el.filterAttendance.addEventListener("change", (e) => { state.attendance = e.target.value; renderAll(); });
    el.filterResult.addEventListener("change", (e) => { state.result = e.target.value; renderAll(); });

    el.btnResetFilters.addEventListener("click", () => {
      state.search = "";
      state.studentId = "ALL";
      state.subjectCode = "ALL";
      state.section = "ALL";
      state.attendance = "ALL";
      state.result = "ALL";
      el.filterSearch.value = "";
      el.filterStudent.value = "ALL";
      el.filterSubject.value = "ALL";
      el.filterSection.value = "ALL";
      el.filterAttendance.value = "ALL";
      el.filterResult.value = "ALL";
      renderAll();
    });

    el.btnExportCsv.addEventListener("click", exportFilteredCsv);

    // Tabs
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.getAttribute("data-tab");
        state.activeTab = tab;
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
        document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tab}`));
      });
    });

    // Matrix sorting
    document.querySelectorAll("#matrixTable thead th[data-sort]").forEach((th) => {
      th.addEventListener("click", () => {
        const col = th.getAttribute("data-sort");
        if (state.sortCol === col) state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
        else { state.sortCol = col; state.sortDir = col === "dense_class_rank" || col === "student_id" || col === "full_name" ? "asc" : "desc"; }
        renderMatrix(getFilteredStudents());
      });
    });

    // Modal close
    el.btnCloseModal.addEventListener("click", () => el.studentModal.classList.remove("open"));
    el.studentModal.addEventListener("click", (e) => {
      if (e.target === el.studentModal) el.studentModal.classList.remove("open");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") el.studentModal.classList.remove("open");
    });
  }

  initDropdowns();
  bindEvents();
  renderQualityTable();
  renderAll();
})();
