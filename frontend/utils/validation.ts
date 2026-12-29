const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?[0-9]{10,15}$/;
const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_REGEX.test(value.trim());
}

export function isValidPhone(value: string): boolean {
  return PHONE_REGEX.test(value.trim());
}

export function isValidObjectId(value: string): boolean {
  return OBJECT_ID_REGEX.test(value.trim());
}

export function parseObjectIdList(raw: string): string[] {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function validateLoginFields(input: {
  email: string;
  password: string;
}): { email?: string; password?: string } {
  const errors: { email?: string; password?: string } = {};

  if (!input.email.trim()) {
    errors.email = "Email address is required.";
  } else if (!isValidEmail(input.email)) {
    errors.email = "Please enter a valid email address.";
  }

  if (!input.password) {
    errors.password = "Password is required.";
  }

  return errors;
}

interface RegistrationCommonFormInput {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

export type RegistrationFormInput =
  | (RegistrationCommonFormInput & {
      role: "resident";
      localBodyId: string;
      areaId: string;
    })
  | (RegistrationCommonFormInput & {
      role: "authorized_official";
      designation: string;
      localBodyId: string;
    })
  | (RegistrationCommonFormInput & {
      role: "authorized";
      designation: string;
      departmentId: string;
      jurisdictionLevel: "ward" | "local_body";
      localBodyId: string;
      requestedAreaIdsInput: string;
      requestedCategoryIdsInput: string;
    });

export function validateRegistrationFields(
  input: RegistrationFormInput
): Record<string, string> {
  const errors: Record<string, string> = {};
  const trimmedName = input.name.trim();
  const trimmedEmail = input.email.trim();
  const trimmedPhone = input.phone.trim();

  if (!trimmedName) {
    errors.name = "Full name is required.";
  } else if (trimmedName.length > 100) {
    errors.name = "Name cannot exceed 100 characters.";
  }

  if (!trimmedEmail) {
    errors.email = "Email address is required.";
  } else if (!isValidEmail(trimmedEmail)) {
    errors.email = "Please provide a valid email address.";
  }

  if (!trimmedPhone) {
    errors.phone = "Phone number is required.";
  } else if (!isValidPhone(trimmedPhone)) {
    errors.phone = "Enter 10 to 15 digits (optional leading +).";
  }

  if (!input.password) {
    errors.password = "Password is required.";
  } else if (input.password.length < 8) {
    errors.password = "Password must contain at least 8 characters.";
  }

  if (input.password !== input.confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  if (input.role !== "resident") {
    if (!input.designation.trim()) {
      errors.designation = "Designation is required for official accounts.";
    }
  }

  if (input.role === "authorized_official") {
    if (!input.localBodyId.trim()) errors.localBodyId = "Select a Local Body.";
    else if (!isValidObjectId(input.localBodyId)) errors.localBodyId = "Select a valid Local Body.";
  }

  if (input.role === "resident") {
    if (!input.localBodyId.trim()) {
      errors.localBodyId = "Select a Local Body.";
    } else if (!isValidObjectId(input.localBodyId)) {
      errors.localBodyId = "Select a valid Local Body.";
    }

    if (!input.areaId.trim()) {
      errors.areaId = "Select a Ward / Area.";
    } else if (!isValidObjectId(input.areaId)) {
      errors.areaId = "Select a valid Ward / Area.";
    }
  }

  if (input.role === "authorized") {
    if (!input.departmentId.trim()) {
      errors.departmentId = "Department ID is required.";
    } else if (!isValidObjectId(input.departmentId)) {
      errors.departmentId =
        "Enter a valid 24-character MongoDB Department ObjectId.";
    }

    if (
      (input.jurisdictionLevel === "ward" ||
        input.jurisdictionLevel === "local_body") &&
      !input.localBodyId.trim()
    ) {
      errors.localBodyId =
        "Local Body ID is required for ward or local-body jurisdiction.";
    } else if (
      input.localBodyId.trim() &&
      !isValidObjectId(input.localBodyId)
    ) {
      errors.localBodyId =
        "Enter a valid 24-character MongoDB LocalBody ObjectId.";
    }

    if (input.jurisdictionLevel === "ward") {
      const areaIds = parseObjectIdList(input.requestedAreaIdsInput);
      if (areaIds.length === 0) {
        errors.requestedAreaIds =
          "At least one Ward/Area ID is required for ward-level jurisdiction.";
      } else if (areaIds.some((id) => !isValidObjectId(id))) {
        errors.requestedAreaIds =
          "All Area IDs must be valid 24-character MongoDB ObjectIds.";
      }
    }

    if (input.requestedCategoryIdsInput.trim()) {
      const catIds = parseObjectIdList(input.requestedCategoryIdsInput);
      if (catIds.some((id) => !isValidObjectId(id))) {
        errors.requestedCategoryIds =
          "All Category IDs must be valid 24-character MongoDB ObjectIds.";
      }
    }
  }

  return errors;
}
