import { describe, expect, it } from "vitest";
import { ageOn, beneficiaryEditSchema, beneficiarySchema, isRealDate, registerSchema, userCreateSchema, userEditSchema } from "@/lib/validators";

const valid = {
  firstName: "Maria",
  lastName: "Reyes",
  birthDate: "1950-01-01",
  sex: "F",
  address: "1 Test St",
  barangay: "Poblacion",
  oscaIdNo: "OSCA-1",
};

describe("ageOn", () => {
  it("counts the birthday only once it has passed", () => {
    const now = new Date("2026-06-15");
    expect(ageOn(new Date("1966-06-16"), now)).toBe(59);
    expect(ageOn(new Date("1966-06-15"), now)).toBe(60);
  });
});

describe("beneficiarySchema", () => {
  it("accepts a valid senior", () => {
    expect(beneficiarySchema.safeParse(valid).success).toBe(true);
  });
  it("rejects age below 60 (T06)", () => {
    const young = new Date();
    young.setFullYear(young.getFullYear() - 59);
    const r = beneficiarySchema.safeParse({ ...valid, birthDate: young.toISOString().slice(0, 10) });
    expect(r.success).toBe(false);
  });
  it("rejects a missing OSCA ID and required fields (T05)", () => {
    const r = beneficiarySchema.safeParse({ ...valid, oscaIdNo: "", firstName: " " });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(Object.keys(r.error.flatten().fieldErrors)).toEqual(expect.arrayContaining(["oscaIdNo", "firstName"]));
    }
  });
});

describe("registerSchema", () => {
  const full = {
    ...valid,
    birthplace: "Cebu City",
    civilStatus: "Single",
    contactNo: "09170000000",
    city: "Cebu City",
    province: "Cebu",
    emergencyName: "Ana",
    emergencyRelationship: "Child",
    emergencyMobile: "09170000001",
    idType: "OSCA ID",
    placeOfIssue: "Cebu City",
    issueDate: "2020-01-15",
  };
  it("accepts a full registration with optional email and expiry left empty", () => {
    expect(registerSchema.safeParse({ ...full, email: "", expiryDate: "" }).success).toBe(true);
  });
  it("rejects a badly written email address", () => {
    expect(registerSchema.safeParse({ ...full, email: "ana@" }).success).toBe(false);
  });
  it("rejects a missing emergency contact", () => {
    expect(registerSchema.safeParse({ ...full, emergencyName: "" }).success).toBe(false);
  });

  describe("beneficiaryEditSchema", () => {
    const edit = { ...full, city: undefined, province: undefined };
    it("accepts an edit with every registration field and a reason, without city and province", () => {
      expect(beneficiaryEditSchema.safeParse({ ...edit, reason: "Corrected email" }).success).toBe(true);
    });
    it("needs a reason and keeps the registration rules", () => {
      const r = beneficiaryEditSchema.safeParse({ ...edit, reason: " ", email: "ana@", birthplace: "" });
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(Object.keys(r.error.flatten().fieldErrors)).toEqual(expect.arrayContaining(["reason", "email", "birthplace"]));
      }
    });
  });
});

describe("userCreateSchema", () => {
  it("requires a password of at least 8 characters", () => {
    const r = userCreateSchema.safeParse({ username: "abc", fullName: "A B", role: "STAFF", password: "short" });
    expect(r.success).toBe(false);
    const ok = userCreateSchema.safeParse({ username: "abc", fullName: "A B", role: "STAFF", password: "12345678" });
    expect(ok.success).toBe(true);
  });
});

describe("userEditSchema", () => {
  const base = { fullName: "A B", role: "STAFF", isActive: true };
  it("keeps the current password when the field is left empty", () => {
    expect(userEditSchema.safeParse({ ...base, password: "" }).success).toBe(true);
  });
  it("rejects a new password shorter than 8 characters", () => {
    expect(userEditSchema.safeParse({ ...base, password: "1234567" }).success).toBe(false);
  });
});

describe("calendar dates", () => {
  const full = {
    ...valid,
    birthplace: "Cebu City",
    civilStatus: "Single",
    contactNo: "09170000000",
    city: "Cebu City",
    province: "Cebu",
    emergencyName: "Ana",
    emergencyRelationship: "Child",
    emergencyMobile: "09170000001",
    idType: "OSCA ID",
    placeOfIssue: "Cebu City",
    issueDate: "2020-01-15",
  };
  const fieldErrors = (input: object) => {
    const r = registerSchema.safeParse(input);
    return r.success ? {} : r.error.flatten().fieldErrors;
  };

  it("isRealDate rejects a day that does not exist", () => {
    expect(isRealDate("2026-02-30")).toBe(false);
    expect(isRealDate("2024-02-29")).toBe(true);
    expect(isRealDate("2026-2-3")).toBe(false);
  });
  it("rejects 30 February as a birth date or issue date", () => {
    expect(fieldErrors({ ...full, birthDate: "1950-02-30" })).toHaveProperty("birthDate");
    expect(fieldErrors({ ...full, issueDate: "2020-02-30" })).toHaveProperty("issueDate");
  });
  it("rejects an ID that expires before it was issued or is issued in the future", () => {
    expect(fieldErrors({ ...full, expiryDate: "2019-12-31" })).toHaveProperty("expiryDate");
    expect(fieldErrors({ ...full, issueDate: "2999-01-01" })).toHaveProperty("issueDate");
    expect(registerSchema.safeParse({ ...full, expiryDate: "2030-01-15" }).success).toBe(true);
  });
  it("applies the same ID date rules to an edit", () => {
    const edit = { ...full, city: undefined, province: undefined, reason: "Fix", expiryDate: "2019-12-31" };
    expect(beneficiaryEditSchema.safeParse(edit).success).toBe(false);
  });
  it("rejects text over the length limit", () => {
    expect(fieldErrors({ ...full, address: "x".repeat(201) })).toHaveProperty("address");
  });
});
