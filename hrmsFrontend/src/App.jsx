import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import {
  createSamplePreviewData,
  getRouteMode,
  hrmsApi,
  normalizeEmployee,
  setRouteMode as persistRouteMode,
} from "./api/hrmsApi";
import { Modal } from "./components/Modal";
import { Sidebar } from "./components/Sidebar";
import { ToastContainer } from "./components/ToastContainer";
import { Topbar } from "./components/Topbar";
import { AttendancePage } from "./pages/AttendancePage";
import { EmployeesPage } from "./pages/EmployeesPage";
import { OverviewPage } from "./pages/OverviewPage";
import { PayrollPage } from "./pages/PayrollPage";

const PAGE_META = {
  "/": {
    eyebrow: "Workforce Operations",
    title: "Overview",
    subtitle: "Unified insights across Employee, Attendance & Payroll microservices",
  },
  "/employees": {
    eyebrow: "Directory · hrmsDatabase",
    title: "Employees",
    subtitle: "Manage staff records, engineering stacks, and employee authentication",
  },
  "/attendance": {
    eyebrow: "Time & Tracking · hrmsDatabase",
    title: "Attendance",
    subtitle: "Mark daily shifts, explore monthly heatmaps, and manage check-out logs",
  },
  "/payroll": {
    eyebrow: "Compensation · hrmsPayroll",
    title: "Payroll",
    subtitle:
      "Set up salary structures, calculate monthly pay and view payroll history.",
  },
};

