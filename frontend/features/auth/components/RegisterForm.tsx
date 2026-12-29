"use client";

import "@/styles/pages/auth.css";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import {
  FormField,
  PasswordInput,
  SelectInput,
} from "@/components/ui/Input";
import { ErrorAlert, SuccessAlert } from "@/components/ui/StateBlocks";
import type { JurisdictionLevel, RegisterRequest, UserRole } from "@/types";
import {
  parseObjectIdList,
  validateRegistrationFields,
} from "@/utils/validation";
import {
  getRegistrationAreas,
  getRegistrationCategories,
  getRegistrationDepartments,
  getRegistrationLocalBodies,
  type AreaOption,
  type CategoryOption,
  type DepartmentOption,
  type LocalBodyOption,
} from "../services/registrationLookupService";
import { registerUser } from "../services/authService";
import { savePendingVerificationContacts } from "../services/verificationService";
import { AuthForm } from "./AuthForm";
import { AuthInput } from "./AuthInput";

const ROLE_OPTIONS: {
  role: UserRole;
  icon: string;
  title: string;
  summary: string;
}[] = [
  {
    role: "resident",
    icon: "👤",
    title: "Resident",
    summary: "Verify your email before signing in to report local issues.",
  },
  {
    role: "authorized",
    icon: "🛠️",
    title: "Authorized Personnel",
    summary: "Requires department, jurisdiction & MLA approval before sign-in.",
  },
  {
    role: "authorized_official",
    icon: "🏛️",
    title: "Authorized Official (MLA)",
    summary: "Requires Local Body assignment & Administrator approval.",
  },
];

const toggleSelectedId = (
  selectedIds: string,
  id: string,
  checked: boolean
) => {
  const nextIds = new Set(parseObjectIdList(selectedIds));
  if (checked) {
    nextIds.add(id);
  } else {
    nextIds.delete(id);
  }
  return Array.from(nextIds).join(",");
};

