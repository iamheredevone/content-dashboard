// Dashboard and reports module. Data and task selectors are provided by the app shell.
window.StudioDashboard = {
  create({
    ALL_PICS,
    rows,
    manualTaskRows,
    currentUser,
    esc,
    taskTitle,
    kanbanDatasets,
    renderTasks,
    chatFeature,
    contactFeature,
  }) {
    // DASHBOARD: summaries, progress, timeliness, and performance charts.
    function renderStats() {
      const setText = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
      };
      const setHtml = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = value;
      };
      const platformRows = new Map(
        kanbanDatasets().filter(([platform]) => platform !== "Task Tambahan"),
      );
      const instagram = platformRows.get("Instagram") || rows;
      const youtube = platformRows.get("YouTube") || [];
      const tiktok = platformRows.get("TikTok") || [];
      const threads = platformRows.get("Threads") || [];
      const types = [
        {
          name: "Single Image",
          count: instagram.filter((row) => row.type === "Single Image").length,
          valueId: "overviewSingle",
          shareId: "singleShare",
        },
        {
          name: "Carousel",
          count: instagram.filter((row) => row.type === "Carousel").length,
          valueId: "overviewCarousel",
          shareId: "carouselShare",
        },
        {
          name: "Reels",
          count: instagram.filter((row) => row.type === "Reels").length,
          valueId: "overviewReels",
          shareId: "reelsShare",
        },
        {
          name: "YouTube",
          count: youtube.length,
          valueId: "overviewYoutube",
          shareId: "youtubeShare",
        },
        {
          name: "Utas Threads",
          count: threads.length,
          valueId: "overviewThreads",
          shareId: "threadsShare",
        },
        {
          name: "Konten TikTok",
          count: tiktok.length,
          valueId: "overviewTikTok",
          shareId: "tiktokShare",
        },
      ];
      const pics = ALL_PICS;
      const allContentRows = [...platformRows.values()].flat();
      const total = allContentRows.length;
      setText("overviewTotal", total);
      types.forEach((type) => {
        setText(type.valueId, type.count);
        setText(
          type.shareId,
          `${total ? Math.round((type.count / total) * 100) : 0}% dari total konten`,
        );
      });
      setHtml(
        "typeBreakdown",
        total
          ? types
              .map(
                (type) =>
                  `<div class="breakdown-row"><span>${type.name}</span><div class="bar-track"><div class="bar-fill" style="width:${(type.count / total) * 100}%"></div></div><span class="breakdown-count">${type.count}</span></div>`,
              )
              .join("")
          : '<div class="overview-empty">Belum ada data konten.</div>',
      );
      const picCounts = pics.map(
        (pic) => allContentRows.filter((row) => row.pic === pic).length,
      );
      const max = Math.max(1, ...picCounts);
      setHtml(
        "picBreakdown",
        total
          ? pics
              .map(
                (pic, i) =>
                  `<div class="breakdown-row"><span>${pic}</span><div class="bar-track"><div class="bar-fill" style="width:${(picCounts[i] / max) * 100}%"></div></div><span class="breakdown-count">${picCounts[i]}</span></div>`,
              )
              .join("")
          : '<div class="overview-empty">Belum ada data PIC.</div>',
      );
      renderProgressOverview();
      setText("navCount", total);
      const dates = allContentRows
        .map((row) => row.date)
        .filter(Boolean)
        .sort();
      if (dates.length) {
        const date = new Date(`${dates[0]}T00:00:00`);
        setHtml(
          "monthLabel",
          `◷ &nbsp;${date.toLocaleDateString("id-ID", { month: "long", year: "numeric" })}`,
        );
      } else setHtml("monthLabel", "◷ &nbsp;Semua jadwal");
    }
    const performanceMembers = [
      { pic: "Ilham", role: "Admin Social Media" },
      { pic: "Deby", role: "Content Creator" },
      { pic: "Adha", role: "Content Creator" },
      { pic: "Junin", role: "PIC" },
    ];
    const statusLabels = {
      todo: "To do",
      progress: "In Progress",
      review: "Review / QC",
      done: "Done",
    };
    function formatPerformancePercent(value, digits = 1) {
      return `${new Intl.NumberFormat("id-ID", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }).format(value)}%`;
    }
    function performanceDateParts(value) {
      if (!value) return { date: "", time: "" };
      let date;
      const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
      if (dateOnly) {
        date = new Date(
          Number(dateOnly[1]),
          Number(dateOnly[2]) - 1,
          Number(dateOnly[3]),
        );
      } else {
        date = new Date(value);
      }
      if (!Number.isFinite(date.getTime())) return { date: "", time: "" };
      return {
        date: date.toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        }),
        time: dateOnly
          ? ""
          : date.toLocaleTimeString("id-ID", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
              hourCycle: "h23",
            }),
      };
    }
    function performancePlannedDuration(details = {}) {
      if (!["days", "hours", "minutes"].some((key) => details[key] !== undefined))
        return "";
      const hoursPerDay = details.startedAtEstimated ? 8 : 24;
      const totalHours =
        (Number(details.days) || 0) * hoursPerDay +
        (Number(details.hours) || 0) +
        (Number(details.minutes) || 0) / 60;
      return totalHours > 0
        ? `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(totalHours)} Jam`
        : "";
    }
    function performanceActualSeconds(start, finish, useWorkHours = false) {
      const startTime = Date.parse(start || "");
      const finishTime = Date.parse(finish || "");
      if (!Number.isFinite(startTime) || !Number.isFinite(finishTime)) return null;
      if (finishTime <= startTime) return 0;
      if (!useWorkHours) return Math.floor((finishTime - startTime) / 1_000);
      let seconds = 0;
      const date = new Date(startTime);
      date.setHours(0, 0, 0, 0);
      const finalDate = new Date(finishTime);
      finalDate.setHours(0, 0, 0, 0);
      while (date <= finalDate) {
        const shiftStart = new Date(
          date.getFullYear(),
          date.getMonth(),
          date.getDate(),
          9,
          0,
          0,
        ).getTime();
        const shiftEnd = new Date(
          date.getFullYear(),
          date.getMonth(),
          date.getDate(),
          17,
          0,
          0,
        ).getTime();
        const workStart = Math.max(startTime, shiftStart);
        const workEnd = Math.min(finishTime, shiftEnd);
        if (workEnd > workStart)
          seconds += Math.floor((workEnd - workStart) / 1_000);
        date.setDate(date.getDate() + 1);
      }
      return seconds;
    }
    function formatPerformanceDuration(totalSeconds, useWorkHours = false) {
      let seconds = Math.max(0, Math.floor(totalSeconds));
      const secondsPerDay = useWorkHours ? 28_800 : 86_400;
      const days = Math.floor(seconds / secondsPerDay);
      seconds %= secondsPerDay;
      const hours = Math.floor(seconds / 3_600);
      seconds %= 3_600;
      const minutes = Math.floor(seconds / 60);
      seconds %= 60;
      return `${days} Hari; ${hours} Jam; ${minutes} Menit; ${seconds} Detik`;
    }
    function performanceActualDuration(start, finish, details = {}) {
      const useWorkHours = details.startedAtEstimated === true;
      const seconds = performanceActualSeconds(start, finish, useWorkHours);
      return seconds === null
        ? ""
        : formatPerformanceDuration(seconds, useWorkHours);
    }
    function performanceDurationDifference(details = {}) {
      const plannedMinutes = performancePlannedMinutes(details);
      const useWorkHours = details.startedAtEstimated === true;
      const actualSeconds = performanceActualSeconds(
        details.startedAt,
        details.firstQcAt,
        useWorkHours,
      );
      if (plannedMinutes === null || actualSeconds === null) return "";
      const difference = actualSeconds - plannedMinutes * 60;
      if (difference === 0) return "Sesuai rencana";
      return `${formatPerformanceDuration(Math.abs(difference), useWorkHours)} ${difference > 0 ? "lebih lama" : "lebih cepat"}`;
    }
    function performancePlannedMinutes(details = {}) {
      const hasDuration = ["days", "hours", "minutes"].some(
        (key) => details[key] !== undefined && details[key] !== "",
      );
      if (!hasDuration) return null;
      const minutes =
        (Number(details.days) || 0) * (details.startedAtEstimated ? 480 : 1440) +
        (Number(details.hours) || 0) * 60 +
        (Number(details.minutes) || 0);
      return minutes > 0 ? minutes : null;
    }
    function addPerformanceWorkMinutes(timestamp, minutes) {
      let cursor = timestamp;
      let remaining = minutes;
      while (remaining > 0) {
        const current = new Date(cursor);
        const shiftStart = new Date(
          current.getFullYear(),
          current.getMonth(),
          current.getDate(),
          9,
          0,
          0,
        ).getTime();
        const shiftEnd = new Date(
          current.getFullYear(),
          current.getMonth(),
          current.getDate(),
          17,
          0,
          0,
        ).getTime();
        if (cursor < shiftStart) cursor = shiftStart;
        if (cursor >= shiftEnd) {
          cursor = new Date(
            current.getFullYear(),
            current.getMonth(),
            current.getDate() + 1,
            9,
            0,
            0,
          ).getTime();
          continue;
        }
        const available = (shiftEnd - cursor) / 60_000;
        const used = Math.min(remaining, available);
        cursor += used * 60_000;
        remaining -= used;
        if (remaining > 0 && cursor >= shiftEnd) {
          cursor = new Date(
            current.getFullYear(),
            current.getMonth(),
            current.getDate() + 1,
            9,
            0,
            0,
          ).getTime();
        }
      }
      return cursor;
    }
    function performanceTaskTargetFinish(row) {
      const details = row.taskDetails || {};
      const startedAt = Date.parse(details.startedAt || "");
      const plannedMinutes = performancePlannedMinutes(details);
      if (!Number.isFinite(startedAt) || plannedMinutes === null) return null;
      if (!details.startedAtEstimated)
        return startedAt + plannedMinutes * 60_000;
      return addPerformanceWorkMinutes(startedAt, plannedMinutes);
    }
    function isPerformanceTaskLate(row) {
      const details = row.taskDetails || {};
      const actualSeconds = performanceActualSeconds(
        details.startedAt,
        details.firstQcAt,
        details.startedAtEstimated === true,
      );
      const plannedMinutes = performancePlannedMinutes(details);
      if (actualSeconds === null || plannedMinutes === null) return null;
      return actualSeconds > plannedMinutes * 60;
    }
    function buildPerformanceDetailRows(datasets, selectedPic = "all") {
      let number = 0;
      return datasets.flatMap(([platform, items]) =>
        items
          .filter(
            (row) =>
              row.taskStatus === "done" &&
              (selectedPic === "all" ||
                (row.pic || "").trim().toLowerCase() === selectedPic.toLowerCase()),
          )
          .map((row) => {
            number += 1;
            const details = row.taskDetails || {};
            const started = performanceDateParts(details.startedAt);
            const finished = performanceDateParts(details.firstQcAt);
            const deadline = performanceDateParts(details.deadline);
            const hasStartTime = Boolean(details.startedAt);
            const startNotRecorded =
              (row.taskStatus || "todo") !== "todo" && !hasStartTime;
            const late = isPerformanceTaskLate(row);
            return [
              number,
              taskTitle(row),
              statusLabels[row.taskStatus || "todo"],
              started.date || (startNotRecorded ? "Belum tercatat" : ""),
              started.time || (startNotRecorded ? "Belum tercatat" : ""),
              finished.date,
              finished.time,
              deadline.date,
              details.priority || "",
              performancePlannedDuration(details),
              performanceActualDuration(
                details.startedAt,
                details.firstQcAt,
                details,
              ),
              performanceDurationDifference(details),
              late === null
                ? row.taskStatus === "done"
                  ? "Tidak ada data"
                  : "Belum selesai"
                : late
                  ? "Terlambat"
                  : "Tepat waktu",
            ];
          }),
      );
    }
    function buildTeamPerformanceRows(datasets) {
      const allTasks = datasets.flatMap(([platform, items]) =>
        items.map((row) => ({ platform, row })),
      );
      return performanceMembers.map(({ pic, role }) => {
        const owned = allTasks.filter(
          ({ row }) => (row.pic || "").trim().toLowerCase() === pic.toLowerCase(),
        );
        const completed = owned.filter(
          ({ row }) =>
            row.taskDetails?.firstQcAt ||
            row.taskStatus === "review" ||
            row.taskStatus === "done",
        );
        const evaluated = owned.filter(
          ({ row }) => isPerformanceTaskLate(row) !== null,
        );
        const late = evaluated.filter(
          ({ row }) => isPerformanceTaskLate(row) === true,
        );
        const completionRate = owned.length
          ? (completed.length / owned.length) * 100
          : 0;
        const lateRate = owned.length ? (late.length / owned.length) * 100 : 0;
        const timelyRate = evaluated.length
          ? ((evaluated.length - late.length) / evaluated.length) * 100
          : owned.length
            ? 0
            : 100;
        const performance = (completionRate + timelyRate) / 2;
        return {
          pic,
          role,
          owned: owned.length,
          completed: completed.length,
          late: late.length,
          completionRate,
          lateRate,
          timelyRate,
          performance,
        };
      });
    }
    function renderProgressOverview() {
      const datasets = kanbanDatasets();
      const inProgress = datasets.flatMap(([platform, items]) =>
        items
          .filter(
            (row) =>
              row.taskStatus === "progress" ||
              row.taskStatus === "review" ||
              row.taskStatus === "done",
          )
          .map((row) => ({ platform, row })),
      );
      const body = document.getElementById("progressContentBody");
      if (!body) return;
      body.innerHTML = inProgress.length
        ? inProgress
            .map(({ platform, row }, index) => {
              const deadline = row.taskDetails?.deadline || "";
              const title = taskTitle(row);
              const kanbanStatus =
                {
                  progress: { label: "In Progress", className: "is-progress" },
                  review: { label: "Review / QC", className: "is-review" },
                  done: { label: "Done", className: "is-done" },
                }[row.taskStatus] || {
                  label: "In Progress",
                  className: "is-progress",
                };
              return `<tr><td class="progress-number">${index + 1}</td><td title="${esc(title)}">${esc(title)}</td><td>${esc(platform)}</td><td>${esc(row.pic || "—")}</td><td>${deadline ? esc(deadline) : "Belum ditentukan"}</td><td><span class="progress-kanban-status ${kanbanStatus.className}">${kanbanStatus.label}</span></td></tr>`;
            })
            .join("")
        : '<tr><td class="progress-empty" colspan="6">Belum ada konten berstatus Progres.</td></tr>';
      const specialOverview = document.getElementById("picSpecialOverview");
      const specialBody = document.getElementById("picSpecialTaskBody");
      if (specialOverview && specialBody) {
        specialOverview.hidden = false;
        {
          const specialTasks = manualTaskRows.filter(
            (task) =>
              (currentUser.role === "admin" ||
                currentUser.canViewAllTasks ||
                task.pic === currentUser.pic) &&
              ["Dinas Luar", "LiveStream"].includes(task.taskType),
          );
          specialBody.innerHTML = specialTasks.length
            ? specialTasks
                .map((task) => {
                  const details = task.manualDetails || {};
                  const statusLabel = {
                    todo: "To do",
                    progress: "In Progress",
                    review: "Review / QC",
                    done: "Done",
                  }[task.taskStatus || "done"];
                  return `<tr><td>${esc(task.taskType)}</td><td>${esc(details["Hari & Tanggal"] || task.date || "—")}</td><td>${esc(details.Tujuan || details.Lokasi || "—")}</td><td>${esc(details["Durasi Dinas"] || "—")}</td><td><span class="deadline-status on-time">${statusLabel}</span></td></tr>`;
                })
                .join("")
            : '<tr><td class="progress-empty" colspan="5">Belum ada tugas Dinas Luar atau LiveStream.</td></tr>';
        }
      }
      renderFieldTripChart();
      const chartStatuses = [
        ["todo", "To do"],
        ["progress", "Progres"],
        ["review", "Review / QC"],
        ["done", "Done"],
      ];
      const chartPic =
        document.getElementById("performancePicFilter")?.value || "all";
      const chartData =
        chartPic === "all"
          ? datasets
          : datasets.map(([platform, items]) => [
              platform,
              items.filter(
                (row) =>
                  (row.pic || "").trim().toLowerCase() ===
                  chartPic.toLowerCase(),
              ),
            ]);
      const chartDescription = document.getElementById("taskChartDescription");
      if (chartDescription)
        chartDescription.textContent =
          chartPic === "all"
            ? "Jumlah konten pada tiap tahap kanban, semua PIC."
            : `Jumlah konten ${chartPic} pada tiap tahap kanban.`;
      const counts = Object.fromEntries(
        chartStatuses.map(([status]) => [
          status,
          chartData.reduce(
            (sum, [, items]) =>
              sum +
              items.filter((row) => (row.taskStatus || "todo") === status)
                .length,
            0,
          ),
        ]),
      );
      const max = Math.max(1, ...Object.values(counts));
      document.getElementById("taskProgressChart").innerHTML = chartStatuses
        .map(
          ([status, label]) =>
            `<div class="chart-bar-column"><strong>${counts[status]}</strong><div class="chart-bar-track"><i class="chart-bar chart-${status}" style="height:${Math.max(counts[status] ? 6 : 0, (counts[status] / max) * 100)}%"></i></div><span>${esc(label)}</span></div>`,
        )
        .join("");
      const performanceBody = document.getElementById("teamPerformanceBody");
      const tablePic =
        document.getElementById("performanceTableFilter")?.value || "all";
      const performanceRows = buildTeamPerformanceRows(datasets);
      performanceBody.innerHTML = performanceRows
        .filter((item) => tablePic === "all" || item.pic === tablePic)
        .map(
          (item) =>
            `<tr><td><strong>${item.pic}</strong></td><td>${esc(item.role)}</td><td><span class="performance-score">${formatPerformancePercent(item.performance, 2)}</span></td><td>${item.completed}</td><td>${item.owned}</td><td>${formatPerformancePercent(item.timelyRate, 1)}</td><td>${item.late}</td><td>${formatPerformancePercent(item.completionRate, 1)}</td><td>${formatPerformancePercent(item.lateRate, 1)}</td></tr>`,
        )
        .join("");
      renderPerformanceCharts(
        performanceRows.filter(
          (item) => tablePic === "all" || item.pic === tablePic,
        ),
      );
    }
    function renderPerformanceCharts(items) {
      const line = document.getElementById("performanceLineChart");
      const bar = document.getElementById("performanceBarChart");
      const pie = document.getElementById("performancePieChart");
      if (!line || !bar || !pie) return;
      const selected = items.length === 1;
      const labels = selected
        ? ["Selesai", "Tepat waktu", "Terlambat"]
        : items.map((item) => item.pic);
      const series = selected
        ? [items[0].completionRate, items[0].timelyRate, items[0].lateRate]
        : [
            items.map((item) => item.performance),
            items.map((item) => item.completionRate),
            items.map((item) => item.timelyRate),
          ];
      const lineSeries = selected
        ? [{ name: items[0].pic, values: series }]
        : [
            { name: "Overall", values: items.map((item) => item.performance) },
            {
              name: "% Selesai",
              values: items.map((item) => item.completionRate),
            },
            {
              name: "Tepat waktu",
              values: items.map((item) => item.timelyRate),
            },
          ];
      const width = 480,
        height = 210,
        pad = { left: 36, right: 12, top: 18, bottom: 35 };
      const plotW = width - pad.left - pad.right,
        plotH = height - pad.top - pad.bottom;
      const x = (index) =>
        pad.left +
        (labels.length < 2 ? plotW / 2 : (index * plotW) / (labels.length - 1));
      const y = (value) =>
        pad.top + plotH - (Math.max(0, Math.min(100, value)) / 100) * plotH;
      const colors = ["#438465", "#d29a54", "#6486b2"];
      line.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Grafik garis performa anggota tim">${[0, 25, 50, 75, 100].map((value) => `<g><line x1="${pad.left}" y1="${y(value)}" x2="${width - pad.right}" y2="${y(value)}" stroke="#edf0eb"/><text x="${pad.left - 7}" y="${y(value) + 3}" text-anchor="end" fill="#879188" font-size="9">${value}%</text></g>`).join("")}${lineSeries.map((item, s) => `<polyline fill="none" stroke="${colors[s]}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${item.values.map((value, index) => `${x(index)},${y(value)}`).join(" ")}"/>${item.values.map((value, index) => `<circle cx="${x(index)}" cy="${y(value)}" r="4" fill="${colors[s]}"/>`).join("")}`).join("")}${labels.map((label, index) => `<text x="${x(index)}" y="${height - 10}" text-anchor="middle" fill="#69756c" font-size="9">${esc(label)}</text>`).join("")}</svg><div class="performance-chart-legend">${lineSeries.map((item, index) => `<span><i style="background:${colors[index]}"></i>${esc(item.name)}</span>`).join("")}</div>`;
      const barMetrics = [
        { name: "Overall", key: "performance", color: "#438465" },
        { name: "Selesai", key: "completionRate", color: "#d29a54" },
        { name: "Tepat waktu", key: "timelyRate", color: "#6486b2" },
      ];
      bar.innerHTML = `<div class="performance-bars">${items.map((item) => `<div class="performance-bar-group"><strong>${esc(item.pic)}</strong><div class="performance-bar-set">${barMetrics.map((metric) => `<div class="performance-bar-wrap" title="${metric.name}: ${item[metric.key]}%"><i style="height:${item[metric.key]}%;background:${metric.color}"></i></div>`).join("")}</div></div>`).join("")}</div><div class="performance-chart-legend">${barMetrics.map((metric) => `<span><i style="background:${metric.color}"></i>${metric.name}</span>`).join("")}</div>`;
      const pieValues = selected
        ? [
            Math.max(0, items[0].owned - items[0].completed),
            Math.max(0, items[0].completed - items[0].late),
            items[0].late,
          ]
        : [
            items.reduce((sum, item) => sum + item.owned - item.completed, 0),
            items.reduce((sum, item) => sum + item.completed - item.late, 0),
            items.reduce((sum, item) => sum + item.late, 0),
          ];
      const pieLabels = ["Belum selesai", "Tepat waktu", "Terlambat"];
      const pieColors = ["#438465", "#c75b50", "#d29a54"];
      const pieTotal = pieValues.reduce((sum, value) => sum + value, 0);
      let angle = 0;
      const stops = pieValues.map((value, index) => {
        const start = angle;
        angle += pieTotal ? (value / pieTotal) * 360 : 0;
        return `${pieColors[index]} ${start}deg ${angle}deg`;
      });
      pie.style.background = pieTotal
        ? `conic-gradient(${stops.join(",")})`
        : "#edf0eb";
      document.getElementById("performancePieLegend").innerHTML = pieLabels
        .map(
          (label, index) =>
            `<span><i style="background:${pieColors[index]}"></i>${label}<strong>${pieValues[index]}</strong></span>`,
        )
        .join("");
    }
    function pieSvg(labels, values, colors) {
      const total = values.reduce((sum, value) => sum + value, 0);
      const cx = 120,
        cy = 120,
        radius = 100;
      if (!total)
        return `<svg viewBox="0 0 240 240" role="img"><circle cx="${cx}" cy="${cy}" r="${radius}" fill="#edf0eb"/></svg>`;
      if (values.filter((value) => value > 0).length === 1) {
        const index = values.findIndex((value) => value > 0);
        return `<svg viewBox="0 0 240 240" role="img" aria-label="${esc(labels[index])}: ${values[index]}"><circle cx="${cx}" cy="${cy}" r="${radius}" fill="${colors[index]}"/></svg>`;
      }
      let angle = -Math.PI / 2;
      const paths = values
        .map((value, index) => {
          if (!value) return "";
          const sweep = (value / total) * Math.PI * 2;
          const startX = cx + radius * Math.cos(angle),
            startY = cy + radius * Math.sin(angle);
          angle += sweep;
          const endX = cx + radius * Math.cos(angle),
            endY = cy + radius * Math.sin(angle);
          const large = sweep > Math.PI ? 1 : 0;
          return `<path d="M ${cx} ${cy} L ${startX} ${startY} A ${radius} ${radius} 0 ${large} 1 ${endX} ${endY} Z" fill="${colors[index]}"/>`;
        })
        .join("");
      return `<svg viewBox="0 0 240 240" role="img">${paths}</svg>`;
    }
    function barSvg(labels, series, colors, maxValue = 100) {
      const width = Math.max(460, labels.length * 105 + 80),
        height = 250,
        left = 38,
        top = 16,
        bottom = 42;
      const plotHeight = height - top - bottom,
        groupWidth = (width - left - 15) / Math.max(1, labels.length);
      const barWidth = Math.min(22, groupWidth / (series.length + 2));
      const grid = [0, 0.25, 0.5, 0.75, 1]
        .map((ratio) => {
          const y = top + plotHeight - ratio * plotHeight;
          const value = Math.round(maxValue * ratio);
          return `<line x1="${left}" y1="${y}" x2="${width - 8}" y2="${y}" stroke="#e8ede7"/><text x="${left - 6}" y="${y + 4}" text-anchor="end" fill="#647067" font-size="10">${value}${maxValue === 100 ? "%" : ""}</text>`;
        })
        .join("");
      const bars = labels
        .map((label, group) => {
          const center = left + groupWidth * group + groupWidth / 2;
          const groupBars = series
            .map((item, index) => {
              const value = Math.max(
                0,
                Math.min(maxValue, Number(item.values[group]) || 0),
              );
              const barHeight = (value / maxValue) * plotHeight;
              return `<rect x="${center + (index - (series.length - 1) / 2) * (barWidth + 3) - barWidth / 2}" y="${top + plotHeight - barHeight}" width="${barWidth}" height="${barHeight}" rx="4" fill="${colors[index]}"/>`;
            })
            .join("");
          return `${groupBars}<text x="${center}" y="${height - 15}" text-anchor="middle" fill="#5c685f" font-size="10">${esc(label)}</text>`;
        })
        .join("");
      const legend = series
        .map(
          (item, index) =>
            `<g transform="translate(${left + index * 135},${height - 2})"><rect width="9" height="9" rx="3" fill="${colors[index]}"/><text x="14" y="9" fill="#59655c" font-size="10">${esc(item.name)}</text></g>`,
        )
        .join("");
      return `<svg viewBox="0 0 ${width} ${height + 20}" role="img">${grid}${bars}${legend}</svg>`;
    }
    function downloadChartReport(
      title,
      charts,
      headers,
      dataRows,
      filename,
      extraTables = [],
    ) {
      const table = `<table><thead><tr>${headers.map((cell) => `<th>${esc(cell)}</th>`).join("")}</tr></thead><tbody>${dataRows.map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      const chartPanels = charts
        .map(
          (chart) =>
            `<section><h2>${esc(chart.title)}</h2><div class="chart">${chart.svg}</div></section>`,
        )
        .join("");
      const otherTables = extraTables
        .map(
          (item) =>
            `<section><h2>${esc(item.title)}</h2><table><thead><tr>${item.headers.map((cell) => `<th>${esc(cell)}</th>`).join("")}</tr></thead><tbody>${item.rows.map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></section>`,
        )
        .join("");
      const report = `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title><style>body{margin:0;padding:32px;background:#f6f8f5;color:#26352a;font:14px/1.5 Arial,sans-serif}main{max-width:1100px;margin:auto}h1{font-size:25px}h2{font-size:16px}.panel,main>section{margin:18px 0;padding:22px;border:1px solid #e4e9e2;border-radius:14px;background:#fff}.chart{max-width:900px}svg{display:block;width:100%;max-height:390px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{padding:10px;border-bottom:1px solid #e8ede7;text-align:left}th{background:#f7f9f6;color:#536156}td{color:#3f4c42}.meta{color:#7c887e}@media print{body{padding:0;background:white}.panel,main>section{break-inside:avoid;box-shadow:none}}</style><main><h1>${esc(title)}</h1><p class="meta">Dibuat ${new Date().toLocaleString("id-ID")}</p>${chartPanels}<section class="panel"><h2>Data</h2>${table}</section>${otherTables}</main></html>`;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([report], { type: "text/html;charset=utf-8" }),
      );
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }
    function getFilteredFieldTrips() {
      const month =
        document.getElementById("fieldTripMonthFilter")?.value || "";
      const year = document.getElementById("fieldTripYearFilter")?.value || "";
      return manualTaskRows.filter((task) => {
        if (task.taskType !== "Dinas Luar") return false;
        const date = task.manualDetails?.["Hari & Tanggal"] || task.date || "";
        return (
          (!month || date.slice(5, 7) === month) &&
          (!year || date.slice(0, 4) === year)
        );
      });
    }
    let fieldTripMonthPicker,
      fieldTripYearPicker,
      performancePicPicker,
      performanceTablePicker;
    function renderFieldTripChart() {
      const yearSelect = document.getElementById("fieldTripYearFilter");
      const years = [
        ...new Set([
          String(new Date().getFullYear()),
          ...manualTaskRows
            .filter((task) => task.taskType === "Dinas Luar")
            .map((task) =>
              (task.manualDetails?.["Hari & Tanggal"] || task.date || "").slice(
                0,
                4,
              ),
            )
            .filter(Boolean),
        ]),
      ].sort((a, b) => b.localeCompare(a));
      if (!yearSelect.dataset.ready) {
        years.forEach((year) => yearSelect.add(new Option(year, year)));
        yearSelect.dataset.ready = "true";
        fieldTripYearPicker?.refresh();
      }
      const picNames = ["Ilham", "Adha", "Deby", "Junin"];
      const trips = getFilteredFieldTrips();
      const counts = picNames.map(
        (pic) =>
          trips.filter(
            (task) => (task.pic || "").toLowerCase() === pic.toLowerCase(),
          ).length,
      );
      const colors = ["#438465", "#d29a54", "#6486b2", "#b779a5"];
      const total = counts.reduce((sum, count) => sum + count, 0);
      let angle = 0;
      const stops = counts.map((count, index) => {
        const start = angle;
        angle += total ? (count / total) * 360 : 0;
        return `${colors[index]} ${start}deg ${angle}deg`;
      });
      const pie = document.getElementById("fieldTripPieChart");
      pie.style.background = total
        ? `conic-gradient(${stops.join(",")})`
        : "#edf0eb";
      document.getElementById("fieldTripPieLegend").innerHTML =
        picNames
          .map(
            (pic, index) =>
              `<span><i style="background:${colors[index]}"></i>${pic}<strong>${counts[index]}</strong></span>`,
          )
          .join("") +
        `<span class="field-trip-total">Total Dinas Luar<strong>${total}</strong></span>`;
    }
    function setTab(tab) {
      const overview = tab === "overview";
      document.getElementById("listView").hidden = overview;
      document.getElementById("overviewView").hidden = !overview;
      document.getElementById("listActions").hidden = overview;
      document.getElementById("crumbTitle").textContent = overview
        ? "Content Overview"
        : "Daftar Content";
      document
        .querySelectorAll(".tab")
        .forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
      if (overview) renderStats();
    }
    document
      .querySelectorAll(".tab")
      .forEach((b) => (b.onclick = () => setTab(b.dataset.tab)));
    document.querySelectorAll("[data-tab-link]").forEach(
      (a) =>
        (a.onclick = (e) => {
          e.preventDefault();
          setTab(a.currentTarget.dataset.tabLink);
        }),
    );
    document.getElementById("performancePicFilter").onchange =
      renderProgressOverview;
    document.getElementById("performanceTableFilter").onchange =
      renderProgressOverview;
    document.getElementById("fieldTripMonthFilter").onchange =
      renderFieldTripChart;
    document.getElementById("fieldTripYearFilter").onchange =
      renderFieldTripChart;
    document.getElementById("downloadFieldTripBtn").onclick = () => {
      const trips = getFilteredFieldTrips();
      const counts = ["Ilham", "Adha", "Deby", "Junin"].map((pic) => [
        pic,
        trips.filter(
          (task) => (task.pic || "").toLowerCase() === pic.toLowerCase(),
        ).length,
      ]);
      const quote = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
      const lines = [
        ["PIC", "Total Dinas Luar"],
        ...counts,
        [],
        ["PIC", "Hari & Tanggal", "Tujuan", "Durasi Dinas"],
      ];
      trips.forEach((task) =>
        lines.push([
          task.pic,
          task.manualDetails?.["Hari & Tanggal"] || task.date || "",
          task.manualDetails?.Tujuan || "",
          task.manualDetails?.["Durasi Dinas"] || "",
        ]),
      );
      const csv =
        "\uFEFF" + lines.map((line) => line.map(quote).join(",")).join("\r\n");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
      );
      const month =
        document.getElementById("fieldTripMonthFilter").value || "semua-bulan";
      const year =
        document.getElementById("fieldTripYearFilter").value || "semua-tahun";
      link.download = `dinas-luar-${month}-${year}.csv`;
      link.click();
      URL.revokeObjectURL(link.href);
    };
    document.getElementById("downloadFieldTripReport").onclick = () => {
      const trips = getFilteredFieldTrips();
      const picNames = ["Ilham", "Adha", "Deby", "Junin"];
      const counts = picNames.map(
        (pic) =>
          trips.filter(
            (task) => (task.pic || "").toLowerCase() === pic.toLowerCase(),
          ).length,
      );
      const colors = ["#438465", "#d29a54", "#6486b2", "#b779a5"];
      const month = document.getElementById("fieldTripMonthFilter")
        .selectedOptions[0].textContent;
      const year = document.getElementById("fieldTripYearFilter")
        .selectedOptions[0].textContent;
      const detailRows = trips.map((task) => [
        task.pic,
        task.manualDetails?.["Hari & Tanggal"] || task.date || "",
        task.manualDetails?.Tujuan || "",
        task.manualDetails?.["Durasi Dinas"] || "",
      ]);
      downloadChartReport(
        `Laporan Dinas Luar · ${month} ${year}`,
        [
          {
            title: "Pembagian Dinas Luar per PIC",
            svg: pieSvg(picNames, counts, colors),
          },
        ],
        ["PIC", "Total Dinas Luar"],
        picNames
          .map((pic, index) => [pic, counts[index]])
          .concat([["Total", counts.reduce((sum, value) => sum + value, 0)]]),
        `laporan-dinas-luar-${document.getElementById("fieldTripMonthFilter").value || "semua-bulan"}-${document.getElementById("fieldTripYearFilter").value || "semua-tahun"}.html`,
        [
          {
            title: "Rincian Dinas Luar",
            headers: ["PIC", "Hari & Tanggal", "Tujuan", "Durasi Dinas"],
            rows: detailRows,
          },
        ],
      );
    };
    document.getElementById("downloadTaskProgressReport").onclick = () => {
      const datasets = kanbanDatasets();
      const pic = document.getElementById("performancePicFilter").value;
      const selected =
        pic === "all"
          ? datasets
          : datasets.map(([platform, items]) => [
              platform,
              items.filter(
                (row) =>
                  (row.pic || "").trim().toLowerCase() === pic.toLowerCase(),
              ),
            ]);
      const labels = [
        ["todo", "To do"],
        ["progress", "Progres"],
        ["review", "Review / QC"],
        ["done", "Done"],
      ];
      const counts = labels.map(([status]) =>
        selected.reduce(
          (sum, [, items]) =>
            sum +
            items.filter((row) => (row.taskStatus || "todo") === status).length,
          0,
        ),
      );
      const svg = barSvg(
        labels.map(([, label]) => label),
        [{ name: "Jumlah task", values: counts }],
        ["#548668"],
        Math.max(1, ...counts),
      );
      const tableRows = labels.map(([status, label], index) => [
        label,
        counts[index],
      ]);
      const detailRows = selected.flatMap(([platform, items]) =>
        items.map((row) => [
          platform,
          taskTitle(row),
          row.pic || "",
          row.taskStatus || "todo",
          row.taskDetails?.deadline || "",
        ]),
      );
      downloadChartReport(
        `Laporan Progres Konten · ${pic === "all" ? "Semua PIC" : pic}`,
        [{ title: "Jumlah task pada tiap tahap kanban", svg }],
        ["Tahap Kanban", "Jumlah"],
        tableRows,
        `laporan-progres-${pic === "all" ? "semua-pic" : pic.toLowerCase()}.html`,
        [
          {
            title: "Rincian Task",
            headers: ["Platform", "Konten", "PIC", "Status Kanban", "Deadline"],
            rows: detailRows,
          },
        ],
      );
    };
    document.getElementById("downloadPerformanceBtn").onclick = () => {
      const selectedPic = document.getElementById(
        "performanceTableFilter",
      ).value;
      const datasets = kanbanDatasets();
      const quote = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
      const lines = [
        [
          "Anggota Tim",
          "Jabatan",
          "Overall Performance",
          "Jumlah Tugas Selesai",
          "Total Tugas",
          "Timeliness Success",
          "Total Terlambat",
          "% Selesai",
          "% Terlambat",
        ],
        ...buildTeamPerformanceRows(datasets)
          .filter((item) => selectedPic === "all" || item.pic === selectedPic)
          .map((item) => [
            item.pic,
            item.role,
            formatPerformancePercent(item.performance, 2),
            item.completed,
            item.owned,
            formatPerformancePercent(item.timelyRate, 1),
            item.late,
            formatPerformancePercent(item.completionRate, 1),
            formatPerformancePercent(item.lateRate, 1),
          ]),
      ];
      lines.push([]);
      lines.push([
        "No",
        "Deskripsi Tugas",
        "Status",
        "Tanggal Mulai",
        "Pukul Mulai (HH:mm:ss)",
        "Tanggal Selesai Aktual",
        "Pukul Kirim QC (HH:mm:ss)",
        "Tenggat Waktu (date)",
        "Prioritas",
        "Durasi rencana (Jam)",
        "Durasi Actual",
        "Selisih Durasi",
        "Keterlambatan",
      ]);
      lines.push(...buildPerformanceDetailRows(datasets, selectedPic));
      const csv =
        "\uFEFF" + lines.map((line) => line.map(quote).join(",")).join("\r\n");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
      );
      link.download = `performa-pic-${selectedPic === "all" ? "semua" : selectedPic.toLowerCase()}.csv`;
      link.click();
      URL.revokeObjectURL(link.href);
    };
    document.getElementById("downloadPerformanceReport").onclick = () => {
      const tablePic = document.getElementById("performanceTableFilter").value;
      const dataRows = [
        ...document.querySelectorAll("#teamPerformanceBody tr"),
      ].map((tr) => [...tr.cells].map((cell) => cell.textContent.trim()));
      const labels = dataRows.map((row) => row[0]);
      const series = [
        {
          name: "Overall",
          values: dataRows.map((row) => parseFloat(row[2]) || 0),
        },
        {
          name: "% Selesai",
          values: dataRows.map((row) => parseFloat(row[7]) || 0),
        },
        {
          name: "Tepat waktu",
          values: dataRows.map((row) => parseFloat(row[5]) || 0),
        },
      ];
      const lineSvg =
        document.querySelector("#performanceLineChart svg")?.outerHTML ||
        '<svg viewBox="0 0 460 150"></svg>';
      const performanceBar = barSvg(labels, series, [
        "#438465",
        "#d29a54",
        "#6486b2",
      ]);
      const completed = dataRows.reduce(
        (sum, row) => sum + (parseInt(row[3], 10) || 0),
        0,
      );
      const totalTasks = dataRows.reduce(
        (sum, row) => sum + (parseInt(row[4], 10) || 0),
        0,
      );
      const late = dataRows.reduce(
        (sum, row) => sum + (parseInt(row[6], 10) || 0),
        0,
      );
      const performancePie = pieSvg(
        ["Belum selesai", "Tepat waktu", "Terlambat"],
        [
          Math.max(0, totalTasks - completed),
          Math.max(0, completed - late),
          late,
        ],
        ["#438465", "#d29a54", "#c75b50"],
      );
      const datasets = kanbanDatasets();
      const detailRows = buildPerformanceDetailRows(datasets, tablePic);
      downloadChartReport(
        `Laporan Performa Anggota · ${tablePic === "all" ? "Semua PIC" : tablePic}`,
        [
          { title: "Line Chart · Performa", svg: lineSvg },
          {
            title: "Bar / Column Chart · Perbandingan PIC",
            svg: performanceBar,
          },
          { title: "Pie Chart · Komposisi tugas", svg: performancePie },
        ],
        [
          "PIC",
          "Jabatan",
          "Overall Performance",
          "Jumlah Tugas Selesai",
          "Total Tugas",
          "Timeliness Success",
          "Total Terlambat",
          "% Selesai",
          "% Terlambat",
        ],
        dataRows,
        `laporan-performa-${tablePic === "all" ? "semua-pic" : tablePic.toLowerCase()}.html`,
        [
          {
            title: "Rincian task",
            headers: [
              "No",
              "Deskripsi Tugas",
              "Status",
              "Tanggal Mulai",
              "Pukul Mulai (HH:mm:ss)",
              "Tanggal Selesai Aktual",
              "Pukul Kirim QC (HH:mm:ss)",
              "Tenggat Waktu (date)",
              "Prioritas",
              "Durasi rencana (Jam)",
              "Durasi Actual",
              "Selisih Durasi",
              "Keterlambatan",
            ],
            rows: detailRows,
          },
        ],
      );
    };
    document.getElementById("dashboardLink").onclick = (event) => {
      event.preventDefault();
      document.getElementById("listView").hidden = true;
      document.getElementById("platformPlaceholder").hidden = true;
      document.getElementById("taskView").hidden = true;
      document.getElementById("chatView").hidden = true;
      document.getElementById("contactListView").hidden = true;
      document.getElementById("overviewView").hidden = false;
      document.getElementById("listActions").hidden = true;
      document.getElementById("crumbTitle").textContent = "Dashboard";
      document.querySelectorAll(".tab").forEach((tab) => {
        tab.hidden = true;
        tab.classList.remove("active");
      });
      document
        .querySelectorAll("[data-platform]")
        .forEach((item) => item.classList.remove("active"));
      document.getElementById("dashboardLink").classList.add("active");
      document.getElementById("tasksLink").classList.remove("active");
      document.getElementById("chatLink").classList.remove("active");
      document.getElementById("contactListLink").classList.remove("active");
      document.getElementById("platformToggle").classList.remove("active");
      renderStats();
    };
    document.getElementById("tasksLink").onclick = (event) => {
      event.preventDefault();
      document.getElementById("listView").hidden = true;
      document.getElementById("platformPlaceholder").hidden = true;
      document.getElementById("overviewView").hidden = true;
      document.getElementById("taskView").hidden = false;
      document.getElementById("chatView").hidden = true;
      document.getElementById("contactListView").hidden = true;
      document.getElementById("listActions").hidden = true;
      document.getElementById("crumbTitle").textContent = "Task";
      document
        .querySelectorAll("[data-platform]")
        .forEach((item) => item.classList.remove("active"));
      document.getElementById("dashboardLink").classList.remove("active");
      document.getElementById("platformToggle").classList.remove("active");
      document.getElementById("tasksLink").classList.add("active");
      document.getElementById("chatLink").classList.remove("active");
      document.getElementById("contactListLink").classList.remove("active");
      renderTasks();
    };
    document.getElementById("chatLink").onclick = (event) => {
      event.preventDefault();
      document.getElementById("listView").hidden = true;
      document.getElementById("platformPlaceholder").hidden = true;
      document.getElementById("overviewView").hidden = true;
      document.getElementById("taskView").hidden = true;
      document.getElementById("chatView").hidden = false;
      document.getElementById("contactListView").hidden = true;
      document.getElementById("listActions").hidden = true;
      document.getElementById("crumbTitle").textContent = "Chat";
      document.querySelectorAll(".tab").forEach((tab) => {
        tab.hidden = true;
        tab.classList.remove("active");
      });
      document
        .querySelectorAll("[data-platform]")
        .forEach((item) => item.classList.remove("active"));
      document.getElementById("dashboardLink").classList.remove("active");
      document.getElementById("tasksLink").classList.remove("active");
      document.getElementById("contactListLink").classList.remove("active");
      document.getElementById("platformToggle").classList.remove("active");
      document.getElementById("chatLink").classList.add("active");
      chatFeature.render();
    };
    document.getElementById("contactListLink").onclick = (event) => {
      event.preventDefault();
      document.getElementById("listView").hidden = true;
      document.getElementById("platformPlaceholder").hidden = true;
      document.getElementById("overviewView").hidden = true;
      document.getElementById("taskView").hidden = true;
      document.getElementById("chatView").hidden = true;
      document.getElementById("contactListView").hidden = false;
      document.getElementById("listActions").hidden = true;
      document.getElementById("crumbTitle").textContent = "Contact List";
      document.querySelectorAll(".tab").forEach((tab) => {
        tab.hidden = true;
        tab.classList.remove("active");
      });
      document.querySelectorAll("[data-platform]").forEach((item) => {
        item.classList.remove("active");
      });
      ["dashboardLink", "tasksLink", "chatLink", "platformToggle"].forEach(
        (id) => document.getElementById(id).classList.remove("active"),
      );
      const platformNav = document.getElementById("platformNav");
      platformNav.hidden = true;
      document.getElementById("platformToggle").setAttribute("aria-expanded", "false");
      document.getElementById("contactListLink").classList.add("active");
      contactFeature.render();
    };
    return { renderStats };
  },
};
