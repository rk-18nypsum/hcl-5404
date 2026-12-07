import { useCallback, useEffect, useMemo, useState } from "react";
import {
  computePayrollPreview,
  formatDisplayDate,
  formatDisplayTime,
  formatINR,
  formatMonthYear,
  hrmsApi,
  MONTH_NAMES,
} from "../api/hrmsApi";
import {
  PayrollBreakdownDonutChart,
  PayrollTrendChart,
} from "../components/Charts";
import {
  IconDownload,
  IconFileText,
  IconRefresh,
  IconRupee,
  IconSpark,
} from "../components/Icons";
import { Modal } from "../components/Modal";

export function PayrollPage({
  employees,
  attendance,
  selectedEmpId,
  selectedEmployee,
  previewMode,
  previewStructures,
  previewHistories,
  onSavePreviewStructure,
  onSavePreviewPayroll,
  onNotify,
}) {
  const [empIdInput, setEmpIdInput] = useState(() => selectedEmpId || "115");

  // Left card: Salary Structure state
  const [structureForm, setStructureForm] = useState(() => {
    const idNum = Number(selectedEmpId || "115");
    const initial = previewMode ? previewStructures[idNum] : null;
    return {
      basicSalary: String(initial?.basicSalary ?? "65000"),
      hra: String(initial?.hra ?? "2300"),
      otherAllowance: String(initial?.otherAllowance ?? "0"),
      pf: String(initial?.pf ?? "0"),
      esi: String(initial?.esi ?? "0"),
    };
  });
  const [loadedStructure, setLoadedStructure] = useState(null);
  const [structureFeedback, setStructureFeedback] = useState(null);
  const [showStructureJson, setShowStructureJson] = useState(false);
  const [savingStructure, setSavingStructure] = useState(false);
  const [loadingStructure, setLoadingStructure] = useState(false);

  // Right card: Calculate Payroll state
  const [calcMode, setCalcMode] = useState("auto"); // "auto" | "manual"
  const [month, setMonth] = useState(() => new Date().getMonth() + 1);
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [totalWorkingDays, setTotalWorkingDays] = useState("25");
  const [presentDaysInput, setPresentDaysInput] = useState("22");
  const [calculating, setCalculating] = useState(false);
  const [calcFeedback, setCalcFeedback] = useState(null);
  const [showCalcJson, setShowCalcJson] = useState(false);

  // History & Payslip Modal
  const [liveHistory, setLiveHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [activePayslip, setActivePayslip] = useState(null);

  const loadEmployeePayrollData = useCallback(async (targetEmpId) => {
    const idNum = Number(targetEmpId);
    if (!idNum || previewMode) return;

    setLoadingStructure(true);
    setLoadingHistory(true);

    const [structRes, histRes] = await Promise.allSettled([
      hrmsApi.getSalaryStructure(idNum),
      hrmsApi.getPayrollHistory(idNum),
    ]);

    if (structRes.status === "fulfilled" && structRes.value) {
      const s = structRes.value;
      setLoadedStructure(s);
      setStructureForm({
        basicSalary: String(s.basicSalary ?? 0),
        hra: String(s.hra ?? 0),
        otherAllowance: String(s.otherAllowance ?? 0),
        pf: String(s.pf ?? 0),
        esi: String(s.esi ?? 0),
      });
    } else {
      setLoadedStructure(null);
    }

    if (histRes.status === "fulfilled" && Array.isArray(histRes.value)) {
      setLiveHistory(histRes.value);
    } else {
      setLiveHistory([]);
    }

    setLoadingStructure(false);
    setLoadingHistory(false);
  }, [previewMode]);

  useEffect(() => {
    let cancelled = false;
    const idNum = Number(empIdInput);
    if (!idNum || previewMode) {
      return () => {
        cancelled = true;
      };
    }

    async function fetchInitial() {
      const [structRes, histRes] = await Promise.allSettled([
        hrmsApi.getSalaryStructure(idNum),
        hrmsApi.getPayrollHistory(idNum),
      ]);
      if (cancelled) return;

      if (structRes.status === "fulfilled" && structRes.value) {
        const s = structRes.value;
        setLoadedStructure(s);
        setStructureForm({
          basicSalary: String(s.basicSalary ?? 0),
          hra: String(s.hra ?? 0),
          otherAllowance: String(s.otherAllowance ?? 0),
          pf: String(s.pf ?? 0),
          esi: String(s.esi ?? 0),
        });
      } else {
        setLoadedStructure(null);
      }

      if (histRes.status === "fulfilled" && Array.isArray(histRes.value)) {
        setLiveHistory(histRes.value);
      } else {
        setLiveHistory([]);
      }
    }

    fetchInitial();
    return () => {
      cancelled = true;
    };
  }, [empIdInput, previewMode]);

  const activeStructure = previewMode
    ? previewStructures[Number(empIdInput)] || null
    : loadedStructure;

  const history = useMemo(() => {
    if (previewMode) {
      return previewHistories[Number(empIdInput)] || [];
    }
    return liveHistory;
  }, [previewMode, previewHistories, empIdInput, liveHistory]);

  // Live preview of current structure inputs
  const liveComposition = useMemo(() => {
    const basic = Number(structureForm.basicSalary || 0);
    const hra = Number(structureForm.hra || 0);
    const other = Number(structureForm.otherAllowance || 0);
    const pf = Number(structureForm.pf || 0);
    const esi = Number(structureForm.esi || 0);
    const gross = basic + hra + other;
    const baseNet = Math.max(0, gross - pf - esi);
    return { basic, hra, other, pf, esi, gross, baseNet };
  }, [structureForm]);

  const sortedHistory = useMemo(() => {
    return [...history].sort(
      (a, b) => b.year * 100 + b.month - (a.year * 100 + a.month),
    );
  }, [history]);

  const chartBreakdown = useMemo(() => {
    if (calcFeedback?.ok && calcFeedback.data) {
      return calcFeedback.data;
    }
    if (sortedHistory.length > 0) {
      return sortedHistory[0];
    }
    const source = activeStructure || {
      basicSalary: structureForm.basicSalary,
      hra: structureForm.hra,
      otherAllowance: structureForm.otherAllowance,
      pf: structureForm.pf,
      esi: structureForm.esi,
    };
    const wDays = Number(totalWorkingDays || 25);
    const pDays = calcMode === "manual" ? Number(presentDaysInput || wDays) : wDays;
    return computePayrollPreview(source, wDays, pDays);
  }, [
    calcFeedback,
    sortedHistory,
    activeStructure,
    structureForm,
    totalWorkingDays,
    presentDaysInput,
    calcMode,
  ]);

  async function handleFetchStructure() {
    if (!empIdInput) return;
    setLoadingStructure(true);
    setStructureFeedback(null);
    try {
      if (previewMode) {
        const s = previewStructures[Number(empIdInput)];
        if (!s) throw new Error("Salary structure not found");
        setLoadedStructure(s);
        setStructureForm({
          basicSalary: String(s.basicSalary ?? 0),
          hra: String(s.hra ?? 0),
          otherAllowance: String(s.otherAllowance ?? 0),
          pf: String(s.pf ?? 0),
          esi: String(s.esi ?? 0),
        });
        setStructureFeedback({
          ok: true,
          title: "Loaded existing salary structure",
          data: s,
        });
      } else {
        const s = await hrmsApi.getSalaryStructure(Number(empIdInput));
        setLoadedStructure(s);
        setStructureForm({
          basicSalary: String(s.basicSalary ?? 0),
          hra: String(s.hra ?? 0),
          otherAllowance: String(s.otherAllowance ?? 0),
          pf: String(s.pf ?? 0),
          esi: String(s.esi ?? 0),
        });
        setStructureFeedback({
          ok: true,
          title: "Loaded existing salary structure",
          data: s,
        });
      }
    } catch (err) {
      setLoadedStructure(null);
      setStructureFeedback({
        ok: false,
        title: "No salary structure found",
        error: err.message,
      });
    } finally {
      setLoadingStructure(false);
    }
  }

  async function handleSaveStructure(e) {
    e.preventDefault();
    if (!empIdInput) {
      onNotify("error", "Missing Employee ID", "Enter a valid Employee ID.");
      return;
    }
    setSavingStructure(true);
    setStructureFeedback(null);
    try {
      const payload = {
        employeeId: Number(empIdInput),
        basicSalary: Number(structureForm.basicSalary || 0),
        hra: Number(structureForm.hra || 0),
        otherAllowance: Number(structureForm.otherAllowance || 0),
        pf: Number(structureForm.pf || 0),
        esi: Number(structureForm.esi || 0),
      };

      let saved;
      if (previewMode) {
        saved = onSavePreviewStructure(payload);
      } else {
        saved = await hrmsApi.addSalaryStructure(payload);
      }

      setLoadedStructure(saved);
      setStructureFeedback({
        ok: true,
        title: "Salary structure saved",
        data: saved,
      });
      onNotify(
        "success",
        "Salary Structure Saved",
        `Configured for EMP #${payload.employeeId}`,
      );
    } catch (err) {
      setStructureFeedback({
        ok: false,
        title: "Could not save salary structure",
        error: err.message,
      });
      if (err.message.toLowerCase().includes("already exists")) {
        loadEmployeePayrollData(empIdInput);
      }
      onNotify("error", "Salary Structure Error", err.message);
    } finally {
      setSavingStructure(false);
    }
  }

  async function handlePullAttendanceDays() {
    if (!empIdInput) return;
    try {
      if (previewMode) {
        const count = new Set(
          attendance
            .filter((r) => {
              if (Number(r.employee?.empId) !== Number(empIdInput)) return false;
              const [y, m] = String(r.attendancedate || "").split("-");
              return Number(y) === Number(year) && Number(m) === Number(month);
            })
            .map((r) => r.attendancedate),
        ).size;
        setPresentDaysInput(String(count));
        onNotify(
          "info",
          "Synced Attendance",
          `Found ${count} present days for ${formatMonthYear(month, year)}`,
        );
      } else {
        const dto = await hrmsApi.getMonthlyAttendance(
          Number(empIdInput),
          Number(month),
          Number(year),
        );
        setPresentDaysInput(String(dto.presentDays));
        onNotify(
          "info",
          "Synced Attendance",
          `${dto.empName}: ${dto.presentDays} present days in ${formatMonthYear(month, year)}`,
        );
      }
    } catch (err) {
      onNotify("error", "Attendance Sync Failed", err.message);
    }
  }

  async function handleCalculatePayroll(e) {
    e.preventDefault();
    if (!empIdInput) {
      onNotify("error", "Missing Employee ID", "Enter an Employee ID first.");
      return;
    }
    setCalculating(true);
    setCalcFeedback(null);

    try {
      let payrollRecord;
      if (previewMode) {
        const idNum = Number(empIdInput);
        const struct = previewStructures[idNum];
        if (!struct) {
          throw new Error("Salary structure not found");
        }
        const existing = (previewHistories[idNum] || []).find(
          (p) => Number(p.month) === Number(month) && Number(p.year) === Number(year),
        );
        if (existing) {
          throw new Error("Payroll already calculated for this month");
        }

        let presentDays = Number(presentDaysInput || 0);
        if (calcMode === "auto") {
          presentDays = new Set(
            attendance
              .filter((r) => {
                if (Number(r.employee?.empId) !== idNum) return false;
                const [y, m] = String(r.attendancedate || "").split("-");
                return Number(y) === Number(year) && Number(m) === Number(month);
              })
              .map((r) => r.attendancedate),
          ).size;
        }
        const working = Number(totalWorkingDays || 0);
        if (working <= 0 || presentDays < 0 || presentDays > working) {
          throw new Error("Invalid attendance details");
        }
        const previewCalc = computePayrollPreview(struct, working, presentDays);
        payrollRecord = onSavePreviewPayroll({
          employeeId: idNum,
          month: Number(month),
          year: Number(year),
          totalWorkingDays: working,
          presentDays,
          absentDays: previewCalc.absentDays,
          grossSalary: previewCalc.grossSalary,
          absentDeduction: previewCalc.absentDeduction,
          pf: previewCalc.pf,
          esi: previewCalc.esi,
          netSalary: previewCalc.netSalary,
        });
      } else if (calcMode === "auto") {
        payrollRecord = await hrmsApi.calculatePayrollFromAttendance({
          empId: Number(empIdInput),
          month: Number(month),
          year: Number(year),
          totalWorkingDays: Number(totalWorkingDays),
        });
      } else {
        payrollRecord = await hrmsApi.calculatePayrollManual({
          employeeId: Number(empIdInput),
          month: Number(month),
          year: Number(year),
          totalWorkingDays: Number(totalWorkingDays),
          presentDays: Number(presentDaysInput),
        });
      }

      setCalcFeedback({
        ok: true,
        title: "Payroll calculated and saved",
        data: payrollRecord,
      });
      await loadEmployeePayrollData(empIdInput);
      onNotify(
        "success",
        "Payroll Processed",
        `Net Payable ${formatINR(payrollRecord.netSalary)} for ${formatMonthYear(payrollRecord.month, payrollRecord.year)}`,
      );
    } catch (err) {
      setCalcFeedback({
        ok: false,
        title: "Payroll calculation failed",
        error: err.message,
      });
      onNotify("error", "Payroll Error", err.message);
    } finally {
      setCalculating(false);
    }
  }

  function handleExportHistoryCsv() {
    const headers = [
      "PayrollId",
      "EmployeeId",
      "Month",
      "Year",
      "WorkingDays",
      "PresentDays",
      "AbsentDays",
      "GrossSalary",
      "AbsentDeduction",
      "PF",
      "ESI",
      "NetSalary",
      "CalculatedAt",
    ];
    const rows = sortedHistory.map((p) => [
      p.id,
      p.employeeId,
      p.month,
      p.year,
      p.totalWorkingDays,
      p.presentDays,
      p.absentDays,
      p.grossSalary,
      p.absentDeduction,
      p.pf,
      p.esi,
      p.netSalary,
      p.calculatedAt ?? "",
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `payroll-history-emp-${empIdInput}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const matchedEmp =
    employees.find((e) => Number(e.empId) === Number(empIdInput)) ||
    selectedEmployee;

  return (
    <>
      {/* Top 2-Column Workspace (Reference-inspired, upgraded with live visuals) */}
      <section className="grid-2">
        {/* Left Card: Salary Structure */}
        <div className="card">
          <div className="card-head">
            <div className="card-title-row">
              <span className="card-icon amber">
                <IconRupee size={17} />
              </span>
              <div>
                <h2 className="card-title">Salary structure</h2>
                <p className="card-desc">
                  Create a structure for an employee. One structure per employee.
                </p>
              </div>
            </div>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleFetchStructure}
                disabled={loadingStructure}
                title="GET /api/payroll/structure/{employeeId}"
              >
                {loadingStructure ? "Loading..." : "Load Saved"}
              </button>
              <span className="method-badge">POST</span>
            </div>
          </div>

          <form onSubmit={handleSaveStructure}>
            <div className="form-grid">
              <div className="field full">
                <label htmlFor="sal-emp-id">Employee ID</label>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    id="sal-emp-id"
                    type="number"
                    className="input tabular"
                    value={empIdInput}
                    onChange={(e) => setEmpIdInput(e.target.value)}
                    placeholder="e.g. 115"
                    required
                  />
                  {matchedEmp && (
                    <span
                      className="pill pill-indigo"
                      style={{ alignSelf: "center" }}
                    >
                      {matchedEmp.empName}
                    </span>
                  )}
                </div>
              </div>

              <div className="field">
                <label htmlFor="sal-basic">Basic salary (₹)</label>
                <input
                  id="sal-basic"
                  type="number"
                  min="0"
                  step="0.01"
                  className="input tabular"
                  value={structureForm.basicSalary}
                  onChange={(e) =>
                    setStructureForm({
                      ...structureForm,
                      basicSalary: e.target.value,
                    })
                  }
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="sal-hra">HRA (₹)</label>
                <input
                  id="sal-hra"
                  type="number"
                  min="0"
                  step="0.01"
                  className="input tabular"
                  value={structureForm.hra}
                  onChange={(e) =>
                    setStructureForm({ ...structureForm, hra: e.target.value })
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="sal-allowance">Other allowance (₹)</label>
                <input
                  id="sal-allowance"
                  type="number"
                  min="0"
                  step="0.01"
                  className="input tabular"
                  value={structureForm.otherAllowance}
                  onChange={(e) =>
                    setStructureForm({
                      ...structureForm,
                      otherAllowance: e.target.value,
                    })
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="sal-pf">PF (₹)</label>
                <input
                  id="sal-pf"
                  type="number"
                  min="0"
                  step="0.01"
                  className="input tabular"
                  value={structureForm.pf}
                  onChange={(e) =>
                    setStructureForm({ ...structureForm, pf: e.target.value })
                  }
                />
              </div>

              <div className="field full">
                <label htmlFor="sal-esi">ESI (₹)</label>
                <input
                  id="sal-esi"
                  type="number"
                  min="0"
                  step="0.01"
                  className="input tabular"
                  value={structureForm.esi}
                  onChange={(e) =>
                    setStructureForm({ ...structureForm, esi: e.target.value })
                  }
                />
              </div>
            </div>

            {/* Live Salary Composition Bar */}
            <div
              style={{
                marginTop: 14,
                padding: "12px 14px",
                borderRadius: 12,
                background: "#f8fafc",
                border: "1px solid #e6e9f2",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                <span style={{ color: "#475569" }}>
                  Gross Base: {formatINR(liveComposition.gross)}
                </span>
                <span style={{ color: "#047857" }}>
                  Full-Month Net: {formatINR(liveComposition.baseNet)}
                </span>
              </div>
              <div className="salary-bar">
                {liveComposition.gross > 0 && (
                  <>
                    <div
                      style={{
                        width: `${(liveComposition.basic / liveComposition.gross) * 100}%`,
                        background: "#5b46f6",
                      }}
                      title="Basic Salary"
                    />
                    <div
                      style={{
                        width: `${(liveComposition.hra / liveComposition.gross) * 100}%`,
                        background: "#10b981",
                      }}
                      title="HRA"
                    />
                    <div
                      style={{
                        width: `${(liveComposition.other / liveComposition.gross) * 100}%`,
                        background: "#0ea5e9",
                      }}
                      title="Other Allowance"
                    />
                  </>
                )}
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 12,
                  flexWrap: "wrap",
                  fontSize: 11.5,
                  color: "#64748b",
                }}
              >
                <span>■ Basic</span>
                <span style={{ color: "#047857" }}>■ HRA</span>
                <span style={{ color: "#0369a1" }}>■ Allowance</span>
                <span style={{ marginLeft: "auto", color: "#b91c1c" }}>
                  Statutory: -{formatINR(liveComposition.pf + liveComposition.esi)}
                </span>
              </div>
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={savingStructure}
              >
                {savingStructure ? "Saving..." : "Save structure →"}
              </button>
            </div>
          </form>

          {structureFeedback && (
            <div
              className={`result-panel ${structureFeedback.ok ? "" : "error"}`}
            >
              <div className="result-panel-head">
                <span className="result-panel-title">
                  {structureFeedback.title}
                </span>
                {structureFeedback.data && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setShowStructureJson((prev) => !prev)}
                  >
                    {showStructureJson ? "Hide JSON" : "Inspect JSON"}
                  </button>
                )}
              </div>

              {structureFeedback.ok && structureFeedback.data ? (
                <>
                  <div className="metric-tiles">
                    <div className="metric-tile">
                      <div className="metric-tile-label">Employee</div>
                      <div className="metric-tile-value tabular">
                        #{structureFeedback.data.employeeId}
                      </div>
                    </div>
                    <div className="metric-tile">
                      <div className="metric-tile-label">Basic Salary</div>
                      <div className="metric-tile-value tabular">
                        {formatINR(structureFeedback.data.basicSalary)}
                      </div>
                    </div>
                    <div className="metric-tile">
                      <div className="metric-tile-label">HRA + Allow.</div>
                      <div className="metric-tile-value positive tabular">
                        {formatINR(
                          Number(structureFeedback.data.hra || 0) +
                            Number(structureFeedback.data.otherAllowance || 0),
                        )}
                      </div>
                    </div>
                    <div className="metric-tile">
                      <div className="metric-tile-label">PF + ESI</div>
                      <div className="metric-tile-value negative tabular">
                        -
                        {formatINR(
                          Number(structureFeedback.data.pf || 0) +
                            Number(structureFeedback.data.esi || 0),
                        )}
                      </div>
                    </div>
                  </div>
                  {showStructureJson && (
                    <pre className="json-pre mono">
                      {JSON.stringify(structureFeedback.data, null, 2)}
                    </pre>
                  )}
                </>
              ) : (
                <div style={{ fontSize: 13, color: "#991b1b" }}>
                  {structureFeedback.error}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Card: Calculate Payroll */}
        <div className="card">
          <div className="card-head">
            <div className="card-title-row">
              <span className="card-icon indigo">
                <IconSpark size={17} />
              </span>
              <div>
                <h2 className="card-title">Calculate payroll</h2>
                <p className="card-desc">
                  {calcMode === "auto"
                    ? "Fetch present days from Attendance, then calculate and save."
                    : "Enter present days manually or pull from Attendance API."}
                </p>
              </div>
            </div>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <div className="segmented">
                <button
                  type="button"
                  className={calcMode === "auto" ? "active" : ""}
                  onClick={() => setCalcMode("auto")}
                >
                  Auto Sync
                </button>
                <button
                  type="button"
                  className={calcMode === "manual" ? "active" : ""}
                  onClick={() => setCalcMode("manual")}
                >
                  Manual
                </button>
              </div>
              <span className="method-badge">POST</span>
            </div>
          </div>

          <form onSubmit={handleCalculatePayroll}>
            <div className="form-grid">
              <div className="field full">
                <label htmlFor="calc-emp-id">Employee ID</label>
                <input
                  id="calc-emp-id"
                  type="number"
                  className="input tabular"
                  value={empIdInput}
                  onChange={(e) => setEmpIdInput(e.target.value)}
                  placeholder="e.g. 115"
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="calc-month">Month</label>
                <select
                  id="calc-month"
                  className="select"
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                >
                  {MONTH_NAMES.map((label, idx) => (
                    <option key={label} value={idx + 1}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="calc-year">Year</label>
                <input
                  id="calc-year"
                  type="number"
                  min="2000"
                  className="input tabular"
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  required
                />
              </div>

              <div className={`field ${calcMode === "auto" ? "full" : ""}`}>
                <label htmlFor="calc-working-days">Total working days</label>
                <input
                  id="calc-working-days"
                  type="number"
                  min="1"
                  max="31"
                  className="input tabular"
                  value={totalWorkingDays}
                  onChange={(e) => setTotalWorkingDays(e.target.value)}
                  required
                />
              </div>

              {calcMode === "manual" && (
                <div className="field">
                  <label htmlFor="calc-present-days">Present days</label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      id="calc-present-days"
                      type="number"
                      min="0"
                      max="31"
                      className="input tabular"
                      value={presentDaysInput}
                      onChange={(e) => setPresentDaysInput(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={handlePullAttendanceDays}
                      title="Fetch presentDays from Attendance API"
                    >
                      Pull
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="field-hint" style={{ marginTop: 10 }}>
              {calcMode === "auto"
                ? "Attendance microservice provides present days via Feign; enter the working-day count."
                : "Manual mode uses POST /api/payroll/calculate with explicit presentDays."}
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={calculating}
              >
                {calculating
                  ? "Calculating..."
                  : calcMode === "auto"
                    ? "Calculate from attendance →"
                    : "Calculate manual payroll →"}
              </button>
            </div>
          </form>

          {calcFeedback && (
            <div className={`result-panel ${calcFeedback.ok ? "" : "error"}`}>
              <div className="result-panel-head">
                <span className="result-panel-title">{calcFeedback.title}</span>
                {calcFeedback.data && (
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setActivePayslip(calcFeedback.data)}
                    >
                      View Payslip
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setShowCalcJson((prev) => !prev)}
                    >
                      {showCalcJson ? "Hide JSON" : "Inspect JSON"}
                    </button>
                  </div>
                )}
              </div>

              {calcFeedback.ok && calcFeedback.data ? (
                <>
                  <div className="metric-tiles">
                    <div className="metric-tile">
                      <div className="metric-tile-label">Attendance</div>
                      <div className="metric-tile-value tabular">
                        {calcFeedback.data.presentDays} /{" "}
                        {calcFeedback.data.totalWorkingDays} days
                      </div>
                    </div>
                    <div className="metric-tile">
                      <div className="metric-tile-label">Gross Salary</div>
                      <div className="metric-tile-value tabular">
                        {formatINR(calcFeedback.data.grossSalary)}
                      </div>
                    </div>
                    <div className="metric-tile">
                      <div className="metric-tile-label">Absent Deduction</div>
                      <div className="metric-tile-value negative tabular">
                        -{formatINR(calcFeedback.data.absentDeduction)}
                      </div>
                    </div>
                    <div className="metric-tile">
                      <div className="metric-tile-label">Net Payable</div>
                      <div className="metric-tile-value positive tabular">
                        {formatINR(calcFeedback.data.netSalary)}
                      </div>
                    </div>
                  </div>
                  {showCalcJson && (
                    <pre className="json-pre mono">
                      {JSON.stringify(calcFeedback.data, null, 2)}
                    </pre>
                  )}
                </>
              ) : (
                <div style={{ fontSize: 13, color: "#991b1b" }}>
                  {calcFeedback.error}
                </div>
              )}
            </div>
          )}

          <p className="field-hint" style={{ marginTop: 14, marginBottom: 0 }}>
            A payroll record can be calculated only once per employee, month and
            year. The formula is a simplified project example, not statutory
            payroll advice.
          </p>
        </div>
      </section>

      {/* Interactive Payroll Charts Row */}
      <section className="grid-12">
        <div className="card col-span-5">
          <div className="card-head">
            <div>
              <h2 className="card-title">Compensation Split</h2>
              <p className="card-desc">
                Net take-home vs statutory and absence deductions
              </p>
            </div>
            {activeStructure && (
              <span className="pill pill-emerald">Structure Ready</span>
            )}
          </div>
          <PayrollBreakdownDonutChart breakdown={chartBreakdown} />
        </div>

        <div className="card col-span-7">
          <div className="card-head">
            <div>
              <h2 className="card-title">
                Monthly Payroll Trend
                {matchedEmp ? ` — ${matchedEmp.empName}` : ""}
              </h2>
              <p className="card-desc">
                Gross salary versus net payable across processed pay runs
              </p>
            </div>
            <span className="pill pill-indigo tabular">
              {sortedHistory.length} Periods
            </span>
          </div>
          <PayrollTrendChart history={sortedHistory} />
        </div>
      </section>

      {/* Payroll History Table */}
      <section className="card card-flush">
        <div className="card-head card-head-flush">
          <div>
            <h2 className="card-title">
              Payroll History (EMP #{empIdInput || "—"})
            </h2>
            <p className="card-desc">
              Fetched from <span className="mono">GET /api/payroll/history/{empIdInput || "{id}"}</span>
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => loadEmployeePayrollData(empIdInput)}
              disabled={loadingHistory}
            >
              <IconRefresh size={14} /> Refresh
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleExportHistoryCsv}
              disabled={sortedHistory.length === 0}
            >
              <IconDownload size={14} /> Export CSV
            </button>
          </div>
        </div>

        <div className="table-wrap">
          {sortedHistory.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">
                No payroll runs saved for EMP #{empIdInput || "—"}
              </div>
              <p style={{ margin: 0 }}>
                Save a salary structure above and run monthly payroll to
                generate payslips.
              </p>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Pay Period</th>
                  <th>Days (Work / Present / Absent)</th>
                  <th>Gross Pay</th>
                  <th>Absent Deduction</th>
                  <th>Statutory (PF + ESI)</th>
                  <th>Net Payable</th>
                  <th>Calculated At</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedHistory.map((item) => {
                  const statutory =
                    Number(item.pf || 0) + Number(item.esi || 0);
                  return (
                    <tr key={item.id ?? `${item.year}-${item.month}`}>
                      <td style={{ fontWeight: 700 }}>
                        {formatMonthYear(item.month, item.year)}
                      </td>
                      <td className="tabular">
                        <strong>{item.totalWorkingDays}</strong> /{" "}
                        <span style={{ color: "#047857", fontWeight: 700 }}>
                          {item.presentDays}
                        </span>{" "}
                        /{" "}
                        <span
                          style={{
                            color: item.absentDays > 0 ? "#b91c1c" : "#64748b",
                            fontWeight: 700,
                          }}
                        >
                          {item.absentDays}
                        </span>
                      </td>
                      <td className="tabular">{formatINR(item.grossSalary)}</td>
                      <td className="tabular" style={{ color: "#b91c1c" }}>
                        {Number(item.absentDeduction || 0) > 0
                          ? `-${formatINR(item.absentDeduction)}`
                          : formatINR(0)}
                      </td>
                      <td className="tabular" style={{ color: "#b91c1c" }}>
                        {statutory > 0 ? `-${formatINR(statutory)}` : formatINR(0)}
                      </td>
                      <td
                        className="tabular"
                        style={{ color: "#047857", fontWeight: 800 }}
                      >
                        {formatINR(item.netSalary)}
                      </td>
                      <td style={{ fontSize: 12.5, color: "#64748b" }}>
                        {item.calculatedAt
                          ? `${formatDisplayDate(String(item.calculatedAt).slice(0, 10))} · ${formatDisplayTime(item.calculatedAt)}`
                          : "—"}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => setActivePayslip(item)}
                        >
                          <IconFileText size={14} /> Payslip
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Digital Payslip Modal */}
      <Modal
        open={Boolean(activePayslip)}
        onClose={() => setActivePayslip(null)}
        wide
        title="Employee Digital Payslip"
        subtitle={
          activePayslip
            ? `${formatMonthYear(activePayslip.month, activePayslip.year)} · Payroll #${activePayslip.id ?? "—"}`
            : ""
        }
        footer={
          activePayslip && (
            <>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setActivePayslip(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => window.print()}
              >
                <IconDownload size={15} /> Print / Save PDF
              </button>
            </>
          )
        }
      >
        {activePayslip && (
          <div className="payslip-sheet">
            <div className="payslip-banner">
              <div>
                <div
                  style={{
                    fontSize: 18,
                    fontWeight: 800,
                    color: "#0f172a",
                  }}
                >
                  peopleOS · Compensation Statement
                </div>
                <div style={{ fontSize: 13, color: "#64748b", marginTop: 2 }}>
                  Pay Period:{" "}
                  <strong>
                    {formatMonthYear(activePayslip.month, activePayslip.year)}
                  </strong>
                </div>
              </div>
              <span className="pill pill-emerald">Verified Run</span>
            </div>

            <div className="metric-tiles" style={{ marginBottom: 16 }}>
              <div className="metric-tile">
                <div className="metric-tile-label">Employee</div>
                <div className="metric-tile-value" style={{ fontSize: 14 }}>
                  {matchedEmp?.empName || `Employee #${activePayslip.employeeId}`}
                </div>
              </div>
              <div className="metric-tile">
                <div className="metric-tile-label">Employee ID</div>
                <div className="metric-tile-value tabular" style={{ fontSize: 15 }}>
                  EMP #{activePayslip.employeeId}
                </div>
              </div>
              <div className="metric-tile">
                <div className="metric-tile-label">Attendance</div>
                <div className="metric-tile-value tabular" style={{ fontSize: 15 }}>
                  {activePayslip.presentDays} / {activePayslip.totalWorkingDays} days
                </div>
              </div>
              <div className="metric-tile">
                <div className="metric-tile-label">Net Payable</div>
                <div className="metric-tile-value positive tabular">
                  {formatINR(activePayslip.netSalary)}
                </div>
              </div>
            </div>

            <table className="data-table" style={{ border: "1px solid #e6e9f2" }}>
              <thead>
                <tr>
                  <th>Component</th>
                  <th>Category</th>
                  <th style={{ textAlign: "right" }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Gross Monthly Earnings</td>
                  <td>
                    <span className="pill pill-emerald">Earnings</span>
                  </td>
                  <td className="tabular" style={{ textAlign: "right", fontWeight: 700 }}>
                    {formatINR(activePayslip.grossSalary)}
                  </td>
                </tr>
                <tr>
                  <td>
                    Loss of Pay ({activePayslip.absentDays} absent day
                    {activePayslip.absentDays === 1 ? "" : "s"})
                  </td>
                  <td>
                    <span className="pill pill-rose">Deduction</span>
                  </td>
                  <td
                    className="tabular"
                    style={{ textAlign: "right", color: "#b91c1c" }}
                  >
                    -{formatINR(activePayslip.absentDeduction)}
                  </td>
                </tr>
                <tr>
                  <td>Provident Fund (PF)</td>
                  <td>
                    <span className="pill pill-slate">Statutory</span>
                  </td>
                  <td
                    className="tabular"
                    style={{ textAlign: "right", color: "#b91c1c" }}
                  >
                    -{formatINR(activePayslip.pf)}
                  </td>
                </tr>
                <tr>
                  <td>Employee State Insurance (ESI)</td>
                  <td>
                    <span className="pill pill-slate">Statutory</span>
                  </td>
                  <td
                    className="tabular"
                    style={{ textAlign: "right", color: "#b91c1c" }}
                  >
                    -{formatINR(activePayslip.esi)}
                  </td>
                </tr>
                <tr style={{ background: "#ecfdf5" }}>
                  <td style={{ fontWeight: 800 }}>Net Salary Disbursed</td>
                  <td />
                  <td
                    className="tabular"
                    style={{
                      textAlign: "right",
                      fontWeight: 800,
                      fontSize: 16,
                      color: "#047857",
                    }}
                  >
                    {formatINR(activePayslip.netSalary)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </>
  );
}
