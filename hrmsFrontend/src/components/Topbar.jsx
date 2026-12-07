import { useState } from "react";
import { IconBell, IconMenu, IconRefresh } from "./Icons";

export function Topbar({
  eyebrow,
  title,
  subtitle,
  employees,
  selectedEmpId,
  onSelectEmpId,
  onToggleMobileMenu,
  onRefresh,
  refreshing,
  health,
  routeMode,
  previewMode,
}) {
  const [notifOpen, setNotifOpen] = useState(false);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          aria-label="Open menu"
          onClick={onToggleMobileMenu}
        >
          <IconMenu size={18} />
        </button>
        <div style={{ minWidth: 0 }}>
          <div className="eyebrow">{eyebrow}</div>
          <h1 className="page-title">{title}</h1>
          {subtitle && <p className="page-subtitle">{subtitle}</p>}
        </div>
      </div>

      <div className="topbar-right">
        <div className="emp-picker-pill">
          <label htmlFor="global-emp-picker" className="emp-picker-label">
            Employee:
          </label>
          <select
            id="global-emp-picker"
            className="emp-picker-select tabular"
            value={selectedEmpId || ""}
            onChange={(e) => onSelectEmpId(e.target.value)}
          >
            {employees.length === 0 ? (
              <option value="">No employees loaded</option>
            ) : (
              employees.map((emp) => (
                <option key={emp.empId} value={String(emp.empId)}>
                  EMP #{emp.empId} — {emp.empName}
                </option>
              ))
            )}
          </select>
        </div>

        <button
          type="button"
          className="icon-btn"
          onClick={onRefresh}
          disabled={refreshing}
          title="Refresh data from microservices"
          aria-label="Refresh data"
        >
          <IconRefresh size={16} />
        </button>

        <div className="popover-wrap">
          <button
            type="button"
            className="icon-btn"
            aria-label="Microservice status"
            onClick={() => setNotifOpen((prev) => !prev)}
          >
            <IconBell size={17} />
          </button>

          {notifOpen && (
            <div className="popover-card">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 10,
                }}
              >
                <strong style={{ fontSize: 13 }}>Microservice Pulse</strong>
                <span className="pill pill-indigo">
                  {previewMode
                    ? "Preview Mode"
                    : routeMode === "gateway"
                      ? "Gateway :8080"
                      : "Direct :8081/:8082"}
                </span>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div className="metric-tile" style={{ padding: "8px 10px" }}>
                  <div className="metric-tile-label">
                    hrmsDatabase (/v1/user)
                  </div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 2 }}>
                    {health.employeeOk
                      ? `Online · "${health.pingMessage || "Healthy"}"`
                      : "Offline / Waiting on :8081"}
                  </div>
                </div>

                <div className="metric-tile" style={{ padding: "8px 10px" }}>
                  <div className="metric-tile-label">
                    hrmsPayroll (/api/payroll)
                  </div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 2 }}>
                    {health.payrollOk
                      ? "Online · Ready for calculations"
                      : "Offline / Waiting on :8082"}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
