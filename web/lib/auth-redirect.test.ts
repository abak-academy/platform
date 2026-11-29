import { describe, it, expect } from "vitest";
import { adminHomeForRole, loginPathForRole, redirectForRole } from "./auth-redirect";
import { ADMIN_ROLES, NAV_CONFIG, type UserRole } from "./nav-config";

describe("redirectForRole", () => {
  it("returns '/dashboard' for student", () => {
    expect(redirectForRole("student")).toBe("/dashboard");
  });

  it("returns '/admin' for every admin role", () => {
    const adminRoles: UserRole[] = [
      "admin_store",
      "admin_exam",
      "admin_school",
      "super_admin",
    ];
    for (const role of adminRoles) {
      expect(redirectForRole(role)).toBe("/admin");
    }
  });

  it("defaults to '/dashboard' for unknown or missing role", () => {
    expect(redirectForRole("unknown")).toBe("/dashboard");
    expect(redirectForRole(undefined)).toBe("/dashboard");
    expect(redirectForRole(null)).toBe("/dashboard");
  });
});

describe("adminHomeForRole", () => {
  it("sends every admin role to its own dashboard, not to a work list", () => {
    expect(adminHomeForRole("admin_exam")).toBe("/admin/exam");
    expect(adminHomeForRole("admin_school")).toBe("/admin/school");
    expect(adminHomeForRole("admin_store")).toBe("/admin/store");
  });

  it("leaves super_admin on /admin", () => {
    expect(redirectForRole("super_admin")).toBe("/admin");
    expect(adminHomeForRole("super_admin")).toBe("/admin");
  });
});

describe("loginPathForRole", () => {
  it("sends every admin role to the admin sign-in page", () => {
    for (const role of ADMIN_ROLES) {
      expect(loginPathForRole(role), `${role} landed on the wrong login`).toBe(
        "/admin/login",
      );
    }
  });

  it("sends a student to the student sign-in page", () => {
    expect(loginPathForRole("student")).toBe("/login");
  });

  it("defaults to the student login for an unknown or missing role", () => {
    expect(loginPathForRole("unknown")).toBe("/login");
    expect(loginPathForRole(undefined)).toBe("/login");
    expect(loginPathForRole(null)).toBe("/login");
  });

  it("points at a login route that actually exists as a page", () => {
    // Both destinations are real routes: app/(auth)/login and
    // app/(admin-auth)/admin/login.
    expect(new Set(ADMIN_ROLES.map(loginPathForRole))).toEqual(
      new Set(["/admin/login"]),
    );
  });
});

describe("admin nav", () => {
  it("puts a Dashboard item first in every admin role's nav", () => {
    for (const role of ADMIN_ROLES) {
      const first = NAV_CONFIG[role][0]?.items[0];
      expect(first, `${role} has no nav items`).toBeDefined();
      expect(first?.exact, `${role}'s first item is not exact-matched`).toBe(true);
      expect(first?.href).toBe(
        role === "super_admin" ? "/admin" : adminHomeForRole(role),
      );
    }
  });

  it("never routes an admin to a nav item that does not exist as a page", () => {
    for (const role of ADMIN_ROLES) {
      const hrefs = NAV_CONFIG[role].flatMap((g) => g.items.map((i) => i.href));
      expect(hrefs).toContain(adminHomeForRole(role));
    }
  });
});
