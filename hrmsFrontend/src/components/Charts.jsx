import { useMemo, useState } from "react";
import {
  computeDurationHours,
  formatCompactINR,
  formatDisplayDate,
  formatDisplayTime,
  formatINR,
  formatLocalDate,
  MONTH_NAMES,
} from "../api/hrmsApi";

const CHART_COLORS = [
  "#5b46f6",
  "#10b981",
  "#0ea5e9",
  "#f59e0b",
  "#ec4899",
  "#64748b",
];

function buildSmoothPath(points) {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export function AttendanceTrendChart({ attendance = [], employees = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [anchorDate] = useState(() => new Date());

  const series = useMemo(() => {
    const byDate = new Map();
    for (const rec of attendance) {
      const key = rec.attendancedate;
      if (!key) continue;
      if (!byDate.has(key)) byDate.set(key, []);
      byDate.get(key).push(rec);
    }

    const days = [];
    for (let i = 9; i >= 0; i--) {
      const d = new Date(anchorDate);
      d.setDate(d.getDate() - i);
      const iso = formatLocalDate(d);
      const dayRecords = byDate.get(iso) || [];
      const uniqueEmps = new Set(
        dayRecords.map((r) => r.employee?.empId ?? r.attendanceId),
      );
      const durations = dayRecords
        .map((r) => computeDurationHours(r.inTime, r.outTime))
        .filter((v) => v !== null);
      const avgHrs =
        durations.length > 0
          ? Math.round(
              (durations.reduce((a, b) => a + b, 0) / durations.length) * 10,
            ) / 10
          : 0;
      days.push({
        iso,
        shortLabel: d.toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
        }),
        count: uniqueEmps.size,
        totalLogs: dayRecords.length,
        avgHrs,
      });
    }
    return days;
  }, [attendance, anchorDate]);

  const width = 620;
  const height = 220;
  const pad = { top: 20, right: 18, bottom: 34, left: 32 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxCount = Math.max(
    employees.length || 1,
    ...series.map((s) => s.count),
    4,
  );

  const points = series.map((item, idx) => {
    const x =
      pad.left +
      (series.length > 1 ? (idx / (series.length - 1)) * plotW : plotW / 2);
    const y = pad.top + plotH - (item.count / maxCount) * plotH;
    return { ...item, x, y };
  });

  const linePath = buildSmoothPath(points);
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${pad.top + plotH} L ${points[0].x} ${pad.top + plotH} Z`
      : "";

  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;
  const yTicks = [0, Math.ceil(maxCount / 2), maxCount];

  return (
    <div className="chart-wrap">
      {hovered && (
        <div
          className="chart-tooltip"
          style={{
            left: `${(hovered.x / width) * 100}%`,
            top: `${(hovered.y / height) * 100}%`,
          }}
        >
          <div style={{ fontWeight: 700 }}>{hovered.shortLabel}</div>
          <div>
            Present: <strong>{hovered.count}</strong>{" "}
            {employees.length > 0 ? `/ ${employees.length}` : "employees"}
          </div>
          {hovered.avgHrs > 0 && (
            <div style={{ color: "#94a3b8" }}>Avg shift: {hovered.avgHrs}h</div>
          )}
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: "100%", height: "auto", display: "block" }}
        role="img"
        aria-label="10-day workforce attendance pulse chart"
      >
        <defs>
          <linearGradient id="attAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5b46f6" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#5b46f6" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {yTicks.map((tick) => {
          const y = pad.top + plotH - (tick / maxCount) * plotH;
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="#e6e9f2"
                strokeDasharray="3 4"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10.5"
                fill="#64748b"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {points.map((pt, idx) => {
          const barW = Math.max(12, plotW / points.length - 20);
          const barH = (pt.count / maxCount) * plotH;
          return (
            <rect
              key={pt.iso}
              x={pt.x - barW / 2}
              y={pad.top + plotH - barH}
              width={barW}
              height={Math.max(barH, 2)}
              rx="5"
              fill={
                hoveredIdx === idx
                  ? "rgba(16, 185, 129, 0.28)"
                  : "rgba(91, 70, 246, 0.09)"
              }
            />
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#attAreaGrad)" />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="#5b46f6"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        )}

        {points.map((pt, idx) => (
          <g
            key={`pt-${pt.iso}`}
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
            style={{ cursor: "pointer" }}
          >
            <rect
              x={pt.x - plotW / points.length / 2}
              y={pad.top}
              width={plotW / points.length}
              height={plotH + 24}
              fill="transparent"
            />
            {hoveredIdx === idx && (
              <line
                x1={pt.x}
                x2={pt.x}
                y1={pad.top}
                y2={pad.top + plotH}
                stroke="#5b46f6"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
            )}
            <circle
              cx={pt.x}
              cy={pt.y}
              r={hoveredIdx === idx ? 5.5 : 3.8}
              fill={hoveredIdx === idx ? "#10b981" : "#ffffff"}
              stroke="#5b46f6"
              strokeWidth="2.4"
            />
            <text
              x={pt.x}
              y={height - 10}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight={hoveredIdx === idx ? "700" : "500"}
              fill={hoveredIdx === idx ? "#0f172a" : "#64748b"}
            >
              {pt.shortLabel}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function TechStackDonutChart({ employees = [] }) {
  const [activeIdx, setActiveIdx] = useState(null);

  const slices = useMemo(() => {
    const counts = new Map();
    for (const emp of employees) {
      const tokens = String(emp.stack || "General")
        .split(/[,/|]+/)
        .map((t) => t.trim())
        .filter(Boolean);
      const primary = tokens[0] || "General";
      counts.set(primary, (counts.get(primary) || 0) + 1);
    }

    const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const top = sorted.slice(0, 5);
    const restCount = sorted.slice(5).reduce((sum, [, c]) => sum + c, 0);
    if (restCount > 0) top.push(["Other", restCount]);

    const total = top.reduce((sum, [, c]) => sum + c, 0) || 1;
    return top.map(([label, count], idx) => ({
      label,
      count,
      pct: Math.round((count / total) * 100),
      color: CHART_COLORS[idx % CHART_COLORS.length],
    }));
  }, [employees]);

  const totalEmployees = employees.length;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const arcSlices = useMemo(() => {
    if (totalEmployees === 0) return [];
    let acc = 0;
    return slices.map((slice) => {
      const fraction = slice.count / totalEmployees;
      const dash = fraction * circumference;
      const gap = circumference - dash;
      const offset = -acc;
      acc += dash;
      return { ...slice, dash, gap, offset };
    });
  }, [slices, totalEmployees, circumference]);

  if (totalEmployees === 0) {
    return (
      <div className="empty-state" style={{ padding: "28px 12px" }}>
        No employees yet to map tech stacks.
      </div>
    );
  }

  return (
    <div className="donut-layout">
      <svg
        width="156"
        height="156"
        viewBox="0 0 156 156"
        role="img"
        aria-label="Employee tech stack distribution chart"
        style={{ flexShrink: 0 }}
      >
        <circle
          cx="78"
          cy="78"
          r={radius}
          fill="none"
          stroke="#f1f5f9"
          strokeWidth="18"
        />
        {arcSlices.map((slice, idx) => {
          const isActive = activeIdx === idx;

          return (
            <circle
              key={slice.label}
              cx="78"
              cy="78"
              r={radius}
              fill="none"
              stroke={slice.color}
              strokeWidth={isActive ? 22 : 18}
              strokeDasharray={`${Math.max(slice.dash - 2, 0)} ${slice.gap + 2}`}
              strokeDashoffset={slice.offset}
              transform="rotate(-90 78 78)"
              style={{
                cursor: "pointer",
                transition: "stroke-width 0.15s ease",
              }}
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
            />
          );
        })}
        <text
          x="78"
          y="74"
          textAnchor="middle"
          fontSize="22"
          fontWeight="800"
          fill="#0f172a"
        >
          {activeIdx !== null ? slices[activeIdx].count : totalEmployees}
        </text>
        <text
          x="78"
          y="92"
          textAnchor="middle"
          fontSize="11"
          fontWeight="600"
          fill="#64748b"
        >
          {activeIdx !== null ? slices[activeIdx].label : "Employees"}
        </text>
      </svg>

      <div className="legend-list">
        {slices.map((slice, idx) => (
          <div
            key={slice.label}
            className={`legend-item ${activeIdx === idx ? "active" : ""}`}
            onMouseEnter={() => setActiveIdx(idx)}
            onMouseLeave={() => setActiveIdx(null)}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                className="legend-dot"
                style={{ background: slice.color }}
              />
              <span style={{ fontWeight: 600 }}>{slice.label}</span>
            </div>
            <span className="tabular" style={{ color: "#475569", fontWeight: 700 }}>
              {slice.count} ({slice.pct}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PunctualityBarChart({ attendance = [] }) {
  const buckets = useMemo(() => {
    let early = 0;
    let onTime = 0;
    let late = 0;
    let unstamped = 0;

    for (const rec of attendance) {
      if (!rec.inTime) {
        unstamped += 1;
        continue;
      }
      const d = new Date(rec.inTime);
      if (Number.isNaN(d.getTime())) {
        unstamped += 1;
        continue;
      }
      const mins = d.getHours() * 60 + d.getMinutes();
      if (mins <= 9 * 60 + 30) early += 1;
      else if (mins <= 10 * 60) onTime += 1;
      else late += 1;
    }

    const total = attendance.length || 1;
    return [
      {
        label: "Early Check-In (≤ 9:30 AM)",
        count: early,
        pct: Math.round((early / total) * 100),
        color: "#10b981",
      },
      {
        label: "On-Time (9:31 – 10:00 AM)",
        count: onTime,
        pct: Math.round((onTime / total) * 100),
        color: "#5b46f6",
      },
      {
        label: "Late Arrival (> 10:00 AM)",
        count: late,
        pct: Math.round((late / total) * 100),
        color: "#f59e0b",
      },
      {
        label: "No In-Time Timestamp",
        count: unstamped,
        pct: Math.round((unstamped / total) * 100),
        color: "#94a3b8",
      },
    ];
  }, [attendance]);

  if (attendance.length === 0) {
    return (
      <div className="empty-state" style={{ padding: "28px 12px" }}>
        Mark attendance records to inspect check-in punctuality.
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {buckets.map((b) => (
        <div key={b.label}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 12.5,
              marginBottom: 5,
            }}
          >
            <span style={{ fontWeight: 600, color: "#334155" }}>{b.label}</span>
            <span className="tabular" style={{ fontWeight: 700, color: "#0f172a" }}>
              {b.count} logs · {b.pct}%
            </span>
          </div>
          <div
            style={{
              height: 8,
              borderRadius: 999,
              background: "#f1f5f9",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${b.pct}%`,
                height: "100%",
                background: b.color,
                borderRadius: 999,
                transition: "width 0.35s ease",
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PayrollBreakdownDonutChart({ breakdown }) {
  const [hoverIdx, setHoverIdx] = useState(null);

  if (!breakdown || Number(breakdown.grossSalary) <= 0) {
    return (
      <div className="empty-state" style={{ padding: "28px 12px" }}>
        Save a salary structure or run payroll to see the compensation split.
      </div>
    );
  }

  const net = Math.max(0, Number(breakdown.netSalary || 0));
  const absent = Math.max(0, Number(breakdown.absentDeduction || 0));
  const statutory =
    Math.max(0, Number(breakdown.pf || 0)) +
    Math.max(0, Number(breakdown.esi || 0));
  const total = Math.max(1, net + absent + statutory);

  const segments = [
    { label: "Net Take-Home", amount: net, color: "#10b981" },
    { label: "PF & ESI Statutory", amount: statutory, color: "#5b46f6" },
    { label: "Absent Deduction", amount: absent, color: "#ef4444" },
  ].filter((s) => s.amount > 0);

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const arcSegments = segments.reduce((acc, seg) => {
    const dash = (seg.amount / total) * circumference;
    const gap = circumference - dash;
    const prevSum = acc.reduce((sum, item) => sum + item.dash, 0);
    acc.push({ ...seg, dash, gap, offset: -prevSum });
    return acc;
  }, []);

  return (
    <div className="donut-layout">
      <svg
        width="164"
        height="164"
        viewBox="0 0 164 164"
        role="img"
        aria-label="Payroll earnings and deductions chart"
        style={{ flexShrink: 0 }}
      >
        <circle
          cx="82"
          cy="82"
          r={radius}
          fill="none"
          stroke="#f1f5f9"
          strokeWidth="18"
        />
        {arcSegments.map((seg, idx) => {
          return (
            <circle
              key={seg.label}
              cx="82"
              cy="82"
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={hoverIdx === idx ? 22 : 18}
              strokeDasharray={`${Math.max(seg.dash - 2, 0)} ${seg.gap + 2}`}
              strokeDashoffset={seg.offset}
              transform="rotate(-90 82 82)"
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{ cursor: "pointer", transition: "stroke-width 0.15s ease" }}
            />
          );
        })}
        <text
          x="82"
          y="76"
          textAnchor="middle"
          fontSize="16"
          fontWeight="800"
          fill="#0f172a"
        >
          {hoverIdx !== null
            ? formatCompactINR(segments[hoverIdx].amount)
            : formatCompactINR(net)}
        </text>
        <text
          x="82"
          y="94"
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="600"
          fill="#64748b"
        >
          {hoverIdx !== null ? segments[hoverIdx].label : "Net Salary"}
        </text>
      </svg>

      <div className="legend-list">
        {segments.map((seg, idx) => {
          const pct = Math.round((seg.amount / total) * 100);
          return (
            <div
              key={seg.label}
              className={`legend-item ${hoverIdx === idx ? "active" : ""}`}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="legend-dot" style={{ background: seg.color }} />
                <span style={{ fontWeight: 600 }}>{seg.label}</span>
              </div>
              <span className="tabular" style={{ fontWeight: 700 }}>
                {formatINR(seg.amount)} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PayrollTrendChart({ history = [] }) {
  const [hoverIdx, setHoverIdx] = useState(null);

  const sorted = useMemo(() => {
    return [...history]
      .sort((a, b) => a.year * 100 + a.month - (b.year * 100 + b.month))
      .slice(-8);
  }, [history]);

  if (sorted.length === 0) {
    return (
      <div className="empty-state" style={{ padding: "28px 12px" }}>
        No payroll runs recorded yet for this employee.
      </div>
    );
  }

  const width = 580;
  const height = 220;
  const pad = { top: 20, right: 16, bottom: 34, left: 52 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal = Math.max(
    ...sorted.map((p) => Number(p.grossSalary || 0)),
    1000,
  );
  const groupW = plotW / sorted.length;
  const barW = Math.min(26, Math.max(12, groupW * 0.28));

  const hovered = hoverIdx !== null ? sorted[hoverIdx] : null;
  const yTicks = [0, maxVal / 2, maxVal];

  return (
    <div className="chart-wrap">
      {hovered && (
        <div
          className="chart-tooltip"
          style={{
            left: `${((pad.left + (hoverIdx + 0.5) * groupW) / width) * 100}%`,
            top: "14%",
          }}
        >
          <div style={{ fontWeight: 700 }}>
            {MONTH_NAMES[(hovered.month || 1) - 1]} {hovered.year}
          </div>
          <div>Gross: {formatINR(hovered.grossSalary)}</div>
          <div style={{ color: "#6ee7b7" }}>
            Net: {formatINR(hovered.netSalary)}
          </div>
          <div style={{ color: "#fca5a5" }}>
            Deductions:{" "}
            {formatINR(
              Number(hovered.absentDeduction || 0) +
                Number(hovered.pf || 0) +
                Number(hovered.esi || 0),
            )}
          </div>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: "100%", height: "auto", display: "block" }}
        role="img"
        aria-label="Monthly payroll gross versus net salary chart"
      >
        {yTicks.map((val, i) => {
          const y = pad.top + plotH - (val / maxVal) * plotH;
          return (
            <g key={i}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="#e6e9f2"
                strokeDasharray="3 4"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10.5"
                fill="#64748b"
              >
                {formatCompactINR(val)}
              </text>
            </g>
          );
        })}

        {sorted.map((item, idx) => {
          const cx = pad.left + (idx + 0.5) * groupW;
          const grossH = (Number(item.grossSalary || 0) / maxVal) * plotH;
          const netH = (Number(item.netSalary || 0) / maxVal) * plotH;
          const label = `${MONTH_NAMES[(item.month || 1) - 1].slice(0, 3)} ${String(item.year).slice(-2)}`;

          return (
            <g
              key={item.id ?? `${item.year}-${item.month}`}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{ cursor: "pointer" }}
            >
              <rect
                x={cx - groupW / 2 + 2}
                y={pad.top}
                width={groupW - 4}
                height={plotH + 22}
                fill={
                  hoverIdx === idx ? "rgba(91, 70, 246, 0.05)" : "transparent"
                }
                rx="8"
              />
              <rect
                x={cx - barW - 2}
                y={pad.top + plotH - grossH}
                width={barW}
                height={Math.max(grossH, 2)}
                rx="5"
                fill="#c7d2fe"
              />
              <rect
                x={cx + 2}
                y={pad.top + plotH - netH}
                width={barW}
                height={Math.max(netH, 2)}
                rx="5"
                fill="#5b46f6"
              />
              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight={hoverIdx === idx ? "700" : "500"}
                fill="#475569"
              >
                {label}
              </text>
            </g>
          );
        })}
      </svg>

      <div
        style={{
          display: "flex",
          gap: 16,
          justifyContent: "flex-end",
          fontSize: 12,
          color: "#64748b",
          marginTop: 4,
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <span className="legend-dot" style={{ background: "#c7d2fe" }} />
          Gross Salary
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <span className="legend-dot" style={{ background: "#5b46f6" }} />
          Net Payable
        </span>
      </div>
    </div>
  );
}

export function MonthlyHeatmapCalendar({
  year,
  month,
  records = [],
  onSelectDate,
}) {
  const [todayIso] = useState(() => formatLocalDate(new Date()));

  const byDate = useMemo(() => {
    const map = new Map();
    for (const r of records) {
      if (r.attendancedate) {
        map.set(r.attendancedate, r);
      }
    }
    return map;
  }, [records]);

  const firstDay = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const mondayFirstOffset = (firstDay.getDay() + 6) % 7;

  const cells = [];
  for (let i = 0; i < mondayFirstOffset; i++) {
    cells.push({ empty: true, key: `empty-${i}` });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const rec = byDate.get(iso);
    let tone = "";
    if (rec) {
      const comment = String(rec.comment || "Present").toLowerCase();
      if (comment.includes("wfh") || comment.includes("remote")) tone = "wfh";
      else if (comment.includes("half")) tone = "half";
      else tone = "present";
    }
    cells.push({
      empty: false,
      day,
      iso,
      rec,
      tone,
      isToday: iso === todayIso,
      key: iso,
    });
  }

  const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  return (
    <div>
      <div className="heatmap-grid" style={{ marginBottom: 4 }}>
        {weekdays.map((wd) => (
          <div key={wd} className="heatmap-weekday">
            {wd}
          </div>
        ))}
      </div>
      <div className="heatmap-grid">
        {cells.map((cell) => {
          if (cell.empty) {
            return <div key={cell.key} className="heatmap-cell empty" />;
          }
          const title = cell.rec
            ? `${formatDisplayDate(cell.iso)} · ${cell.rec.comment || "Present"} (${formatDisplayTime(cell.rec.inTime)} – ${formatDisplayTime(cell.rec.outTime)})`
            : `${formatDisplayDate(cell.iso)} · Click to mark attendance`;

          return (
            <button
              type="button"
              key={cell.key}
              title={title}
              className={`heatmap-cell ${cell.tone} ${cell.isToday ? "today" : ""}`}
              onClick={() => onSelectDate?.(cell.iso, cell.rec)}
              style={{ textAlign: "left", fontFamily: "inherit" }}
            >
              <span className="heatmap-day tabular">{cell.day}</span>
              <span className="heatmap-tag">
                {cell.rec ? cell.rec.comment || "Present" : ""}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
