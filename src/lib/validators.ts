import { z } from "zod";
import { MIN_AGE } from "./constants";
import { isoDate } from "./format";

export function ageOn(birthDate: Date, now = new Date()): number {
  let age = now.getFullYear() - birthDate.getFullYear();
  const beforeBirthday =
    now.getMonth() < birthDate.getMonth() ||
    (now.getMonth() === birthDate.getMonth() && now.getDate() < birthDate.getDate());
  if (beforeBirthday) age--;
  return age;
}

// A real calendar date as YYYY-MM-DD. Date.parse alone accepts 2026-02-30 and moves it to 2 March.
export function isRealDate(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

// Longest free text the forms accept, so one field cannot fill the database
const MAX_TEXT = 200;
const MAX_NOTE = 500;

const required = (label: string) =>
  z.string().trim().min(1, `${label} is required`).max(MAX_TEXT, `${label} must be ${MAX_TEXT} characters or fewer`);

export const beneficiarySchema = z.object({
  firstName: required("First name"),
  middleName: z.string().trim().max(MAX_TEXT).optional(),
  lastName: required("Last name"),
  birthDate: z
    .string()
    .min(1, "Birth date is required")
    .refine(isRealDate, "Enter a valid date")
    .refine((v) => ageOn(new Date(v)) >= MIN_AGE, `Applicant must be at least ${MIN_AGE} years old`),
  sex: z.enum(["M", "F"], { message: "Sex is required" }),
  address: required("Address"),
  barangay: required("Barangay"),
  contactNo: z.string().trim().max(MAX_TEXT).optional(),
  oscaIdNo: required("OSCA ID number"),
});
export type BeneficiaryInput = z.infer<typeof beneficiarySchema>;

const isDate = isRealDate;

// Everything the registration wizard collects. City and province are saved inside the address.
const registerBase = beneficiarySchema.extend({
  suffix: z.string().trim().max(MAX_TEXT).optional(),
  birthplace: required("Birthplace"),
  civilStatus: required("Civil status"),
  contactNo: required("Mobile number"),
  email: z
    .string()
    .trim()
    .max(MAX_TEXT)
    .optional()
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email address"),
  city: required("City / municipality"),
  province: required("Province"),
  emergencyName: required("Contact name"),
  emergencyRelationship: required("Relationship"),
  emergencyMobile: required("Mobile number"),
  idType: required("ID type"),
  placeOfIssue: required("Place of issue"),
  issueDate: required("Issue date").refine(isDate, "Enter a valid date"),
  expiryDate: z
    .string()
    .optional()
    .refine((v) => !v || isDate(v), "Enter a valid date"),
});

// The ID cannot be issued in the future or expire before it was issued.
function checkIdDates(v: { issueDate: string; expiryDate?: string }, ctx: z.RefinementCtx) {
  if (isRealDate(v.issueDate) && v.issueDate > isoDate(new Date())) {
    ctx.addIssue({ code: "custom", path: ["issueDate"], message: "Issue date cannot be in the future" });
  }
  if (v.expiryDate && isRealDate(v.issueDate) && isRealDate(v.expiryDate) && v.expiryDate < v.issueDate) {
    ctx.addIssue({ code: "custom", path: ["expiryDate"], message: "Expiry date cannot be before the issue date" });
  }
}

export const registerSchema = registerBase.superRefine(checkIdDates);
export type RegisterInput = z.infer<typeof registerSchema>;

// An edited record must still belong to a senior citizen, so the registration rules apply here too.
// City and province were saved inside the address, so the address is edited as one field.
export const beneficiaryEditSchema = registerBase
  .omit({ city: true, province: true })
  .extend({ reason: required("Reason for change") })
  .superRefine(checkIdDates);

export const loginSchema = z.object({
  username: required("Username"),
  password: z.string().min(1, "Password is required"),
});

const passwordRule = z.string().min(8, "Password must be at least 8 characters");

export const userCreateSchema = z.object({
  username: z.string().trim().min(3, "Username must be at least 3 characters"),
  fullName: required("Full name"),
  role: z.enum(["STAFF", "ADMIN"]),
  password: passwordRule,
});

export const userEditSchema = z.object({
  fullName: required("Full name"),
  role: z.enum(["STAFF", "ADMIN"]),
  isActive: z.boolean(),
  password: passwordRule.optional().or(z.literal("")),
});

export const embeddingSchema = z.array(z.number()).min(64).max(4096);

// Why an Administrator saved a face that matched another record (a different person)
export const overrideReasonSchema = required("Reason").max(MAX_NOTE, "Keep the reason under 500 characters");
