const ROUTE_MODE_KEY = "peopleos_route_mode"; // "gateway" | "direct"

export function getRouteMode() {
  try {
    const mode = localStorage.getItem(ROUTE_MODE_KEY);
    return mode === "direct" ? "direct" : "gateway";
  } catch {
    return "gateway";
  }
}

export function setRouteMode(mode) {
  try {
    const next = mode === "direct" ? "direct" : "gateway";
    localStorage.setItem(ROUTE_MODE_KEY, next);
    return next;
  } catch {
    return "gateway";
  }
}

function buildServiceUrl(service, path, modeOverride) {
  const mode = modeOverride || getRouteMode();
  if (mode === "direct") {
    return service === "payroll"
      ? `/direct-payroll${path}`
      : `/direct-emp${path}`;
  }
  return path;
}

async function request(service, path, options = {}, modeOverride) {
  const response = await fetch(buildServiceUrl(service, path, modeOverride), {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  const contentType = response.headers.get("content-type") || "";
  const rawText = await response.text();

  if (!response.ok) {
    let errorMessage = rawText || `Request failed with HTTP ${response.status}`;
    if (contentType.includes("application/json") && rawText) {
      try {
        const parsed = JSON.parse(rawText);
        errorMessage = parsed.message || parsed.error || rawText;
      } catch {
        // Ignore parse failure
      }
    }
    if (response.status >= 502 && response.status <= 504 && !rawText) {
      errorMessage =
        getRouteMode() === "gateway"
          ? "API Gateway (:8080) is unreachable. Try switching to Direct (:8081/:8082) or starting hrmsapigateway."
          : "Microservice port is unreachable. Verify hrmsDatabase (:8081) and hrmsPayroll (:8082) are running.";
    }
    const error = new Error(errorMessage);
    error.status = response.status;
    throw error;
  }

  if (!rawText) {
    return null;
  }

  if (contentType.includes("application/json")) {
    try {
      return JSON.parse(rawText);
    } catch {
      return rawText;
    }
  }

  const trimmed = rawText.trim();
  if (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  ) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return rawText;
    }
  }

  return rawText;
}

