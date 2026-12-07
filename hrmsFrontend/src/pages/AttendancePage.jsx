import { useEffect, useMemo, useState } from "react";
import {
  computeDurationHours,
  extractTimeInput,
  formatDisplayDate,
  formatDisplayTime,
  formatLocalDate,
  formatLocalDateTime,
  hrmsApi,
  MONTH_NAMES,
  toBackendDateTime,
} from "../api/hrmsApi";
import { MonthlyHeatmapCalendar } from "../components/Charts";
import {
  IconAttendance,
  IconCalendar,
  IconCheck,
  IconDownload,
  IconEdit,
  IconSearch,
  IconTrash,
} from "../components/Icons";
import { ConfirmModal, Modal } from "../components/Modal";

const COMMENT_PRESETS = ["Present", "WFH", "Half Day", "On Duty"];

export function AttendancePage({
  employees,
  attendance,
  selectedEmpId,
  selectedEmployee,
  previewMode,
  onMarkAttendance,
  onUpdateAttendance,
  onDeleteAttendance,
  onNotify,
}) {
  const [formEmpOverride, setFormEmpOverride] = useState(null);
  const [formDate, setFormDate] = useState(() => formatLocalDate(new Date()));
  const [formInTime, setFormInTime] = useState("09:30");
  const [formOutTime, setFormOutTime] = useState("");
  const [formComment, setFormComment] = useState("Present");
  const [marking, setMarking] = useState(false);

  const [calMonth, setCalMonth] = useState(() => new Date().getMonth() + 1);
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [liveMonthly, setLiveMonthly] = useState({
    monthlyDto: null,
    empRecords: [],
  });

  const [scope, setScope] = useState("all"); // "all" | "selected"
  const [search, setSearch] = useState("");
  const [lookupAttId, setLookupAttId] = useState("");
  const [lookupRecord, setLookupRecord] = useState(null);

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    attendancedate: "",
    inTime: "",
    outTime: "",
    comment: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const formEmpId = formEmpOverride ?? selectedEmpId ?? "";
  const activeCalendarEmpId = Number(selectedEmpId || formEmpId);

  useEffect(() => {
    let cancelled = false;
    if (!activeCalendarEmpId || previewMode) {
      return () => {
        cancelled = true;
      };
    }

    async function fetchEmpMonthly() {
      const [mRes, listRes] = await Promise.allSettled([
        hrmsApi.getMonthlyAttendance(activeCalendarEmpId, calMonth, calYear),
        hrmsApi.getAttendanceByEmployee(activeCalendarEmpId),
      ]);
      if (cancelled) return;
      setLiveMonthly({
        monthlyDto: mRes.status === "fulfilled" ? mRes.value : null,
        empRecords:
          listRes.status === "fulfilled" && Array.isArray(listRes.value)
            ? listRes.value
            : [],
      });
    }

    fetchEmpMonthly();
    return () => {
      cancelled = true;
    };
  }, [activeCalendarEmpId, calMonth, calYear, previewMode]);

  const previewMonthly = useMemo(() => {
    if (!previewMode || !activeCalendarEmpId) {
      return { monthlyDto: null, empRecords: [] };
    }
    const empRecs = attendance.filter(
      (r) => Number(r.employee?.empId) === activeCalendarEmpId,
    );
    const presentDays = new Set(
      empRecs
        .filter((r) => {
          const [y, m] = String(r.attendancedate || "").split("-");
          return Number(y) === Number(calYear) && Number(m) === Number(calMonth);
        })
        .map((r) => r.attendancedate),
    ).size;

    return {
      empRecords: empRecs,
      monthlyDto: {
        empId: activeCalendarEmpId,
        empName: selectedEmployee?.empName || `EMP #${activeCalendarEmpId}`,
        designation: selectedEmployee?.designation || "",
        month: calMonth,
        year: calYear,
        presentDays,
      },
    };
  }, [
    previewMode,
    activeCalendarEmpId,
    attendance,
    calYear,
    calMonth,
    selectedEmployee,
  ]);

  const { monthlyDto, empRecords } = previewMode
    ? previewMonthly
    : activeCalendarEmpId
      ? liveMonthly
      : { monthlyDto: null, empRecords: [] };

  const monthRecords = useMemo(() => {
    return empRecords.filter((rec) => {
      const [y, m] = String(rec.attendancedate || "").split("-");
      return Number(y) === Number(calYear) && Number(m) === Number(calMonth);
    });
  }, [empRecords, calMonth, calYear]);

  const displayedLogs = useMemo(() => {
    const base =
      scope === "selected" && selectedEmpId
        ? attendance.filter(
            (a) => Number(a.employee?.empId) === Number(selectedEmpId),
          )
        : attendance;
    const q = search.trim().toLowerCase();
    const sorted = [...base].sort((a, b) => {
      const dateCmp = String(b.attendancedate || "").localeCompare(
        String(a.attendancedate || ""),
      );
      if (dateCmp !== 0) return dateCmp;
      return Number(b.attendanceId || 0) - Number(a.attendanceId || 0);
    });

    if (!q) return sorted;
    return sorted.filter(
      (rec) =>
        String(rec.attendanceId).includes(q) ||
        String(rec.employee?.empId || "").includes(q) ||
        String(rec.employee?.empName || "")
          .toLowerCase()
          .includes(q) ||
        String(rec.attendancedate || "").includes(q) ||
        String(rec.comment || "")
          .toLowerCase()
          .includes(q),
    );
  }, [attendance, scope, selectedEmpId, search]);

  async function handleMarkSubmit(e) {
    e.preventDefault();
    if (!formEmpId) {
      onNotify("error", "Missing Employee", "Select an Employee ID first.");
      return;
    }
    setMarking(true);
    try {
      const payload = {
        employee: { empId: Number(formEmpId) },
        attendancedate: formDate,
        inTime: toBackendDateTime(formDate, formInTime),
        outTime: toBackendDateTime(formDate, formOutTime),
        comment: formComment.trim() || "Present",
      };
      await onMarkAttendance(payload);
    } finally {
      setMarking(false);
    }
  }

  function openEditModal(rec) {
    setEditTarget(rec);
    setEditForm({
      attendancedate: rec.attendancedate || formatLocalDate(new Date()),
      inTime: extractTimeInput(rec.inTime),
      outTime: extractTimeInput(rec.outTime),
      comment: rec.comment || "",
    });
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      const payload = {
        attendancedate: editForm.attendancedate,
        inTime: toBackendDateTime(editForm.attendancedate, editForm.inTime),
        outTime: toBackendDateTime(editForm.attendancedate, editForm.outTime),
        comment: editForm.comment,
      };
      await onUpdateAttendance(editTarget.attendanceId, payload);
      setEditTarget(null);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleQuickCheckOut(rec) {
    const nowDt = formatLocalDateTime();
    await onUpdateAttendance(rec.attendanceId, {
      outTime: nowDt,
      comment: rec.comment === "Active Shift" ? "Checked out" : rec.comment || "Checked out",
    });
  }

  async function handleLookupAttendance(e) {
    e.preventDefault();
    if (!lookupAttId.trim()) return;
    try {
      if (previewMode) {
        const found = attendance.find(
          (a) => Number(a.attendanceId) === Number(lookupAttId),
        );
        if (!found) {
          throw new Error(`Attendance record not found with id: ${lookupAttId}`);
        }
        setLookupRecord(found);
      } else {
        const res = await hrmsApi.getAttendanceById(lookupAttId.trim());
        setLookupRecord(res);
      }
    } catch (err) {
      setLookupRecord(null);
      onNotify("error", "Lookup Failed", err.message);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteAttendance(deleteTarget.attendanceId);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  function handleExportCsv() {
    const headers = [
      "AttendanceId",
      "EmpId",
      "EmpName",
      "Date",
      "InTime",
      "OutTime",
      "Hours",
      "Comment",
    ];
    const rows = displayedLogs.map((r) => [
      r.attendanceId,
      r.employee?.empId ?? "",
      `"${String(r.employee?.empName ?? "").replace(/"/g, '""')}"`,
      r.attendancedate ?? "",
      r.inTime ?? "",
      r.outTime ?? "",
      computeDurationHours(r.inTime, r.outTime) ?? "",
      `"${String(r.comment ?? "").replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(","), ...rows.map((row) => row.join(","))].join(
      "\n",
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-logs-${formatLocalDate(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <section className="grid-12">
        {/* Mark Attendance Card */}
        <div className="card col-span-5">
          <div className="card-head">
            <div className="card-title-row">
              <span className="card-icon emerald">
                <IconAttendance size={17} />
              </span>
              <div>
                <h2 className="card-title">Mark Attendance</h2>
                <p className="card-desc">
                  Record check-in, shift timings, and status
                </p>
              </div>
            </div>
            <span className="method-badge">POST</span>
          </div>

          <form onSubmit={handleMarkSubmit}>
            <div className="form-grid">
              <div className="field full">
                <label htmlFor="att-emp">Employee</label>
                {employees.length > 0 ? (
                  <select
                    id="att-emp"
                    className="select"
                    value={formEmpId}
                    onChange={(e) => setFormEmpOverride(e.target.value)}
                    required
                  >
                    <option value="">Select Employee</option>
                    {employees.map((emp) => (
                      <option key={emp.empId} value={String(emp.empId)}>
                        EMP #{emp.empId} — {emp.empName}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="att-emp"
                    type="number"
                    className="input tabular"
                    placeholder="Enter Employee ID"
                    value={formEmpId}
                    onChange={(e) => setFormEmpOverride(e.target.value)}
                    required
                  />
                )}
              </div>

              <div className="field full">
                <label htmlFor="att-date">Attendance Date</label>
                <input
                  id="att-date"
                  type="date"
                  className="input tabular"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="att-in">In Time</label>
                <input
                  id="att-in"
                  type="time"
                  className="input tabular"
                  value={formInTime}
                  onChange={(e) => setFormInTime(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="att-out">Out Time (Optional)</label>
                <input
                  id="att-out"
                  type="time"
                  className="input tabular"
                  value={formOutTime}
                  onChange={(e) => setFormOutTime(e.target.value)}
                />
              </div>

              <div className="field full">
                <label htmlFor="att-comment">Status / Comment</label>
                <div
                  style={{
                    display: "flex",
                    gap: 6,
                    flexWrap: "wrap",
                    marginBottom: 4,
                  }}
                >
                  {COMMENT_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`btn btn-sm ${formComment === preset ? "btn-primary" : "btn-outline"}`}
                      onClick={() => setFormComment(preset)}
                    >
                      {preset}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => {
                      const d = new Date();
                      setFormInTime(
                        `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`,
                      );
                    }}
                  >
                    In: Now
                  </button>
                </div>
                <input
                  id="att-comment"
                  type="text"
                  className="input"
                  placeholder="Present / WFH / Note"
                  value={formComment}
                  onChange={(e) => setFormComment(e.target.value)}
                />
              </div>
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: "100%" }}
                disabled={marking}
              >
                <IconCheck size={16} />
                {marking ? "Recording..." : "Mark Attendance →"}
              </button>
            </div>
          </form>
        </div>

        {/* Monthly Heatmap Card */}
        <div className="card col-span-7">
          <div className="card-head">
            <div className="card-title-row">
              <span className="card-icon indigo">
                <IconCalendar size={17} />
              </span>
              <div>
                <h2 className="card-title">
                  Monthly Attendance Heatmap
                  {selectedEmployee ? ` — ${selectedEmployee.empName}` : ""}
                </h2>
                <p className="card-desc">
                  Synced with <span className="mono">/v1/user/attendance/monthly</span> ·
                  Click a day to mark or edit
                </p>
              </div>
            </div>

            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <select
                aria-label="Calendar Month"
                className="select"
                style={{ width: "auto", padding: "6px 10px", fontSize: 12.5 }}
                value={calMonth}
                onChange={(e) => setCalMonth(Number(e.target.value))}
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>
              <input
                aria-label="Calendar Year"
                type="number"
                className="input tabular"
                style={{ width: 82, padding: "6px 10px", fontSize: 12.5 }}
                value={calYear}
                onChange={(e) => setCalYear(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="metric-tiles" style={{ marginBottom: 14 }}>
            <div className="metric-tile">
              <div className="metric-tile-label">Present Days (API)</div>
              <div className="metric-tile-value positive tabular">
                {monthlyDto ? `${monthlyDto.presentDays} days` : "—"}
              </div>
            </div>
            <div className="metric-tile">
              <div className="metric-tile-label">Total Month Punches</div>
              <div className="metric-tile-value tabular">
                {monthRecords.length}
              </div>
            </div>
            <div className="metric-tile">
              <div className="metric-tile-label">Period</div>
              <div className="metric-tile-value" style={{ fontSize: 15 }}>
                {MONTH_NAMES[calMonth - 1]} {calYear}
              </div>
            </div>
          </div>

          <MonthlyHeatmapCalendar
            year={calYear}
            month={calMonth}
            records={monthRecords}
            onSelectDate={(iso, existingRec) => {
              if (existingRec) {
                openEditModal(existingRec);
              } else {
                setFormDate(iso);
                onNotify("info", "Date Selected", `Form set to ${formatDisplayDate(iso)}`);
              }
            }}
          />
        </div>
      </section>

      {/* Logs Table */}
      <section className="card card-flush">
        <div className="card-head card-head-flush">
          <div>
            <h2 className="card-title">Attendance Logs</h2>
            <p className="card-desc">
              View, check-out, update, or remove daily attendance records
            </p>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <div className="segmented">
              <button
                type="button"
                className={scope === "all" ? "active" : ""}
                onClick={() => setScope("all")}
              >
                All Staff ({attendance.length})
              </button>
              <button
                type="button"
                className={scope === "selected" ? "active" : ""}
                onClick={() => setScope("selected")}
              >
                Selected EMP
              </button>
            </div>

            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleExportCsv}
              disabled={displayedLogs.length === 0}
            >
              <IconDownload size={14} /> Export CSV
            </button>
          </div>
        </div>

        <div
          style={{
            padding: "14px 20px",
            borderBottom: "1px solid #e6e9f2",
            background: "#fafbfe",
          }}
        >
          <div className="toolbar">
            <div className="search-box">
              <IconSearch size={16} />
              <input
                type="search"
                className="input"
                placeholder="Filter by Log ID, Emp ID, Name, Date, Status..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <form
              onSubmit={handleLookupAttendance}
              style={{ display: "flex", gap: 8, alignItems: "center" }}
            >
              <input
                type="number"
                className="input tabular"
                style={{ width: 155 }}
                placeholder="Lookup Log ID"
                value={lookupAttId}
                onChange={(e) => setLookupAttId(e.target.value)}
              />
              <button type="submit" className="btn btn-outline btn-sm">
                Get by ID
              </button>
            </form>
          </div>

          {lookupRecord && (
            <div className="result-panel" style={{ marginTop: 12 }}>
              <div className="result-panel-head">
                <span className="result-panel-title">
                  GET /v1/user/attendance/getbyid/{lookupRecord.attendanceId} —{" "}
                  {lookupRecord.employee?.empName} (EMP #{lookupRecord.employee?.empId})
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setLookupRecord(null)}
                >
                  Close
                </button>
              </div>
              <div style={{ fontSize: 13 }}>
                Date: <strong>{formatDisplayDate(lookupRecord.attendancedate)}</strong>{" "}
                · In: <strong>{formatDisplayTime(lookupRecord.inTime)}</strong>{" "}
                · Out: <strong>{formatDisplayTime(lookupRecord.outTime)}</strong>{" "}
                · Comment: <strong>{lookupRecord.comment || "Present"}</strong>
              </div>
            </div>
          )}
        </div>

        <div className="table-wrap">
          {displayedLogs.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">No attendance records found</div>
              <p style={{ margin: 0 }}>
                Mark attendance using the form above to populate logs.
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
                  <th>Duration</th>
                  <th>Comment</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {displayedLogs.map((rec) => {
                  const hours = computeDurationHours(rec.inTime, rec.outTime);
                  const canQuickOut = Boolean(rec.inTime && !rec.outTime);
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
                      <td style={{ textAlign: "right" }}>
                        <div
                          style={{
                            display: "inline-flex",
                            gap: 6,
                            alignItems: "center",
                          }}
                        >
                          {canQuickOut && (
                            <button
                              type="button"
                              className="btn btn-emerald btn-sm"
                              onClick={() => handleQuickCheckOut(rec)}
                            >
                              Check Out
                            </button>
                          )}
                          <button
                            type="button"
                            className="icon-btn"
                            title="Edit record"
                            aria-label={`Edit attendance ${rec.attendanceId}`}
                            onClick={() => openEditModal(rec)}
                          >
                            <IconEdit size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            title="Delete record"
                            aria-label={`Delete attendance ${rec.attendanceId}`}
                            onClick={() => setDeleteTarget(rec)}
                            style={{ color: "#b91c1c" }}
                          >
                            <IconTrash size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Edit Attendance Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={
          editTarget
            ? `Update Attendance #${editTarget.attendanceId}`
            : "Update Attendance"
        }
        subtitle={
          editTarget
            ? `PUT /v1/user/attendance/update/${editTarget.attendanceId} · ${editTarget.employee?.empName || ""}`
            : ""
        }
      >
        <form onSubmit={handleSaveEdit}>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="edit-att-date">Date</label>
              <input
                id="edit-att-date"
                type="date"
                className="input tabular"
                value={editForm.attendancedate}
                onChange={(e) =>
                  setEditForm({ ...editForm, attendancedate: e.target.value })
                }
                required
              />
            </div>
            <div className="field">
              <label htmlFor="edit-att-in">In Time</label>
              <input
                id="edit-att-in"
                type="time"
                className="input tabular"
                value={editForm.inTime}
                onChange={(e) =>
                  setEditForm({ ...editForm, inTime: e.target.value })
                }
              />
            </div>
            <div className="field">
              <label htmlFor="edit-att-out">Out Time</label>
              <input
                id="edit-att-out"
                type="time"
                className="input tabular"
                value={editForm.outTime}
                onChange={(e) =>
                  setEditForm({ ...editForm, outTime: e.target.value })
                }
              />
            </div>
            <div className="field full">
              <label htmlFor="edit-att-comment">Comment</label>
              <input
                id="edit-att-comment"
                type="text"
                className="input"
                value={editForm.comment}
                onChange={(e) =>
                  setEditForm({ ...editForm, comment: e.target.value })
                }
              />
            </div>
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setEditTarget(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={savingEdit}
            >
              {savingEdit ? "Updating..." : "Save Changes"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete Attendance Record?"
        message={
          deleteTarget
            ? `Delete attendance log #${deleteTarget.attendanceId} for ${deleteTarget.employee?.empName || "this employee"} on ${formatDisplayDate(deleteTarget.attendancedate)}?`
            : ""
        }
        confirmLabel="Delete Record"
      />
    </>
  );
}