export default function RegisterForm() {
  const searchParams = useSearchParams();
  const roleParam = searchParams.get("role");
  const initialRole: UserRole =
    roleParam === "resident" ||
    roleParam === "authorized" ||
    roleParam === "authorized_official"
      ? roleParam
      : "resident";

  const [role, setRole] = useState<UserRole>(initialRole);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [designation, setDesignation] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [jurisdictionLevel, setJurisdictionLevel] =
    useState<Exclude<JurisdictionLevel, "constituency">>("ward");
  const [localBodyId, setLocalBodyId] = useState("");
  const [areaId, setAreaId] = useState("");
  const [requestedAreaIdsInput, setRequestedAreaIdsInput] = useState("");
  const [requestedCategoryIdsInput, setRequestedCategoryIdsInput] =
    useState("");

  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [localBodies, setLocalBodies] = useState<LocalBodyOption[]>([]);
  const [areas, setAreas] = useState<AreaOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [referenceLoading, setReferenceLoading] = useState(
    initialRole !== "resident"
  );
  const [localBodiesLoading, setLocalBodiesLoading] = useState(
    initialRole === "resident"
  );
  const [areasLoading, setAreasLoading] = useState(false);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [referenceError, setReferenceError] = useState("");
  const [localBodiesError, setLocalBodiesError] = useState("");
  const [areasError, setAreasError] = useState("");
  const [categoriesError, setCategoriesError] = useState("");
  const [referenceAttempt, setReferenceAttempt] = useState(0);
  const [localBodiesAttempt, setLocalBodiesAttempt] = useState(0);
  const [areasAttempt, setAreasAttempt] = useState(0);
  const [categoriesAttempt, setCategoriesAttempt] = useState(0);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [requestInfo, setRequestInfo] = useState<{
    id: string;
    status: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (role === "resident") return;

    const controller = new AbortController();

    Promise.all([
      getRegistrationDepartments(controller.signal),
    ])
      .then(([nextDepartments]) => {
        setDepartments(nextDepartments);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setReferenceError(
          error instanceof Error
            ? error.message
            : "Unable to load registration options."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setReferenceLoading(false);
      });

    return () => controller.abort();
  }, [role, referenceAttempt]);

  useEffect(() => {
    const controller = new AbortController();

    getRegistrationLocalBodies(
      controller.signal
    )
      .then(setLocalBodies)
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLocalBodiesError(
          error instanceof Error ? error.message : "Unable to load local bodies."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLocalBodiesLoading(false);
      });

    return () => controller.abort();
  }, [role, localBodiesAttempt]);

  useEffect(() => {
    const shouldLoadResidentAreas = role === "resident" && Boolean(localBodyId);
    const shouldLoadAuthorizedAreas =
      role === "authorized" &&
      jurisdictionLevel === "ward" &&
      Boolean(localBodyId);
    if (!shouldLoadResidentAreas && !shouldLoadAuthorizedAreas) {
      return;
    }

    const controller = new AbortController();

    getRegistrationAreas(
      localBodyId,
      controller.signal
    )
      .then(setAreas)
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setAreasError(
          error instanceof Error ? error.message : "Unable to load wards."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setAreasLoading(false);
      });

    return () => controller.abort();
  }, [role, jurisdictionLevel, localBodyId, areasAttempt]);

  useEffect(() => {
    if (role !== "authorized" || !departmentId) return;

    const controller = new AbortController();

    getRegistrationCategories(departmentId, controller.signal)
      .then(setCategories)
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setCategoriesError(
          error instanceof Error ? error.message : "Unable to load categories."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setCategoriesLoading(false);
      });

    return () => controller.abort();
  }, [role, departmentId, categoriesAttempt]);

  const clearFieldError = (key: string) => {
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError("");
    setSuccessMessage("");
    setRequestInfo(null);

    const commonFields = {
      name,
      email,
      phone,
      password,
      confirmPassword,
    };
    const errors =
      role === "resident"
        ? validateRegistrationFields({
            role,
            ...commonFields,
            localBodyId,
            areaId,
          })
        : role === "authorized_official"
        ? validateRegistrationFields({
            role,
            ...commonFields,
            designation,
            localBodyId,
          })
        : validateRegistrationFields({
            role,
            ...commonFields,
            designation,
            departmentId,
            jurisdictionLevel,
            localBodyId,
            requestedAreaIdsInput,
            requestedCategoryIdsInput,
          });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const payload: RegisterRequest = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      password,
      role,
    };

    if (role !== "resident") {
      payload.designation = designation.trim();
    }

    if (role === "resident") {
      payload.localBodyId = localBodyId.trim();
      payload.areaId = areaId.trim();
    }

    if (role === "authorized_official") {
      payload.localBodyId = localBodyId.trim();
    }

    if (role === "authorized") {
      payload.departmentId = departmentId.trim();
      payload.jurisdictionLevel = jurisdictionLevel;

      if (jurisdictionLevel === "ward" || jurisdictionLevel === "local_body") {
        payload.localBodyId = localBodyId.trim();
      }
      if (jurisdictionLevel === "ward") {
        payload.requestedAreaIds = parseObjectIdList(requestedAreaIdsInput);
      }
      if (requestedCategoryIdsInput.trim()) {
        payload.requestedCategoryIds = parseObjectIdList(
          requestedCategoryIdsInput
        );
      }
    }

    setLoading(true);
    try {
      const res = await registerUser(payload);
      savePendingVerificationContacts({
        email: payload.email,
      });
      setSuccessMessage(res.message);
      if (res.request) setRequestInfo(res.request);
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "Registration failed."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="ct-role-selector">
        {ROLE_OPTIONS.map((option) => {
          const selected = role === option.role;
          return (
            <button
              key={option.role}
              type="button"
              onClick={() => {
                if (role === option.role) return;
                setRole(option.role);
                setReferenceLoading(option.role !== "resident");
                setReferenceError("");
                setDepartmentId("");
                setLocalBodyId("");
                setAreaId("");
                setRequestedAreaIdsInput("");
                setRequestedCategoryIdsInput("");
                setLocalBodies([]);
                setAreas([]);
                setCategories([]);
                setLocalBodiesLoading(option.role === "resident");
                setAreasLoading(false);
                setCategoriesLoading(false);
                setLocalBodiesError("");
                setAreasError("");
                setCategoriesError("");
                setFieldErrors({});
                setServerError("");
              }}
              className={`ct-role-card ${
                selected ? "ct-role-card--selected" : ""
              }`.trim()}
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xl" aria-hidden="true">
                  {option.icon}
                </span>
                {selected && <span className="ct-role-card__dot" />}
              </div>
              <p className="ct-role-card__title">{option.title}</p>
              <p className="ct-role-card__sub">{option.summary}</p>
            </button>
          );
        })}
      </div>

      <AuthForm
        title={`Register as ${
          role === "resident"
            ? "Resident"
            : role === "authorized"
            ? "Authorized Personnel"
            : "Authorized Official (MLA)"
        }`}
        description={
          role === "resident"
            ? "Create your resident account. Verify your email before sign-in."
            : "Submit your registration request and verify your email. Access stays pending until reviewed."
        }
        onSubmit={handleSubmit}
        footer={
          <p className="text-center text-sm text-slate-500">
            Already have an account?{" "}
            <Link href="/auth/login" className="ct-auth-link">
              Sign in here
            </Link>
          </p>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <AuthInput
            id="reg-name"
            label="Full Name"
            placeholder="Enter your full name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              clearFieldError("name");
            }}
            error={fieldErrors.name}
            required
          />

          <AuthInput
            id="reg-phone"
            label="Phone Number"
            type="tel"
            placeholder="+919876543210"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              clearFieldError("phone");
            }}
            error={fieldErrors.phone}
            hint="Required · 10-15 digits"
          />
        </div>

        <AuthInput
          id="reg-email"
          label="Email Address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            clearFieldError("email");
          }}
          error={fieldErrors.email}
          required
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <PasswordInput
            id="reg-password"
            label="Password"
            autoComplete="new-password"
            placeholder="Minimum 8 characters"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              clearFieldError("password");
            }}
            error={fieldErrors.password}
            required
          />

          <PasswordInput
            id="reg-confirm-password"
            label="Confirm Password"
            autoComplete="new-password"
            placeholder="Re-enter password"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              clearFieldError("confirmPassword");
            }}
            error={fieldErrors.confirmPassword}
            required
          />
        </div>

        {role === "resident" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Local Body"
              htmlFor="reg-resident-localbody"
              error={fieldErrors.localBodyId}
              required
            >
              <SelectInput
                id="reg-resident-localbody"
                value={localBodyId}
                disabled={localBodiesLoading}
                onChange={(event) => {
                  const nextLocalBodyId = event.target.value;
                  setLocalBodyId(nextLocalBodyId);
                  setAreaId("");
                  setAreas([]);
                  setAreasLoading(Boolean(nextLocalBodyId));
                  setAreasError("");
                  clearFieldError("localBodyId");
                  clearFieldError("areaId");
                }}
              >
                <option value="">
                  {localBodiesLoading
                    ? "Loading local bodies..."
                    : localBodies.length
                    ? "Select a local body"
                    : "No active local bodies available"}
                </option>
                {localBodies.map((localBody) => (
                  <option key={localBody._id} value={localBody._id}>
                    {localBody.name} ({localBody.type})
                  </option>
                ))}
              </SelectInput>
              {localBodiesError && (
                <ErrorAlert
                  message={localBodiesError}
                  onRetry={() => {
                    setLocalBodiesLoading(true);
                    setLocalBodiesError("");
                    setLocalBodiesAttempt((attempt) => attempt + 1);
                  }}
                />
              )}
            </FormField>

            <FormField
              label="Ward / Area"
              htmlFor="reg-resident-area"
              error={fieldErrors.areaId}
              required
            >
              <SelectInput
                id="reg-resident-area"
                value={areaId}
                disabled={!localBodyId || areasLoading}
                onChange={(event) => {
                  setAreaId(event.target.value);
                  clearFieldError("areaId");
                }}
              >
                <option value="">
                  {areasLoading
                    ? "Loading wards / areas..."
                    : !localBodyId
                    ? "Select a local body first"
                    : areas.length
                    ? "Select a ward / area"
                    : "No active wards / areas available"}
                </option>
                {areas.map((area) => (
                  <option key={area._id} value={area._id}>
                    Ward {area.wardNumber} — {area.name}
                  </option>
                ))}
              </SelectInput>
              {areasError && (
                <ErrorAlert
                  message={areasError}
                  onRetry={() => {
                    setAreasLoading(true);
                    setAreasError("");
                    setAreasAttempt((attempt) => attempt + 1);
                  }}
                />
              )}
            </FormField>
          </div>
        )}

        {role !== "resident" && (
          <div className="ct-auth-official-box">
            <div className="ct-auth-official-hint">
              Select a Local Body and, for personnel, a department and
              jurisdiction. Requests are reviewed before access is activated.
            </div>

            {referenceError && (
              <ErrorAlert
                message={referenceError}
                onRetry={() => {
                  setReferenceLoading(true);
                  setReferenceError("");
                  setReferenceAttempt((attempt) => attempt + 1);
                }}
              />
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <AuthInput
                id="reg-designation"
                label="Official Designation"
                placeholder={
                  role === "authorized_official"
                    ? "e.g. Member of Legislative Assembly"
                    : "e.g. Junior Engineer"
                }
                value={designation}
                onChange={(e) => {
                  setDesignation(e.target.value);
                  clearFieldError("designation");
                }}
                error={fieldErrors.designation}
                required
              />
              {role === "authorized_official" && (
                <FormField label="Local Body" htmlFor="reg-official-localbody" error={fieldErrors.localBodyId} required>
                  <SelectInput id="reg-official-localbody" value={localBodyId} disabled={localBodiesLoading} onChange={(event) => { setLocalBodyId(event.target.value); clearFieldError("localBodyId"); }}>
                    <option value="">{localBodiesLoading ? "Loading local bodies..." : localBodies.length ? "Select a local body" : "No active local bodies available"}</option>
                    {localBodies.map((localBody) => <option key={localBody._id} value={localBody._id}>{localBody.name} ({localBody.type})</option>)}
                  </SelectInput>
                </FormField>
              )}
            </div>

            {role === "authorized" && (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    label="Department / Responsible Authority"
                    htmlFor="reg-department"
                    error={fieldErrors.departmentId}
                    required
                  >
                    <SelectInput
                      id="reg-department"
                      value={departmentId}
                      disabled={referenceLoading}
                      onChange={(e) => {
                        const nextDepartmentId = e.target.value;
                        setDepartmentId(nextDepartmentId);
                        setCategories([]);
                        setRequestedCategoryIdsInput("");
                        setCategoriesLoading(Boolean(nextDepartmentId));
                        setCategoriesError("");
                        clearFieldError("departmentId");
                        clearFieldError("requestedCategoryIds");
                      }}
                    >
                      <option value="">
                        {referenceLoading
                          ? "Loading departments..."
                          : departments.length
                          ? "Select a department"
                          : "No active departments available"}
                      </option>
                      {departments.map((department) => (
                        <option key={department._id} value={department._id}>
                          {department.name}
                        </option>
                      ))}
                    </SelectInput>
                  </FormField>

                  <FormField
                    label="Jurisdiction Level"
                    htmlFor="reg-jurisdiction"
                    required
                  >
                    <SelectInput
                      id="reg-jurisdiction"
                      value={jurisdictionLevel}
                      onChange={(e) => {
                        const nextLevel = e.target.value as Exclude<JurisdictionLevel, "constituency">;
                        setJurisdictionLevel(nextLevel);
                        setRequestedAreaIdsInput("");
                        setAreas([]);
                        setAreasLoading(
                          nextLevel === "ward" && Boolean(localBodyId)
                        );
                        setAreasError("");
                        clearFieldError("localBodyId");
                        clearFieldError("requestedAreaIds");
                      }}
                    >
                      <option value="ward">Ward Level</option>
                      <option value="local_body">Local Body Level</option>
                    </SelectInput>
                  </FormField>
                </div>

                {(jurisdictionLevel === "ward" ||
                  jurisdictionLevel === "local_body") && (
                  <FormField
                    label="Local Body"
                    htmlFor="reg-localbody"
                    error={fieldErrors.localBodyId}
                    required
                  >
                    <SelectInput
                      id="reg-localbody"
                      value={localBodyId}
                      disabled={localBodiesLoading}
                      onChange={(e) => {
                        const nextLocalBodyId = e.target.value;
                        setLocalBodyId(nextLocalBodyId);
                        setRequestedAreaIdsInput("");
                        setAreas([]);
                        setAreasLoading(
                          jurisdictionLevel === "ward" &&
                            Boolean(nextLocalBodyId)
                        );
                        setAreasError("");
                        clearFieldError("localBodyId");
                        clearFieldError("requestedAreaIds");
                      }}
                    >
                      <option value="">
                        {localBodiesLoading
                          ? "Loading local bodies..."
                          : localBodies.length
                          ? "Select a local body"
                          : "No active local bodies available"}
                      </option>
                      {localBodies.map((localBody) => (
                        <option key={localBody._id} value={localBody._id}>
                          {localBody.name} ({localBody.type})
                        </option>
                      ))}
                    </SelectInput>
                    {localBodiesError && (
                      <ErrorAlert
                        message={localBodiesError}
                        onRetry={() => {
                          setLocalBodiesLoading(true);
                          setLocalBodiesError("");
                          setLocalBodiesAttempt((attempt) => attempt + 1);
                        }}
                      />
                    )}
                  </FormField>
                )}

                {jurisdictionLevel === "ward" && (
                  <FormField
                    label="Wards / Areas"
                    error={fieldErrors.requestedAreaIds}
                    hint="Select every ward covered by this request."
                    required
                  >
                    <div className="space-y-2">
                      {areasLoading ? (
                        <p className="ct-field__hint">Loading wards...</p>
                      ) : areas.length > 0 ? (
                        areas.map((area) => {
                          const checked = parseObjectIdList(
                            requestedAreaIdsInput
                          ).includes(area._id);
                          return (
                            <label
                              key={area._id}
                              className="flex items-center gap-2 text-sm text-slate-700"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  setRequestedAreaIdsInput((selectedIds) =>
                                    toggleSelectedId(
                                      selectedIds,
                                      area._id,
                                      e.target.checked
                                    )
                                  );
                                  clearFieldError("requestedAreaIds");
                                }}
                              />
                              Ward {area.wardNumber} — {area.name}
                            </label>
                          );
                        })
                      ) : (
                        <p className="ct-field__hint">
                          {localBodyId
                            ? "No active wards are available for this local body."
                            : "Select a local body to view its wards."}
                        </p>
                      )}
                    </div>
                    {areasError && (
                      <ErrorAlert
                        message={areasError}
                        onRetry={() => {
                          setAreasLoading(true);
                          setAreasError("");
                          setAreasAttempt((attempt) => attempt + 1);
                        }}
                      />
                    )}
                  </FormField>
                )}

                <FormField
                  label="Complaint Issue Types (Optional)"
                  error={fieldErrors.requestedCategoryIds}
                  hint="Select the issue types this department or authority can handle. These are separate from your department choice."
                >
                  <div className="space-y-2">
                    {categoriesLoading ? (
                      <p className="ct-field__hint">Loading categories...</p>
                    ) : categories.length > 0 ? (
                      categories.map((category) => {
                        const checked = parseObjectIdList(
                          requestedCategoryIdsInput
                        ).includes(category._id);
                        return (
                          <label
                            key={category._id}
                            className="flex items-center gap-2 text-sm text-slate-700"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setRequestedCategoryIdsInput((selectedIds) =>
                                  toggleSelectedId(
                                    selectedIds,
                                    category._id,
                                    e.target.checked
                                  )
                                );
                                clearFieldError("requestedCategoryIds");
                              }}
                            />
                            {category.name}
                          </label>
                        );
                      })
                    ) : (
                      <p className="ct-field__hint">
                        {departmentId
                          ? "No active categories are available for this department."
                          : "Select a department to view its categories."}
                      </p>
                    )}
                  </div>
                  {categoriesError && (
                    <ErrorAlert
                      message={categoriesError}
                      onRetry={() => {
                        setCategoriesLoading(true);
                        setCategoriesError("");
                        setCategoriesAttempt((attempt) => attempt + 1);
                      }}
                    />
                  )}
                </FormField>
              </>
            )}
          </div>
        )}

        {serverError && <ErrorAlert message={serverError} />}

        {successMessage && (
          <div className="space-y-3">
            <SuccessAlert message={successMessage} />
            {requestInfo && (
              <div className="ct-auth-note">
                Request ID: <code className="font-mono">{requestInfo.id}</code> ·
                Status:{" "}
                <strong className="uppercase">{requestInfo.status}</strong>
              </div>
            )}
            <Link
              href="/auth/verify"
              className="ct-btn ct-btn--soft ct-btn--md ct-btn--full"
            >
              Verify Email &amp; Phone →
            </Link>
          </div>
        )}

        <Button type="submit" loading={loading} fullWidth>
          {loading
            ? "Creating account..."
            : role === "resident"
            ? "Create Resident Account"
            : "Submit Registration Request"}
        </Button>
      </AuthForm>
    </div>
  );
}