export const hrmsApi = {
  // ===== hrmsDatabase: EmployeeController (/v1/user) =====
  pingEmployeeService: (modeOverride) =>
    request("employee", "/v1/user", {}, modeOverride),

  getAllEmployees: (modeOverride) =>
    request("employee", "/v1/user/getall", {}, modeOverride),

  getEmployeeById: (empId) =>
    request("employee", `/v1/user/getbyid/${encodeURIComponent(empId)}`),

  addEmployee: (payload) =>
    request("employee", "/v1/user/addemp", {
      method: "POST",
      body: JSON.stringify({
        empName: payload.empName,
        designation: payload.designation,
        stack: payload.stack,
        email: payload.email,
        password: payload.password,
      }),
    }),

  deleteEmployeeById: (empId) =>
    request("employee", `/v1/user/deletebyid/${encodeURIComponent(empId)}`, {
      method: "DELETE",
    }),

  deleteAllEmployees: () =>
    request("employee", "/v1/user/deleteall", {
      method: "DELETE",
    }),

  loginWithJson: ({ empId, password }) =>
    request("employee", "/v1/user/login", {
      method: "POST",
      body: JSON.stringify({
        empId: Number(empId),
        password,
      }),
    }),

  loginWithParams: ({ empId, password }) =>
    request(
      "employee",
      `/v1/user/login?empid=${encodeURIComponent(empId)}&password=${encodeURIComponent(password)}`,
      { method: "POST" },
    ),

  // ===== hrmsDatabase: AttendanceController (/v1/user/attendance) =====
  markAttendance: (payload) =>
    request("employee", "/v1/user/attendance/markattendance", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getAllAttendance: (modeOverride) =>
    request("employee", "/v1/user/attendance/getall", {}, modeOverride),

  getAttendanceById: (id) =>
    request("employee", `/v1/user/attendance/getbyid/${encodeURIComponent(id)}`),

  getAttendanceByEmployee: (empId) =>
    request(
      "employee",
      `/v1/user/attendance/getbyemp/${encodeURIComponent(empId)}`,
    ),

  getMonthlyAttendance: (empId, month, year) =>
    request(
      "employee",
      `/v1/user/attendance/monthly/${encodeURIComponent(empId)}?month=${encodeURIComponent(month)}&year=${encodeURIComponent(year)}`,
    ),

  updateAttendance: (id, payload) =>
    request(
      "employee",
      `/v1/user/attendance/update/${encodeURIComponent(id)}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      },
    ),

  deleteAttendanceById: (id) =>
    request(
      "employee",
      `/v1/user/attendance/deletebyid/${encodeURIComponent(id)}`,
      { method: "DELETE" },
    ),

  // ===== hrmsPayroll: PayrollController (/api/payroll) =====
  addSalaryStructure: (payload) =>
    request("payroll", "/api/payroll/structure", {
      method: "POST",
      body: JSON.stringify({
        employeeId: Number(payload.employeeId),
        basicSalary: Number(payload.basicSalary || 0),
        hra: Number(payload.hra || 0),
        otherAllowance: Number(payload.otherAllowance || 0),
        pf: Number(payload.pf || 0),
        esi: Number(payload.esi || 0),
      }),
    }),

  getSalaryStructure: (employeeId, modeOverride) =>
    request(
      "payroll",
      `/api/payroll/structure/${encodeURIComponent(employeeId)}`,
      {},
      modeOverride,
    ),

  calculatePayrollManual: ({
    employeeId,
    month,
    year,
    totalWorkingDays,
    presentDays,
  }) => {
    const params = new URLSearchParams({
      employeeId: String(employeeId),
      month: String(month),
      year: String(year),
      totalWorkingDays: String(totalWorkingDays),
      presentDays: String(presentDays),
    });
    return request("payroll", `/api/payroll/calculate?${params.toString()}`, {
      method: "POST",
    });
  },

  calculatePayrollFromAttendance: ({
    empId,
    month,
    year,
    totalWorkingDays,
  }) => {
    const params = new URLSearchParams({
      empId: String(empId),
      month: String(month),
      year: String(year),
      totalWorkingDays: String(totalWorkingDays),
    });
    return request(
      "payroll",
      `/api/payroll/calculate-from-attendance?${params.toString()}`,
      { method: "POST" },
    );
  },

  getPayrollHistory: (employeeId) =>
    request("payroll", `/api/payroll/history/${encodeURIComponent(employeeId)}`),
};

// ===== Formatting & Date Helpers =====
function pad2(n) {
  return String(n).padStart(2, "0");
}

export function formatLocalDate(date = new Date()) {
  const y = date.getFullYear();
  const m = pad2(date.getMonth() + 1);
  const d = pad2(date.getDate());
  return `${y}-${m}-${d}`;
}

export function formatLocalDateTime(date = new Date()) {
  const y = date.getFullYear();
  const m = pad2(date.getMonth() + 1);
  const d = pad2(date.getDate());
  const hh = pad2(date.getHours());
  const mm = pad2(date.getMinutes());
  const ss = pad2(date.getSeconds());
  return `${y}-${m}-${d}T${hh}:${mm}:${ss}`;
}

export function toBackendDateTime(dateStr, timeOrDateTimeStr) {
  if (!timeOrDateTimeStr || !timeOrDateTimeStr.trim()) {
    return null;
  }
  const value = timeOrDateTimeStr.trim();
  if (value.includes("T")) {
    return value.length === 16 ? `${value}:00` : value;
  }
  const baseDate = dateStr || formatLocalDate();
  return value.length === 5 ? `${baseDate}T${value}:00` : `${baseDate}T${value}`;
}

export function extractTimeInput(dateTimeStr) {
  if (!dateTimeStr) return "";
  const idx = dateTimeStr.indexOf("T");
  if (idx === -1) return "";
  return dateTimeStr.slice(idx + 1, idx + 6);
}

export function formatDisplayDate(dateStr) {
  if (!dateStr) return "—";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const dateObj = new Date(
    Number(parts[0]),
    Number(parts[1]) - 1,
    Number(parts[2]),
  );
  if (Number.isNaN(dateObj.getTime())) return dateStr;
  return dateObj.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDisplayTime(dateTimeStr) {
  if (!dateTimeStr) return "—";
  const parsed = new Date(dateTimeStr);
  if (Number.isNaN(parsed.getTime())) return dateTimeStr;
  return parsed.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function computeDurationHours(inTime, outTime) {
  if (!inTime || !outTime) return null;
  const start = new Date(inTime);
  const end = new Date(outTime);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const diffMs = end.getTime() - start.getTime();
  if (diffMs <= 0) return null;
  return Math.round((diffMs / (1000 * 60 * 60)) * 100) / 100;
}

export function formatINR(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
}

export function formatCompactINR(value) {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return "₹0";
  if (Math.abs(num) >= 100000) {
    return `₹${(num / 100000).toFixed(2)}L`;
  }
  if (Math.abs(num) >= 1000) {
    return `₹${(num / 1000).toFixed(1)}k`;
  }
  return `₹${num.toFixed(0)}`;
}

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function formatMonthYear(month, year) {
  const label = MONTH_NAMES[(Number(month) || 1) - 1] || `M${month}`;
  return `${label} ${year}`;
}

export function normalizeEmployee(emp) {
  if (!emp) return null;
  return {
    empId: emp.empId ?? emp.emp_id ?? emp.empid,
    empName: emp.empName ?? emp.emp_name ?? "Unnamed Employee",
    designation: emp.designation ?? "Team Member",
    stack: emp.stack ?? "General",
    email: emp.email ?? "",
  };
}

export function getInitials(name) {
  if (!name) return "HR";
  const words = name.trim().split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

export function computePayrollPreview(structure, totalWorkingDays, presentDays) {
  const basic = Number(structure?.basicSalary || 0);
  const hra = Number(structure?.hra || 0);
  const allowance = Number(structure?.otherAllowance || 0);
  const pf = Number(structure?.pf || 0);
  const esi = Number(structure?.esi || 0);
  const grossSalary = basic + hra + allowance;
  const working = Math.max(1, Number(totalWorkingDays || 1));
  const present = Math.max(0, Math.min(working, Number(presentDays || 0)));
  const absentDays = working - present;
  const perDaySalary = Math.round((grossSalary / working) * 100) / 100;
  const absentDeduction = Math.round(perDaySalary * absentDays * 100) / 100;
  const netSalary = Math.round((grossSalary - absentDeduction - pf - esi) * 100) / 100;
  return {
    grossSalary,
    perDaySalary,
    absentDays,
    absentDeduction,
    pf,
    esi,
    netSalary,
  };
}

// ===== Opt-In Sample Dataset (Used ONLY when user activates Demo Preview Mode) =====
export function createSamplePreviewData() {
  const today = new Date();
  const dayOffset = (delta) => {
    const d = new Date(today);
    d.setDate(d.getDate() - delta);
    return formatLocalDate(d);
  };

  const employees = [
    {
      empId: 115,
      empName: "Ananya Sharma",
      designation: "Senior Full-Stack Engineer",
      stack: "Java, Spring Boot, React",
      email: "ananya.sharma@peopleos.io",
    },
    {
      empId: 116,
      empName: "Rahul Verma",
      designation: "Backend Architect",
      stack: "Java, Microservices, MySQL",
      email: "rahul.verma@peopleos.io",
    },
    {
      empId: 117,
      empName: "Priya Nair",
      designation: "Frontend Lead",
      stack: "React, TypeScript, CSS",
      email: "priya.nair@peopleos.io",
    },
    {
      empId: 118,
      empName: "Arjun Patel",
      designation: "Cloud & DevOps Engineer",
      stack: "Docker, Kubernetes, AWS",
      email: "arjun.patel@peopleos.io",
    },
    {
      empId: 119,
      empName: "Sneha Kulkarni",
      designation: "Software Engineer",
      stack: "Spring Boot, MySQL, React",
      email: "sneha.k@peopleos.io",
    },
  ];

  const comments = ["Present", "WFH", "Present", "Checked out", "Half Day"];
  const inHours = ["09:15:00", "09:28:00", "09:45:00", "09:10:00", "10:15:00"];
  const outHours = ["18:10:00", "18:30:00", "18:05:00", "17:55:00", "14:15:00"];

  const attendance = [];
  let seq = 1;
  for (let d = 13; d >= 0; d--) {
    const dateStr = dayOffset(d);
    const count = d === 0 ? 4 : 3 + ((d + 1) % 3);
    for (let i = 0; i < Math.min(count, employees.length); i++) {
      const emp = employees[(i + d) % employees.length];
      const idx = (seq + i) % comments.length;
      const isActiveToday = d === 0 && i === 0;
      attendance.push({
        attendanceId: seq++,
        employee: emp,
        attendancedate: dateStr,
        inTime: `${dateStr}T${inHours[idx]}`,
        outTime: isActiveToday ? null : `${dateStr}T${outHours[idx]}`,
        comment: isActiveToday ? "Active Shift" : comments[idx],
      });
    }
  }

  const salaryStructures = {
    115: {
      id: 1,
      employeeId: 115,
      basicSalary: 65000,
      hra: 2300,
      otherAllowance: 4200,
      pf: 1800,
      esi: 450,
    },
    116: {
      id: 2,
      employeeId: 116,
      basicSalary: 72000,
      hra: 12000,
      otherAllowance: 6000,
      pf: 2400,
      esi: 0,
    },
    117: {
      id: 3,
      employeeId: 117,
      basicSalary: 58000,
      hra: 8000,
      otherAllowance: 3500,
      pf: 1800,
      esi: 350,
    },
  };

  const y = today.getFullYear();
  const m = today.getMonth() + 1;
  const prevM1 = m === 1 ? 12 : m - 1;
  const prevY1 = m === 1 ? y - 1 : y;
  const prevM2 = prevM1 === 1 ? 12 : prevM1 - 1;
  const prevY2 = prevM1 === 1 ? prevY1 - 1 : prevY1;
  const prevM3 = prevM2 === 1 ? 12 : prevM2 - 1;
  const prevY3 = prevM2 === 1 ? prevY2 - 1 : prevY2;

  const payrollHistory = {
    115: [
      {
        id: 1,
        employeeId: 115,
        month: prevM3,
        year: prevY3,
        totalWorkingDays: 26,
        presentDays: 25,
        absentDays: 1,
        grossSalary: 71500,
        absentDeduction: 2750,
        pf: 1800,
        esi: 450,
        netSalary: 66500,
        calculatedAt: `${prevY3}-${pad2(prevM3)}-28T18:10:00`,
      },
      {
        id: 2,
        employeeId: 115,
        month: prevM2,
        year: prevY2,
        totalWorkingDays: 26,
        presentDays: 26,
        absentDays: 0,
        grossSalary: 71500,
        absentDeduction: 0,
        pf: 1800,
        esi: 450,
        netSalary: 69250,
        calculatedAt: `${prevY2}-${pad2(prevM2)}-29T17:45:00`,
      },
      {
        id: 3,
        employeeId: 115,
        month: prevM1,
        year: prevY1,
        totalWorkingDays: 25,
        presentDays: 23,
        absentDays: 2,
        grossSalary: 71500,
        absentDeduction: 5720,
        pf: 1800,
        esi: 450,
        netSalary: 63530,
        calculatedAt: `${prevY1}-${pad2(prevM1)}-30T19:02:00`,
      },
    ],
    116: [
      {
        id: 4,
        employeeId: 116,
        month: prevM1,
        year: prevY1,
        totalWorkingDays: 25,
        presentDays: 24,
        absentDays: 1,
        grossSalary: 90000,
        absentDeduction: 3600,
        pf: 2400,
        esi: 0,
        netSalary: 84000,
        calculatedAt: `${prevY1}-${pad2(prevM1)}-30T18:40:00`,
      },
    ],
  };

  return { employees, attendance, salaryStructures, payrollHistory };
}