function AppShell() {
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [routeMode, setRouteModeState] = useState(() => getRouteMode());
  const [previewMode, setPreviewMode] = useState(false);
  const [sampleBundle, setSampleBundle] = useState(() =>
    createSamplePreviewData(),
  );

  const [employees, setEmployees] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [selectedEmpId, setSelectedEmpId] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const [health, setHealth] = useState({
    employeeOk: false,
    payrollOk: false,
    pingMessage: "",
    checkedAt: null,
  });

  const [activeUser, setActiveUser] = useState(() => {
    try {
      const saved = localStorage.getItem("peopleos_active_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [gatewayModalOpen, setGatewayModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [loginForm, setLoginForm] = useState({
    empId: "",
    password: "",
    mode: "json", // "json" | "params"
  });
  const [loginStatus, setLoginStatus] = useState(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [toasts, setToasts] = useState([]);

  const notify = useCallback((type, title, message) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const fetchSnapshot = useCallback(async (activeMode) => {
    const [pingRes, empRes, attRes] = await Promise.allSettled([
      hrmsApi.pingEmployeeService(activeMode),
      hrmsApi.getAllEmployees(activeMode),
      hrmsApi.getAllAttendance(activeMode),
    ]);

    const employeeServiceUp =
      pingRes.status === "fulfilled" || empRes.status === "fulfilled";

    const empList =
      empRes.status === "fulfilled" && Array.isArray(empRes.value)
        ? empRes.value.map(normalizeEmployee).filter(Boolean)
        : null;

    let payrollUp = false;
    const probeId = empList?.[0]?.empId ?? 115;
    try {
      await hrmsApi.getSalaryStructure(probeId, activeMode);
      payrollUp = true;
    } catch (err) {
      const msg = String(err.message || "").toLowerCase();
      if (
        msg.includes("salary structure not found") ||
        (err.status && err.status < 502 && !msg.includes("unreachable"))
      ) {
        payrollUp = true;
      }
    }

    return {
      empList,
      attList:
        attRes.status === "fulfilled" && Array.isArray(attRes.value)
          ? attRes.value
          : null,
      health: {
        employeeOk: employeeServiceUp,
        payrollOk: payrollUp,
        pingMessage:
          pingRes.status === "fulfilled" ? String(pingRes.value || "") : "",
        checkedAt: new Date().toLocaleTimeString(),
      },
    };
  }, []);

  const refreshLiveData = useCallback(
    async (explicitMode) => {
      if (previewMode) {
        setEmployees(sampleBundle.employees);
        setAttendance(sampleBundle.attendance);
        setSelectedEmpId((prev) =>
          prev ||
          (sampleBundle.employees[0]
            ? String(sampleBundle.employees[0].empId)
            : ""),
        );
        return;
      }

      setRefreshing(true);
      const snapshot = await fetchSnapshot(explicitMode || routeMode);
      if (snapshot.empList !== null) {
        setEmployees(snapshot.empList);
        setSelectedEmpId((prev) => {
          if (
            prev &&
            snapshot.empList.some((e) => String(e.empId) === String(prev))
          ) {
            return prev;
          }
          return snapshot.empList[0] ? String(snapshot.empList[0].empId) : "";
        });
      }
      if (snapshot.attList !== null) {
        setAttendance(snapshot.attList);
      }
      setHealth(snapshot.health);
      setRefreshing(false);
    },
    [previewMode, routeMode, sampleBundle, fetchSnapshot],
  );

  useEffect(() => {
    let cancelled = false;
    if (previewMode) {
      return () => {
        cancelled = true;
      };
    }

    fetchSnapshot(routeMode).then((snapshot) => {
      if (cancelled) return;
      if (snapshot.empList !== null) {
        setEmployees(snapshot.empList);
        setSelectedEmpId((prev) => {
          if (
            prev &&
            snapshot.empList.some((e) => String(e.empId) === String(prev))
          ) {
            return prev;
          }
          return snapshot.empList[0] ? String(snapshot.empList[0].empId) : "";
        });
      }
      if (snapshot.attList !== null) {
        setAttendance(snapshot.attList);
      }
      setHealth(snapshot.health);
    });

    return () => {
      cancelled = true;
    };
  }, [previewMode, routeMode, fetchSnapshot]);

  const selectedEmployee = useMemo(
    () =>
      employees.find((e) => String(e.empId) === String(selectedEmpId)) || null,
    [employees, selectedEmpId],
  );

  function handleSwitchRouteMode(nextMode) {
    const saved = persistRouteMode(nextMode);
    setRouteModeState(saved);
    setPreviewMode(false);
    notify(
      "info",
      "Routing Mode Updated",
      saved === "gateway"
        ? "Using API Gateway on :8080"
        : "Using Direct Microservices (:8081 & :8082)",
    );
  }

  function handleActivatePreview() {
    const fresh = createSamplePreviewData();
    setSampleBundle(fresh);
    setEmployees(fresh.employees);
    setAttendance(fresh.attendance);
    setSelectedEmpId(String(fresh.employees[0].empId));
    setPreviewMode(true);
    notify(
      "info",
      "Sample Preview Mode Enabled",
      "Explore all charts & flows with sample data. Switch back to Live API anytime.",
    );
  }

  function handleExitPreview() {
    setPreviewMode(false);
  }

  // Employee CRUD handlers
  async function handleAddEmployee(form) {
    if (previewMode) {
      const nextId =
        Math.max(100, ...sampleBundle.employees.map((e) => Number(e.empId))) +
        1;
      const created = {
        empId: nextId,
        empName: form.empName,
        designation: form.designation,
        stack: form.stack,
        email: form.email,
      };
      const updated = [...sampleBundle.employees, created];
      setSampleBundle((prev) => ({ ...prev, employees: updated }));
      setEmployees(updated);
      setSelectedEmpId(String(nextId));
      return `Assigned EMP #${nextId} (Preview Mode)`;
    }

    const msg = await hrmsApi.addEmployee(form);
    const all = await hrmsApi.getAllEmployees();
    const normalized = Array.isArray(all)
      ? all.map(normalizeEmployee).filter(Boolean)
      : [];
    setEmployees(normalized);
    const match = normalized
      .filter((e) => e.email === form.email || e.empName === form.empName)
      .sort((a, b) => Number(b.empId) - Number(a.empId))[0];
    if (match) {
      setSelectedEmpId(String(match.empId));
      return `${msg} — Assigned EMP #${match.empId}`;
    }
    return msg;
  }

  async function handleDeleteEmployee(empId) {
    if (previewMode) {
      const nextEmps = sampleBundle.employees.filter(
        (e) => Number(e.empId) !== Number(empId),
      );
      const nextAtt = sampleBundle.attendance.filter(
        (a) => Number(a.employee?.empId) !== Number(empId),
      );
      setSampleBundle((prev) => ({
        ...prev,
        employees: nextEmps,
        attendance: nextAtt,
      }));
      setEmployees(nextEmps);
      setAttendance(nextAtt);
      if (String(selectedEmpId) === String(empId)) {
        setSelectedEmpId(nextEmps[0] ? String(nextEmps[0].empId) : "");
      }
      notify("success", "Deleted", `EMP #${empId} removed (Preview)`);
      return;
    }

    try {
      await hrmsApi.deleteEmployeeById(empId);
      notify(
        "success",
        "Employee Deleted",
        `Removed EMP #${empId} and cascaded attendance records.`,
      );
      await refreshLiveData();
    } catch (err) {
      notify("error", "Delete Failed", err.message);
    }
  }

  async function handleDeleteAllEmployees() {
    if (previewMode) {
      setSampleBundle((prev) => ({
        ...prev,
        employees: [],
        attendance: [],
      }));
      setEmployees([]);
      setAttendance([]);
      setSelectedEmpId("");
      notify("info", "Cleared", "All preview employees and attendance removed.");
      return;
    }

    try {
      await hrmsApi.deleteAllEmployees();
      setEmployees([]);
      setAttendance([]);
      setSelectedEmpId("");
      notify(
        "success",
        "Cleared Directory",
        "Deleted all employees and attendance records.",
      );
    } catch (err) {
      notify("error", "Delete All Failed", err.message);
    }
  }

  // Attendance CRUD handlers
  async function handleMarkAttendance(payload) {
    if (previewMode) {
      const emp = employees.find(
        (e) => Number(e.empId) === Number(payload.employee?.empId),
      );
      if (!emp) {
        notify("error", "Not Found", "Employee not found");
        return;
      }
      const nextId =
        Math.max(0, ...sampleBundle.attendance.map((a) => Number(a.attendanceId))) +
        1;
      const created = {
        attendanceId: nextId,
        employee: emp,
        attendancedate: payload.attendancedate,
        inTime: payload.inTime,
        outTime: payload.outTime,
        comment: payload.comment || "Present",
      };
      const updated = [created, ...sampleBundle.attendance];
      setSampleBundle((prev) => ({ ...prev, attendance: updated }));
      setAttendance(updated);
      notify(
        "success",
        "Attendance Marked",
        `${emp.empName} on ${payload.attendancedate}`,
      );
      return;
    }

    try {
      const msg = await hrmsApi.markAttendance(payload);
      notify("success", "Attendance Saved", msg);
      await refreshLiveData();
    } catch (err) {
      notify("error", "Attendance Error", err.message);
      throw err;
    }
  }

  async function handleUpdateAttendance(id, payload) {
    if (previewMode) {
      const updated = sampleBundle.attendance.map((rec) =>
        Number(rec.attendanceId) === Number(id) ? { ...rec, ...payload } : rec,
      );
      setSampleBundle((prev) => ({ ...prev, attendance: updated }));
      setAttendance(updated);
      notify("success", "Updated", `Attendance #${id} updated`);
      return;
    }

    try {
      await hrmsApi.updateAttendance(id, payload);
      notify("success", "Attendance Updated", `Record #${id} updated.`);
      await refreshLiveData();
    } catch (err) {
      notify("error", "Update Failed", err.message);
      throw err;
    }
  }

  async function handleDeleteAttendance(id) {
    if (previewMode) {
      const updated = sampleBundle.attendance.filter(
        (rec) => Number(rec.attendanceId) !== Number(id),
      );
      setSampleBundle((prev) => ({ ...prev, attendance: updated }));
      setAttendance(updated);
      notify("success", "Deleted", `Record #${id} removed`);
      return;
    }

    try {
      const msg = await hrmsApi.deleteAttendanceById(id);
      notify("success", "Record Deleted", msg);
      await refreshLiveData();
    } catch (err) {
      notify("error", "Delete Failed", err.message);
    }
  }

  // Preview Payroll handlers
  function handleSavePreviewStructure(payload) {
    const record = {
      id: Date.now(),
      ...payload,
    };
    setSampleBundle((prev) => ({
      ...prev,
      salaryStructures: {
        ...prev.salaryStructures,
        [payload.employeeId]: record,
      },
    }));
    return record;
  }

  function handleSavePreviewPayroll(payload) {
    const existing = sampleBundle.payrollHistory[payload.employeeId] || [];
    const record = {
      id: Date.now(),
      ...payload,
      calculatedAt: new Date().toISOString().slice(0, 19),
    };
    setSampleBundle((prev) => ({
      ...prev,
      payrollHistory: {
        ...prev.payrollHistory,
        [payload.employeeId]: [record, ...existing],
      },
    }));
    return record;
  }

  // Employee Login handler
  async function handleLoginSubmit(e) {
    e.preventDefault();
    setLoggingIn(true);
    setLoginStatus(null);
    try {
      if (previewMode) {
        const emp = employees.find(
          (item) => Number(item.empId) === Number(loginForm.empId),
        );
        if (!emp) {
          setLoginStatus({ ok: false, text: "Employee not found" });
          return;
        }
        localStorage.setItem("peopleos_active_user", JSON.stringify(emp));
        setActiveUser(emp);
        setSelectedEmpId(String(emp.empId));
        setLoginStatus({ ok: true, text: "Login Successful (Preview)" });
        notify("success", "Signed In", `Welcome, ${emp.empName}`);
        return;
      }

      const resultText =
        loginForm.mode === "json"
          ? await hrmsApi.loginWithJson(loginForm)
          : await hrmsApi.loginWithParams(loginForm);

      const isOk = String(resultText).toLowerCase().includes("successful");
      setLoginStatus({ ok: isOk, text: resultText });

      if (isOk) {
        const empData = normalizeEmployee(
          await hrmsApi.getEmployeeById(loginForm.empId),
        );
        localStorage.setItem("peopleos_active_user", JSON.stringify(empData));
        setActiveUser(empData);
        setSelectedEmpId(String(empData.empId));
        notify("success", "Login Successful", `Signed in as ${empData.empName}`);
      }
    } catch (err) {
      setLoginStatus({ ok: false, text: err.message });
    } finally {
      setLoggingIn(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem("peopleos_active_user");
    setActiveUser(null);
    setLoginStatus(null);
    notify("info", "Signed Out", "Switched back to HR Workspace Admin.");
  }

  const meta = PAGE_META[location.pathname] || PAGE_META["/"];
  const anyOffline = !previewMode && (!health.employeeOk || !health.payrollOk);

  return (
    <div className="app-shell">
      <Sidebar
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        employeeCount={employees.length}
        attendanceCount={attendance.length}
        routeMode={routeMode}
        health={health}
        previewMode={previewMode}
        activeUser={activeUser}
        onOpenGatewayModal={() => setGatewayModalOpen(true)}
        onOpenAuthModal={() => setAuthModalOpen(true)}
      />

      <div className="main-area">
        <Topbar
          eyebrow={meta.eyebrow}
          title={meta.title}
          subtitle={meta.subtitle}
          employees={employees}
          selectedEmpId={selectedEmpId}
          onSelectEmpId={setSelectedEmpId}
          onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
          onRefresh={() => refreshLiveData()}
          refreshing={refreshing}
          health={health}
          routeMode={routeMode}
          previewMode={previewMode}
        />

        <main className="page-body">
          {previewMode && (
            <div className="banner-strip preview no-print">
              <div>
                <strong>Sample Preview Mode Active</strong> — Displaying local
                sample data across Overview, Employees, Attendance & Payroll.
                Changes are kept in browser memory until you return to Live API.
              </div>
              <div className="banner-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleExitPreview}
                >
                  Switch to Live API
                </button>
              </div>
            </div>
          )}

          {anyOffline && (
            <div className="banner-strip no-print">
              <div>
                <strong>
                  {!health.employeeOk && !health.payrollOk
                    ? "Microservices unreachable"
                    : !health.payrollOk
                      ? "Payroll microservice (:8082) offline"
                      : "Employee/Attendance service (:8081) offline"}
                </strong>{" "}
                — Current route:{" "}
                <span className="mono">
                  {routeMode === "gateway"
                    ? "Gateway :8080"
                    : "Direct :8081 / :8082"}
                </span>
                . Start Spring Boot services or switch routing / preview sample
                charts.
              </div>
              <div className="banner-actions">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() =>
                    handleSwitchRouteMode(
                      routeMode === "gateway" ? "direct" : "gateway",
                    )
                  }
                >
                  Try {routeMode === "gateway" ? "Direct :8081/:8082" : "Gateway :8080"}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleActivatePreview}
                >
                  Load Sample Preview
                </button>
              </div>
            </div>
          )}

          <Routes>
            <Route
              path="/"
              element={
                <OverviewPage
                  employees={employees}
                  attendance={attendance}
                  selectedEmployee={selectedEmployee}
                  health={health}
                  routeMode={routeMode}
                  previewMode={previewMode}
                  onMarkQuickAttendance={handleMarkAttendance}
                  previewStructures={sampleBundle.salaryStructures}
                  previewHistories={sampleBundle.payrollHistory}
                />
              }
            />
            <Route
              path="/employees"
              element={
                <EmployeesPage
                  employees={employees}
                  previewMode={previewMode}
                  onAddEmployee={handleAddEmployee}
                  onDeleteEmployee={handleDeleteEmployee}
                  onDeleteAllEmployees={handleDeleteAllEmployees}
                  onSelectEmployee={setSelectedEmpId}
                  onNotify={notify}
                  onOpenAuthModal={() => setAuthModalOpen(true)}
                />
              }
            />
            <Route
              path="/attendance"
              element={
                <AttendancePage
                  key={selectedEmpId || "default"}
                  employees={employees}
                  attendance={attendance}
                  selectedEmpId={selectedEmpId}
                  selectedEmployee={selectedEmployee}
                  previewMode={previewMode}
                  onMarkAttendance={handleMarkAttendance}
                  onUpdateAttendance={handleUpdateAttendance}
                  onDeleteAttendance={handleDeleteAttendance}
                  onNotify={notify}
                />
              }
            />
            <Route
              path="/payroll"
              element={
                <PayrollPage
                  key={selectedEmpId || "default"}
                  employees={employees}
                  attendance={attendance}
                  selectedEmpId={selectedEmpId}
                  selectedEmployee={selectedEmployee}
                  previewMode={previewMode}
                  previewStructures={sampleBundle.salaryStructures}
                  previewHistories={sampleBundle.payrollHistory}
                  onSavePreviewStructure={handleSavePreviewStructure}
                  onSavePreviewPayroll={handleSavePreviewPayroll}
                  onNotify={notify}
                />
              }
            />
            <Route path="/dashboard" element={<Navigate to="/" replace />} />
            <Route path="/login" element={<Navigate to="/employees" replace />} />
            <Route
              path="/registration"
              element={<Navigate to="/employees" replace />}
            />
            <Route
              path="/registeration"
              element={<Navigate to="/employees" replace />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>

      {/* Microservices & API Gateway Modal */}
      <Modal
        open={gatewayModalOpen}
        onClose={() => setGatewayModalOpen(false)}
        title="Microservice Routing & Gateway"
        subtitle="Configure how peopleOS talks to hrmsDatabase and hrmsPayroll"
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="metric-tiles">
            <div className="metric-tile">
              <div className="metric-tile-label">hrmsDatabase</div>
              <div className="metric-tile-value" style={{ fontSize: 14 }}>
                {health.employeeOk ? "Online (:8081)" : "Offline"}
              </div>
            </div>
            <div className="metric-tile">
              <div className="metric-tile-label">payroll-service</div>
              <div className="metric-tile-value" style={{ fontSize: 14 }}>
                {health.payrollOk ? "Online (:8082)" : "Offline"}
              </div>
            </div>
            <div className="metric-tile">
              <div className="metric-tile-label">Last Checked</div>
              <div className="metric-tile-value" style={{ fontSize: 14 }}>
                {health.checkedAt || "—"}
              </div>
            </div>
          </div>

          <div className="field">
            <label>Routing Strategy</label>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button
                type="button"
                className={`btn ${routeMode === "gateway" && !previewMode ? "btn-primary" : "btn-outline"}`}
                onClick={() => handleSwitchRouteMode("gateway")}
              >
                API Gateway (:8080)
              </button>
              <button
                type="button"
                className={`btn ${routeMode === "direct" && !previewMode ? "btn-primary" : "btn-outline"}`}
                onClick={() => handleSwitchRouteMode("direct")}
              >
                Direct Ports (:8081 &amp; :8082)
              </button>
              <button
                type="button"
                className={`btn ${previewMode ? "btn-emerald" : "btn-outline"}`}
                onClick={previewMode ? handleExitPreview : handleActivatePreview}
              >
                {previewMode ? "Exit Preview Mode" : "Sample Preview Mode"}
              </button>
            </div>
            <span className="field-hint">
              API Gateway (:8080) requires Eureka (:8761) + Gateway + both
              services registered. Direct mode connects straight to ports 8081
              and 8082 via Vite proxy.
            </span>
          </div>
        </div>
      </Modal>

      {/* Employee Authentication Modal */}
      <Modal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        title="Employee Login & Workspace Session"
        subtitle="POST /v1/user/login — Supports JSON body & Query Parameter modes"
      >
        {activeUser && (
          <div className="result-panel" style={{ marginTop: 0, marginBottom: 16 }}>
            <div className="result-panel-head">
              <span className="result-panel-title">
                Active Session: {activeUser.empName} (EMP #{activeUser.empId})
              </span>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleLogout}
              >
                Sign Out
              </button>
            </div>
            <div style={{ fontSize: 13 }}>
              {activeUser.designation} · {activeUser.stack}
            </div>
          </div>
        )}

        <form onSubmit={handleLoginSubmit}>
          <div className="form-grid">
            <div className="field full">
              <label>Request Mode</label>
              <div className="segmented">
                <button
                  type="button"
                  className={loginForm.mode === "json" ? "active" : ""}
                  onClick={() => setLoginForm({ ...loginForm, mode: "json" })}
                >
                  JSON Body
                </button>
                <button
                  type="button"
                  className={loginForm.mode === "params" ? "active" : ""}
                  onClick={() => setLoginForm({ ...loginForm, mode: "params" })}
                >
                  Query Params
                </button>
              </div>
            </div>

            <div className="field">
              <label htmlFor="login-empid">Employee ID</label>
              <input
                id="login-empid"
                type="number"
                className="input tabular"
                placeholder="e.g. 115"
                value={loginForm.empId}
                onChange={(e) =>
                  setLoginForm({ ...loginForm, empId: e.target.value })
                }
                required
              />
            </div>

            <div className="field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                className="input"
                placeholder="Password"
                value={loginForm.password}
                onChange={(e) =>
                  setLoginForm({ ...loginForm, password: e.target.value })
                }
                required
              />
            </div>
          </div>

          {loginStatus && (
            <div className={`result-panel ${loginStatus.ok ? "" : "error"}`}>
              <div className="result-panel-title">{loginStatus.text}</div>
            </div>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setAuthModalOpen(false)}
            >
              Close
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loggingIn}
            >
              {loggingIn ? "Verifying..." : "Verify Login →"}
            </button>
          </div>
        </form>
      </Modal>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}

export default App;
