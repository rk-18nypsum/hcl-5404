import { NavLink } from "react-router-dom";
import { getInitials } from "../api/hrmsApi";
import {
  IconAttendance,
  IconEmployees,
  IconOverview,
  IconPayroll,
} from "./Icons";

export function Sidebar({
  open,
  onClose,
  employeeCount,
  attendanceCount,
  routeMode,
  health,
  previewMode,
  activeUser,
  onOpenGatewayModal,
  onOpenAuthModal,
}) {
  const gatewayState = previewMode
    ? { dot: "partial", title: "Preview Mode", sub: "Sample Data Active" }
    : health.employeeOk && health.payrollOk
      ? {
          dot: "online",
          title: routeMode === "gateway" ? "API Gateway" : "Direct Services",
          sub:
            routeMode === "gateway"
              ? "Connected on :8080"
              : "Connected :8081 / :8082",
        }
      : health.employeeOk || health.payrollOk
        ? {
            dot: "partial",
            title: routeMode === "gateway" ? "API Gateway" : "Direct Services",
            sub: health.employeeOk
              ? "Attendance up · Payroll down"
              : "Payroll up · Attendance down",
          }
        : {
            dot: "offline",
            title: routeMode === "gateway" ? "API Gateway" : "Direct Services",
            sub:
              routeMode === "gateway"
                ? "Port :8080 unreachable"
                : "Ports :8081/:8082 offline",
          };

  return (
    <>
      <div
        className={`mobile-backdrop ${open ? "open" : ""}`}
        onClick={onClose}
      />
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">P</div>
          <div>
            <div className="brand-title">peopleOS</div>
            <div className="brand-sub">People Operations</div>
          </div>
        </div>

        <div className="sidebar-section-label">Workspace</div>
        <nav className="sidebar-nav" aria-label="Primary Navigation">
          <NavLink
            to="/"
            end
            onClick={onClose}
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <IconOverview size={18} />
            <span>Overview</span>
          </NavLink>

          <NavLink
            to="/employees"
            onClick={onClose}
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <IconEmployees size={18} />
            <span>Employees</span>
            <span className="nav-badge tabular">{employeeCount}</span>
          </NavLink>

          <NavLink
            to="/attendance"
            onClick={onClose}
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <IconAttendance size={18} />
            <span>Attendance</span>
            <span className="nav-badge tabular">{attendanceCount}</span>
          </NavLink>

          <NavLink
            to="/payroll"
            onClick={onClose}
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <IconPayroll size={18} />
            <span>Payroll</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="gateway-widget"
            onClick={onOpenGatewayModal}
            title="Inspect microservices & switch routing mode"
          >
            <span className={`status-dot ${gatewayState.dot}`} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="gateway-title">
                <span>{gatewayState.title}</span>
                <span style={{ fontSize: 11, color: "#64748b" }}>Switch</span>
              </div>
              <div className="gateway-sub">{gatewayState.sub}</div>
            </div>
          </button>

          <button
            type="button"
            className="user-widget"
            onClick={onOpenAuthModal}
            style={{
              background: "transparent",
              border: "none",
              cursor: "pointer",
              textAlign: "left",
              width: "100%",
              borderRadius: 10,
            }}
            title="Employee Sign-In or Switch Workspace Profile"
          >
            <div className={`avatar-circle ${activeUser ? "accent" : ""}`}>
              {activeUser ? getInitials(activeUser.empName) : "HR"}
            </div>
            <div className="user-meta">
              <div className="user-name">
                {activeUser ? activeUser.empName : "HR Workspace"}
              </div>
              <div className="user-role">
                {activeUser
                  ? `EMP #${activeUser.empId} · ${activeUser.designation}`
                  : "Administrator · Sign In"}
              </div>
            </div>
            <span style={{ color: "#94a3b8", fontWeight: 700 }}>•••</span>
          </button>
        </div>
      </aside>
    </>
  );
}
