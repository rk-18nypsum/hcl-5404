import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  computeDurationHours,
  formatCompactINR,
  formatDisplayDate,
  formatDisplayTime,
  formatINR,
  formatLocalDate,
  formatLocalDateTime,
  hrmsApi,
} from "../api/hrmsApi";
import {
  AttendanceTrendChart,
  PunctualityBarChart,
  TechStackDonutChart,
} from "../components/Charts";
import {
  IconAttendance,
  IconCheck,
  IconEmployees,
  IconGateway,
  IconPayroll,
} from "../components/Icons";

export function OverviewPage({
  employees,
  attendance,
  selectedEmployee,
  health,
  routeMode,
  previewMode,
  onMarkQuickAttendance,
  previewStructures,
  previewHistories,
}) {
  const [liveInsights, setLiveInsights] = useState({
    monthlySummary: null,
    empStructure: null,
    empHistory: [],
  });
  const [marking, setMarking] = useState(false);

  const [{ todayIso, currentMonth, currentYear }] = useState(() => {
    const now = new Date();
    return {
      todayIso: formatLocalDate(now),
      currentMonth: now.getMonth() + 1,
      currentYear: now.getFullYear(),
    };
  });

  const todayLogs = useMemo(
    () => attendance.filter((a) => a.attendancedate === todayIso),
    [attendance, todayIso],
  );

  const todayUniquePresent = useMemo(() => {
    const ids = new Set(
      todayLogs.map((a) => a.employee?.empId ?? a.attendanceId),
    );
    return ids.size;
  }, [todayLogs]);

  const attendanceRate =
    employees.length > 0
      ? Math.round((todayUniquePresent / employees.length) * 100)
      : 0;

  const recentLogs = useMemo(() => {
    return [...attendance]
      .sort((a, b) => {
        const dCmp = String(b.attendancedate || "").localeCompare(
          String(a.attendancedate || ""),
        );
        if (dCmp !== 0) return dCmp;
        return Number(b.attendanceId || 0) - Number(a.attendanceId || 0);
      })
      .slice(0, 6);
  }, [attendance]);

  const selectedId = selectedEmployee?.empId;

  useEffect(() => {
    let cancelled = false;
    if (!selectedId || previewMode) {
      return () => {
        cancelled = true;
      };
    }

    async function loadSelectedInsights() {
      const [mRes, sRes, hRes] = await Promise.allSettled([
        hrmsApi.getMonthlyAttendance(selectedId, currentMonth, currentYear),
        hrmsApi.getSalaryStructure(selectedId),
        hrmsApi.getPayrollHistory(selectedId),
      ]);
      if (cancelled) return;
      setLiveInsights({
        monthlySummary: mRes.status === "fulfilled" ? mRes.value : null,
        empStructure: sRes.status === "fulfilled" ? sRes.value : null,
        empHistory:
          hRes.status === "fulfilled" && Array.isArray(hRes.value)
            ? hRes.value
            : [],
      });
    }

    loadSelectedInsights();
    return () => {
      cancelled = true;
    };
  }, [selectedId, previewMode, currentMonth, currentYear]);

  const previewInsights = useMemo(() => {
    if (!previewMode || !selectedId) {
      return { monthlySummary: null, empStructure: null, empHistory: [] };
    }
    const presentDays = new Set(
      attendance
        .filter((a) => {
          if (Number(a.employee?.empId) !== Number(selectedId)) return false;
          const [y, m] = String(a.attendancedate || "").split("-");
          return Number(y) === currentYear && Number(m) === currentMonth;
        })
        .map((a) => a.attendancedate),
    ).size;

    return {
      monthlySummary: {
        empId: selectedId,
        empName: selectedEmployee?.empName || "",
        designation: selectedEmployee?.designation || "",
        month: currentMonth,
        year: currentYear,
        presentDays,
      },
      empStructure: previewStructures[selectedId] || null,
      empHistory: previewHistories[selectedId] || [],
    };
  }, [
    previewMode,
    selectedId,
    selectedEmployee,
    attendance,
    currentMonth,
    currentYear,
    previewStructures,
    previewHistories,
  ]);

  const { monthlySummary, empStructure, empHistory } = previewMode
    ? previewInsights
    : selectedId
      ? liveInsights
      : { monthlySummary: null, empStructure: null, empHistory: [] };

  const latestPayroll = useMemo(() => {
    if (!empHistory || empHistory.length === 0) return null;
    return [...empHistory].sort(
      (a, b) => b.year * 100 + b.month - (a.year * 100 + a.month),
    )[0];
  }, [empHistory]);

  const structureGross = empStructure
    ? Number(empStructure.basicSalary || 0) +
      Number(empStructure.hra || 0) +
      Number(empStructure.otherAllowance || 0)
    : null;

  async function handleQuickPunch(commentLabel) {
    if (!selectedId) return;
    setMarking(true);
    try {
      await onMarkQuickAttendance({
        employee: { empId: Number(selectedId) },
        attendancedate: todayIso,
        inTime: formatLocalDateTime(new Date()),
        outTime: null,
        comment: commentLabel,
      });
    } finally {
      setMarking(false);
    }
  }

  return (
    <>
      {/* KPI Cards */}
      <section className="kpi-grid" aria-label="Key workforce metrics">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total Workforce</span>
            <span className="card-icon indigo" style={{ width: 30, height: 30 }}>
              <IconEmployees size={16} />
            </span>
          </div>
          <div className="kpi-value tabular">{employees.length}</div>
          <div className="kpi-foot">
            <span className="pill pill-indigo">hrmsDatabase</span>
            <span>
              {new Set(employees.map((e) => e.designation).filter(Boolean)).size}{" "}
              roles active
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Checked In Today</span>
            <span className="card-icon emerald" style={{ width: 30, height: 30 }}>
              <IconAttendance size={16} />
            </span>
          </div>
          <div className="kpi-value tabular">
            {todayUniquePresent}
            <span style={{ fontSize: 15, fontWeight: 600, color: "#64748b" }}>
              {" "}
              / {employees.length}
            </span>
          </div>
          <div className="kpi-foot">
            <span className="pill pill-emerald tabular">{attendanceRate}%</span>
            <span>{todayLogs.length} punches on {formatDisplayDate(todayIso)}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">
              {selectedEmployee
                ? `EMP #${selectedEmployee.empId} Net Pay`
                : "Latest Payroll"}
            </span>
            <span className="card-icon sky" style={{ width: 30, height: 30 }}>
              <IconPayroll size={16} />
            </span>
          </div>
          <div className="kpi-value tabular">
            {latestPayroll
              ? formatCompactINR(latestPayroll.netSalary)
              : structureGross
                ? formatCompactINR(structureGross)
                : "Not Set"}
          </div>
          <div className="kpi-foot">
            <span className="pill pill-slate">payroll-service</span>
            <span>
              {latestPayroll
                ? `Last run ${latestPayroll.month}/${latestPayroll.year}`
                : structureGross
                  ? "Base gross configured"
                  : "Set structure in Payroll"}
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Microservice Mesh</span>
            <span className="card-icon amber" style={{ width: 30, height: 30 }}>
              <IconGateway size={16} />
            </span>
          </div>
          <div className="kpi-value" style={{ fontSize: 20 }}>
            {previewMode
              ? "Preview"
              : health.employeeOk && health.payrollOk
                ? "All Healthy"
                : health.employeeOk || health.payrollOk
                  ? "Partial"
                  : "Offline"}
          </div>
          <div className="kpi-foot">
            <span
              className={`pill ${health.employeeOk ? "pill-emerald" : "pill-slate"}`}
            >
              DB :8081
            </span>
            <span
              className={`pill ${health.payrollOk ? "pill-emerald" : "pill-slate"}`}
            >
              Pay :8082
            </span>
            <span className="pill pill-indigo">
              {routeMode === "gateway" ? "GW :8080" : "Direct"}
            </span>
          </div>
        </div>
      </section>

      {/* Main Analytics + Selected Employee Quick Action */}
      <section className="grid-12">
        <div className="card col-span-7">
          <div className="card-head">
            <div>
              <h2 className="card-title">10-Day Attendance Pulse</h2>
              <p className="card-desc">
                Daily check-ins and average shift hours aggregated from{" "}
                <span className="mono">/v1/user/attendance/getall</span>
              </p>
            </div>
            <Link to="/attendance" className="btn btn-outline btn-sm">
              Open Logs
            </Link>
          </div>
          <AttendanceTrendChart attendance={attendance} employees={employees} />
        </div>

        <div className="card col-span-5">
          <div className="card-head">
            <div>
              <h2 className="card-title">
                {selectedEmployee
                  ? `${selectedEmployee.empName}`
                  : "Select an Employee"}
              </h2>
              <p className="card-desc">
                {selectedEmployee
                  ? `EMP #${selectedEmployee.empId} · ${selectedEmployee.designation}`
                  : "Pick an employee from the header selector"}
              </p>
            </div>
            {selectedEmployee && (
              <span className="pill pill-emerald">Active</span>
            )}
          </div>

          {selectedEmployee ? (
            <>
              <div className="metric-tiles" style={{ marginBottom: 14 }}>
                <div className="metric-tile">
                  <div className="metric-tile-label">Month Present</div>
                  <div className="metric-tile-value positive tabular">
                    {monthlySummary ? `${monthlySummary.presentDays} days` : "—"}
                  </div>
                </div>
                <div className="metric-tile">
                  <div className="metric-tile-label">Gross Structure</div>
                  <div className="metric-tile-value tabular">
                    {structureGross !== null ? formatINR(structureGross) : "Not set"}
                  </div>
                </div>
                <div className="metric-tile">
                  <div className="metric-tile-label">Payslips Issued</div>
                  <div className="metric-tile-value tabular">
                    {empHistory.length}
                  </div>
                </div>
              </div>

              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid #e6e9f2",
                  borderRadius: 12,
                  padding: 14,
                }}
              >
                <div
                  style={{
                    fontSize: 12.5,
                    fontWeight: 700,
                    marginBottom: 8,
                    color: "#334155",
                  }}
                >
                  Quick Today Check-In ({formatDisplayDate(todayIso)})
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={marking}
                    onClick={() => handleQuickPunch("Present")}
                  >
                    <IconCheck size={14} />
                    {marking ? "Saving..." : "Punch Present"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={marking}
                    onClick={() => handleQuickPunch("WFH")}
                  >
                    Mark WFH
                  </button>
                  <Link to="/payroll" className="btn btn-outline btn-sm">
                    Run Payroll →
                  </Link>
                </div>
              </div>
            </>
          ) : (
            <div className="empty-state">
              Add an employee in Staff Directory to unlock quick attendance and
              payroll telemetry.
            </div>
          )}
        </div>
      </section>

      {/* Secondary Charts */}
      <section className="grid-12">
        <div className="card col-span-6">
          <div className="card-head">
            <div>
              <h2 className="card-title">Engineering Stack Breakdown</h2>
              <p className="card-desc">
                Primary skill distribution across registered staff
              </p>
            </div>
            <Link to="/employees" className="btn btn-ghost btn-sm">
              View Staff
            </Link>
          </div>
          <TechStackDonutChart employees={employees} />
        </div>

        <div className="card col-span-6">
          <div className="card-head">
            <div>
              <h2 className="card-title">Check-In Punctuality Distribution</h2>
              <p className="card-desc">
                Arrival windows computed from attendance <span className="mono">inTime</span>
              </p>
            </div>
          </div>
          <PunctualityBarChart attendance={attendance} />
        </div>
      </section>

      {/* Recent Attendance Activity */}
      <section className="card card-flush">
        <div className="card-head card-head-flush">
          <div>
            <h2 className="card-title">Recent Attendance Feed</h2>
            <p className="card-desc">
              Latest check-ins across all employees from <span className="mono">hrmsDatabase</span>
            </p>
          </div>
          <Link to="/attendance" className="btn btn-outline btn-sm">
            Manage All ({attendance.length})
          </Link>
        </div>

        <div className="table-wrap">
          {recentLogs.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">No attendance logs recorded</div>
              <p style={{ margin: 0 }}>
                Use Quick Check-In above or visit Attendance to record a punch.
              </p>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Log ID</th>
                  <th>Employee</th>
                  <th>Date</th>
                  <th>In Time</th>
                  <th>Out Time</th>
                  <th>Hours</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentLogs.map((rec) => {
                  const hours = computeDurationHours(rec.inTime, rec.outTime);
                  return (
                    <tr key={rec.attendanceId}>
                      <td className="mono tabular" style={{ fontWeight: 700 }}>
                        #{rec.attendanceId}
                      </td>
                      <td>
                        <div style={{ fontWeight: 700 }}>
                          {rec.employee?.empName || "Unknown"}
                        </div>
                        <div style={{ fontSize: 12, color: "#64748b" }}>
                          EMP #{rec.employee?.empId}
                        </div>
                      </td>
                      <td className="tabular">
                        {formatDisplayDate(rec.attendancedate)}
                      </td>
                      <td className="tabular">{formatDisplayTime(rec.inTime)}</td>
                      <td className="tabular">
                        {formatDisplayTime(rec.outTime)}
                      </td>
                      <td className="tabular">
                        {hours !== null ? `${hours}h` : "—"}
                      </td>
                      <td>
                        <span
                          className={`pill ${
                            String(rec.comment || "")
                              .toLowerCase()
                              .includes("wfh")
                              ? "pill-indigo"
                              : String(rec.comment || "")
                                    .toLowerCase()
                                    .includes("half")
                                ? "pill-amber"
                                : "pill-emerald"
                          }`}
                        >
                          {rec.comment || "Present"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </>
  );
}
