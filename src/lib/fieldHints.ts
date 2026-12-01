// Help lines and example placeholders for the beneficiary fields. Register and Edit record both read
// this file so the two forms always give the same guidance.
type FieldGuide = { hint: string; example?: string };

export const BENEFICIARY_FIELDS = {
  firstName: { hint: "As written on the OSCA ID.", example: "Juan" },
  middleName: { hint: "Leave blank if the beneficiary has none.", example: "Santos" },
  lastName: { hint: "As written on the OSCA ID.", example: "Dela Cruz" },
  suffix: { hint: "Jr., Sr. or III, if the name has one.", example: "Jr." },
  birthDate: { hint: "Must be 60 years old or older." },
  birthplace: { hint: "City or town of birth.", example: "Cebu City" },
  sex: { hint: "As written on the OSCA ID." },
  civilStatus: { hint: "The beneficiary's current status." },
  contactNo: { hint: "The beneficiary's mobile number, for example 09171234567.", example: "09171234567" },
  email: { hint: "Optional. Leave blank if the beneficiary has none.", example: "juan.delacruz@example.com" },
  address: { hint: "House number and street, or sitio or purok.", example: "12 Mabini Street" },
  fullAddress: { hint: "House and street, then city and province, separated by commas.", example: "12 Mabini Street, Cebu City, Cebu" },
  barangay: { hint: "The barangay where the beneficiary lives now." },
  city: { hint: "City or municipality of the home address.", example: "Cebu City" },
  province: { hint: "Province of the home address.", example: "Cebu" },
  emergencyName: { hint: "A family member or person to call in an emergency.", example: "Ana Dela Cruz" },
  emergencyRelationship: { hint: "How this person is related to the beneficiary.", example: "Daughter" },
  emergencyMobile: { hint: "The emergency contact's mobile number.", example: "09181234567" },
  idType: { hint: "The ID the beneficiary showed." },
  oscaIdNo: { hint: "Copy it exactly as printed on the ID.", example: "0123-4567-890" },
  placeOfIssue: { hint: "The city or office that issued the ID.", example: "Cebu City" },
  issueDate: { hint: "The date printed on the ID." },
  expiryDate: { hint: "Leave blank if the ID has no expiry date." },
  reason: { hint: "Say what changed and why. It is saved in the change log.", example: "Moved to a new address in the same barangay" },
} satisfies Record<string, FieldGuide>;
