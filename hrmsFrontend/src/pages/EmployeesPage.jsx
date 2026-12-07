import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getInitials, hrmsApi, normalizeEmployee } from "../api/hrmsApi";
import {
  IconEmployees,
  IconPlus,
  IconSearch,
  IconTrash,
} from "../components/Icons";
import { ConfirmModal, Modal } from "../components/Modal";

export function EmployeesPage({
  employees,
  previewMode,
  onAddEmployee,
  onDeleteEmployee,
  onDeleteAllEmployees,
  onSelectEmployee,
  onNotify,
  onOpenAuthModal,
}) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [stackFilter, setStackFilter] = useState("ALL");
  const [lookupId, setLookupId] = useState("");
  const [lookupResult, setLookupResult] = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    empName: "",
    designation: "",
    stack: "",
    email: "",
    password: "",
  });

  const [detailEmp, setDetailEmp] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const uniqueStacks = useMemo(() => {
    const tokens = new Set();
    for (const emp of employees) {
      String(emp.stack || "")
        .split(/[,/|]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((s) => tokens.add(s));
    }
    return ["ALL", ...Array.from(tokens).slice(0, 8)];
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      const matchesStack =
        stackFilter === "ALL" ||
        String(emp.stack || "")
          .toLowerCase()
          .includes(stackFilter.toLowerCase());
      if (!matchesStack) return false;
      if (!q) return true;
      return (
        String(emp.empId).includes(q) ||
        String(emp.empName || "")
          .toLowerCase()
          .includes(q) ||
        String(emp.email || "")
          .toLowerCase()
          .includes(q) ||
        String(emp.designation || "")
          .toLowerCase()
          .includes(q) ||
        String(emp.stack || "")
          .toLowerCase()
          .includes(q)
      );
    });
  }, [employees, search, stackFilter]);

  async function handleLookupById(e) {
    e.preventDefault();
    if (!lookupId.trim()) return;
    setLookupLoading(true);
    try {
      if (previewMode) {
        const found = employees.find(
          (emp) => Number(emp.empId) === Number(lookupId),
        );
        if (!found) throw new Error(`Employee not found with id: ${lookupId}`);
        setLookupResult(found);
      } else {
        const res = await hrmsApi.getEmployeeById(lookupId.trim());
        setLookupResult(normalizeEmployee(res));
      }
    } catch (err) {
      setLookupResult(null);
      onNotify("error", "Lookup Failed", err.message);
    } finally {
      setLookupLoading(false);
    }
  }

  async function handleAddSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const createdMsg = await onAddEmployee(form);
      setForm({
        empName: "",
        designation: "",
        stack: "",
        email: "",
        password: "",
      });
      setAddOpen(false);
      onNotify("success", "Employee Registered", createdMsg);
    } catch (err) {
      onNotify("error", "Could not register employee", err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmDeleteSingle() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteEmployee(deleteTarget.empId);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  async function confirmDeleteAll() {
    setDeleting(true);
    try {
      await onDeleteAllEmployees();
      setDeleteAllOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      {/* Toolbar Card */}
      <section className="card">
        <div className="toolbar">
          <div className="search-box">
            <IconSearch size={16} />
            <input
              type="search"
              className="input"
              placeholder="Search by ID, name, email, role, or stack..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <form
            onSubmit={handleLookupById}
            style={{ display: "flex", gap: 8, alignItems: "center" }}
          >
            <input
              type="number"
              className="input tabular"
              style={{ width: 150 }}
              placeholder="Lookup Emp ID"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-outline"
              disabled={lookupLoading}
            >
              {lookupLoading ? "..." : "Get by ID"}
            </button>
          </form>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={onOpenAuthModal}
            >
              Test Login API
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setAddOpen(true)}
            >
              <IconPlus size={16} />
              Add Employee
            </button>
            {employees.length > 0 && (
              <button
                type="button"
                className="btn btn-danger-outline"
                onClick={() => setDeleteAllOpen(true)}
              >
                <IconTrash size={15} />
                Clear All
              </button>
            )}
          </div>
        </div>

        {uniqueStacks.length > 1 && (
          <div
            style={{
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
              marginTop: 14,
              paddingTop: 14,
              borderTop: "1px solid #e6e9f2",
            }}
          >
            {uniqueStacks.map((stk) => (
              <button
                key={stk}
                type="button"
                onClick={() => setStackFilter(stk)}
                className={`btn btn-sm ${stackFilter === stk ? "btn-primary" : "btn-outline"}`}
              >
                {stk === "ALL" ? `All (${employees.length})` : stk}
              </button>
            ))}
          </div>
        )}

        {lookupResult && (
          <div className="result-panel" style={{ marginTop: 14 }}>
            <div className="result-panel-head">
              <span className="result-panel-title">
                GET /v1/user/getbyid/{lookupResult.empId}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setLookupResult(null)}
              >
                Dismiss
              </button>
            </div>
            <div className="metric-tiles">
              <div className="metric-tile">
                <div className="metric-tile-label">Employee ID</div>
                <div className="metric-tile-value tabular">
                  #{lookupResult.empId}
                </div>
              </div>
              <div className="metric-tile">
                <div className="metric-tile-label">Name</div>
                <div className="metric-tile-value" style={{ fontSize: 15 }}>
                  {lookupResult.empName}
                </div>
              </div>
              <div className="metric-tile">
                <div className="metric-tile-label">Designation</div>
                <div className="metric-tile-value" style={{ fontSize: 15 }}>
                  {lookupResult.designation}
                </div>
              </div>
              <div className="metric-tile">
                <div className="metric-tile-label">Tech Stack</div>
                <div className="metric-tile-value" style={{ fontSize: 14 }}>
                  {lookupResult.stack}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Employees Table */}
      <section className="card card-flush">
        <div className="card-head card-head-flush">
          <div className="card-title-row">
            <span className="card-icon indigo">
              <IconEmployees size={17} />
            </span>
            <div>
              <h2 className="card-title">Staff Directory</h2>
              <p className="card-desc">
                Managed by <span className="mono">hrmsDatabase</span> (/v1/user)
              </p>
            </div>
          </div>
          <span className="pill pill-indigo tabular">
            {filteredEmployees.length} Records
          </span>
        </div>

        <div className="table-wrap">
          {filteredEmployees.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">No matching employees</div>
              <p style={{ margin: "4px 0 14px" }}>
                Register an employee to start tracking attendance and payroll.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setAddOpen(true)}
              >
                <IconPlus size={16} /> Add First Employee
              </button>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Emp ID</th>
                  <th>Employee</th>
                  <th>Designation</th>
                  <th>Tech Stack</th>
                  <th>Email</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmployees.map((emp) => (
                  <tr key={emp.empId}>
                    <td className="mono tabular" style={{ fontWeight: 700 }}>
                      #{emp.empId}
                    </td>
                    <td>
                      <div
                        style={{ display: "flex", alignItems: "center", gap: 10 }}
                      >
                        <div className="avatar-circle accent">
                          {getInitials(emp.empName)}
                        </div>
                        <div>
                          <div style={{ fontWeight: 700 }}>{emp.empName}</div>
                          <button
                            type="button"
                            onClick={() => setDetailEmp(emp)}
                            style={{
                              border: "none",
                              background: "none",
                              padding: 0,
                              color: "#5b46f6",
                              fontSize: 12,
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            View profile
                          </button>
                        </div>
                      </div>
                    </td>
                    <td>{emp.designation}</td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {String(emp.stack || "General")
                          .split(/[,/|]+/)
                          .map((tag) => tag.trim())
                          .filter(Boolean)
                          .map((tag) => (
                            <span key={tag} className="pill pill-slate">
                              {tag}
                            </span>
                          ))}
                      </div>
                    </td>
                    <td style={{ color: "#475569" }}>{emp.email}</td>
                    <td style={{ textAlign: "right" }}>
                      <div
                        style={{
                          display: "inline-flex",
                          gap: 6,
                          justifyContent: "flex-end",
                        }}
                      >
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            onSelectEmployee(String(emp.empId));
                            navigate("/attendance");
                          }}
                        >
                          Attendance
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            onSelectEmployee(String(emp.empId));
                            navigate("/payroll");
                          }}
                        >
                          Payroll
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title={`Delete EMP #${emp.empId}`}
                          aria-label={`Delete ${emp.empName}`}
                          onClick={() => setDeleteTarget(emp)}
                          style={{ color: "#b91c1c" }}
                        >
                          <IconTrash size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Add Employee Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Register New Employee"
        subtitle="POST /v1/user/addemp — Employee ID is auto-generated by MySQL"
      >
        <form onSubmit={handleAddSubmit}>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="emp-name">Full Name</label>
              <input
                id="emp-name"
                type="text"
                className="input"
                placeholder="e.g. Ananya Sharma"
                value={form.empName}
                onChange={(e) => setForm({ ...form, empName: e.target.value })}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="emp-designation">Designation</label>
              <input
                id="emp-designation"
                type="text"
                className="input"
                placeholder="e.g. Software Engineer"
                value={form.designation}
                onChange={(e) =>
                  setForm({ ...form, designation: e.target.value })
                }
                required
              />
            </div>

            <div className="field">
              <label htmlFor="emp-stack">Tech Stack</label>
              <input
                id="emp-stack"
                type="text"
                className="input"
                placeholder="e.g. Java, Spring Boot, React"
                value={form.stack}
                onChange={(e) => setForm({ ...form, stack: e.target.value })}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="emp-email">Work Email</label>
              <input
                id="emp-email"
                type="email"
                className="input"
                placeholder="ananya@company.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="emp-password">Password</label>
              <input
                id="emp-password"
                type="password"
                className="input"
                placeholder="Set login password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setAddOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? "Creating..." : "Register Employee →"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Employee Quick Profile Modal */}
      <Modal
        open={Boolean(detailEmp)}
        onClose={() => setDetailEmp(null)}
        title={detailEmp ? detailEmp.empName : "Employee Profile"}
        subtitle={
          detailEmp
            ? `EMP #${detailEmp.empId} · ${detailEmp.designation}`
            : ""
        }
        footer={
          detailEmp && (
            <>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  onSelectEmployee(String(detailEmp.empId));
                  setDetailEmp(null);
                  navigate("/attendance");
                }}
              >
                Open Attendance
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onSelectEmployee(String(detailEmp.empId));
                  setDetailEmp(null);
                  navigate("/payroll");
                }}
              >
                Manage Payroll →
              </button>
            </>
          )
        }
      >
        {detailEmp && (
          <div className="metric-tiles">
            <div className="metric-tile">
              <div className="metric-tile-label">Employee ID</div>
              <div className="metric-tile-value tabular">
                #{detailEmp.empId}
              </div>
            </div>
            <div className="metric-tile">
              <div className="metric-tile-label">Email</div>
              <div className="metric-tile-value" style={{ fontSize: 13.5 }}>
                {detailEmp.email || "—"}
              </div>
            </div>
            <div className="metric-tile">
              <div className="metric-tile-label">Designation</div>
              <div className="metric-tile-value" style={{ fontSize: 14 }}>
                {detailEmp.designation}
              </div>
            </div>
            <div className="metric-tile">
              <div className="metric-tile-label">Tech Stack</div>
              <div className="metric-tile-value" style={{ fontSize: 14 }}>
                {detailEmp.stack}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteSingle}
        loading={deleting}
        title="Delete Employee?"
        message={
          deleteTarget
            ? `This will permanently delete ${deleteTarget.empName} (EMP #${deleteTarget.empId}) and cascade-delete all of their attendance records in hrmsDatabase.`
            : ""
        }
        confirmLabel="Delete Employee"
      />

      <ConfirmModal
        open={deleteAllOpen}
        onClose={() => setDeleteAllOpen(false)}
        onConfirm={confirmDeleteAll}
        loading={deleting}
        title="Delete ALL Employees & Attendance?"
        message="This calls DELETE /v1/user/deleteall, wiping every employee and attendance record from MySQL. This cannot be undone."
        confirmLabel="Delete Everything"
      />
    </>
  );
}
