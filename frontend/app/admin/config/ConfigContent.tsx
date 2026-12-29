"use client";

import "@/styles/pages/admin.css";
import "@/styles/pages/workspace.css";
import { useCallback, useState, type FormEvent } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge, formatStatusLabel, statusBadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { FormField, SelectInput, TextArea, TextInput } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
  SuccessAlert,
} from "@/components/ui/StateBlocks";
import {
  createAdminMasterData,
  deactivateAdminMasterData,
  getAdminAuditLogs,
  getAdminMasterData,
  updateAdminMasterData,
  type AdminMasterDataPayload,
} from "@/features/admin/services/adminService";
import { useAsyncData } from "@/hooks/useAsyncData";
import type {
  AdminAuditLogItem,
  AdminAuditLogsResponse,
  AdminMasterDataListResponse,
  AdminMasterDataRecord,
  AdminMasterDataResource,
} from "@/types";
import { formatDate, getPopulatedName } from "@/utils/formatters";

type ConfigTab = AdminMasterDataResource | "audit-logs";
type ConfigFieldName = keyof AdminMasterDataRecord;

interface ConfigField {
  name: ConfigFieldName;
  label: string;
  type?: "text" | "number" | "textarea" | "select" | "multiselect" | "hidden";
  required?: boolean;
  options?: { value: string; label: string }[];
}

type ConfigPageData =
  | { kind: "records"; response: AdminMasterDataListResponse }
  | { kind: "audit"; response: AdminAuditLogsResponse };

const TABS: { id: ConfigTab; label: string }[] = [
  { id: "local-bodies", label: "Local Bodies" },
  { id: "areas", label: "Wards / Areas" },
  { id: "departments", label: "Departments" },
  { id: "categories", label: "Categories" },
  { id: "audit-logs", label: "Audit Log" },
];

const RESOURCE_LABELS: Record<AdminMasterDataResource, string> = {
  constituencies: "Constituency",
  "local-bodies": "Local Body",
  areas: "Ward / Area",
  departments: "Department",
  categories: "Category",
};

const FIELDS: Record<AdminMasterDataResource, ConfigField[]> = {
  constituencies: [
    { name: "name", label: "Constituency name" },
    { name: "constituencyCode", label: "Constituency code" },
    { name: "district", label: "District" },
    { name: "state", label: "State" },
  ],
  "local-bodies": [
    { name: "name", label: "Local body name" },
    {
      name: "type",
      label: "Local body type",
      type: "select",
      options: [
        { value: "Grama Panchayat", label: "Grama Panchayat" },
        { value: "Block Panchayat", label: "Block Panchayat" },
        { value: "District Panchayat", label: "District Panchayat" },
        { value: "Municipality", label: "Municipality" },
        { value: "Municipal Corporation", label: "Municipal Corporation" },
      ],
    },
    { name: "code", label: "Local body code", required: false },
    { name: "wardCount", label: "Ward count", type: "number" },
    { name: "district", label: "District" },
    { name: "state", label: "State" },
  ],
  areas: [
    { name: "name", label: "Ward / area name" },
    { name: "wardNumber", label: "Ward number", type: "number" },
    { name: "localBodyId", label: "Local body", type: "select" },
    { name: "district", label: "District" },
    { name: "state", label: "State" },
    { name: "pincode", label: "PIN code", required: false },
  ],
  departments: [
    { name: "name", label: "Department name" },
    { name: "code", label: "Department code" },
    { name: "description", label: "Description", type: "textarea", required: false },
  ],
  categories: [
    { name: "name", label: "Issue type / category name" },
    { name: "departmentId", label: "Default responsible authority", type: "select" },
    { name: "sharedDepartmentIds", label: "Additional responsible authorities", type: "multiselect", required: false },
    { name: "resolutionTime", label: "Resolution time", type: "number" },
    {
      name: "resolutionTimeUnit",
      label: "Resolution time unit",
      type: "select",
      options: [
        { value: "hours", label: "Hours" },
        { value: "days", label: "Days" },
      ],
    },
    { name: "icon", label: "Icon name (optional)", required: false },
    { name: "description", label: "Description", type: "textarea", required: false },
  ],
};

const getInputValue = (value: unknown): string => {
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  if (value && typeof value === "object" && "_id" in value) {
    return String(value._id);
  }
  if (Array.isArray(value)) {
    return value.map((item) => getInputValue(item)).filter(Boolean).join(",");
  }
  return "";
};

const fetchAllMasterData = async (resource: AdminMasterDataResource) => {
  const first = await getAdminMasterData(resource, { page: 1, limit: 100 });
  if (first.totalPages <= 1) return first.data;
  const remaining = await Promise.all(
    Array.from({ length: first.totalPages - 1 }, (_, index) =>
      getAdminMasterData(resource, { page: index + 2, limit: 100 })
    )
  );
  return [...first.data, ...remaining.flatMap((page) => page.data)];
};

export default function AdminConfigPage() {
  const [activeTab, setActiveTab] = useState<ConfigTab>("local-bodies");
  const [statusFilter, setStatusFilter] = useState<"" | "true" | "false">("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] =
    useState<AdminMasterDataRecord | null>(null);
  const [formValues, setFormValues] = useState<
    Partial<Record<ConfigFieldName, string>>
  >({});
  const [formError, setFormError] = useState("");
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [mutatingId, setMutatingId] = useState("");

  const fetchPage = useCallback(async (): Promise<ConfigPageData> => {
    if (activeTab === "audit-logs") {
      return {
        kind: "audit",
        response: await getAdminAuditLogs({
          q: search,
          page,
          limit: 10,
        }),
      };
    }
    return {
      kind: "records",
      response: await getAdminMasterData(activeTab, {
        q: search,
        isActive: statusFilter === "" ? undefined : statusFilter === "true",
        page,
        limit: 10,
      }),
    };
  }, [activeTab, search, statusFilter, page]);
  const {
    data,
    loading,
    error,
    refresh,
    setLoading,
  } = useAsyncData(fetchPage, "Failed to load platform configuration.");

  const fetchReferences = useCallback(async () => {
    const [localBodies, departments] = await Promise.all([
      fetchAllMasterData("local-bodies"),
      fetchAllMasterData("departments"),
    ]);
    return { localBodies, departments };
  }, []);
  const {
    data: references,
    loading: referencesLoading,
    error: referenceError,
    refresh: refreshReferences,
  } = useAsyncData(fetchReferences, "Failed to load configuration references.");

  const records = data?.kind === "records" ? data.response.data : [];
  const auditLogs = data?.kind === "audit" ? data.response.data : [];
  const total = data?.response.total ?? 0;
  const totalPages = data?.response.totalPages ?? 1;
  const resource = activeTab === "audit-logs" ? null : activeTab;

  const refreshConfiguration = async () => {
    await Promise.all([refresh(), refreshReferences()]);
  };

  const changeTab = (tab: ConfigTab) => {
    setLoading(true);
    setActiveTab(tab);
    setPage(1);
    setStatusFilter("");
    setSuccessMessage("");
    setActionError("");
  };

  const openCreateForm = () => {
    if (!resource) return;
    setEditingRecord(null);
    setFormValues(
      resource === "categories" ? { resolutionTimeUnit: "days" } : {}
    );
    setFormError("");
    setIsFormOpen(true);
  };

  const openEditForm = (record: AdminMasterDataRecord) => {
    if (!resource) return;
    const values: Partial<Record<ConfigFieldName, string>> = {};
    FIELDS[resource].forEach((field) => {
      values[field.name] = getInputValue(record[field.name]);
    });
    setEditingRecord(record);
    setFormValues(values);
    setFormError("");
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingRecord(null);
    setFormValues({});
    setFormError("");
  };

  const setFieldValue = (name: ConfigFieldName, value: string) => {
    if (!resource) return;
    setFormValues((current) => {
      const next = { ...current, [name]: value };
      if (resource === "areas" && name === "localBodyId") {
        const localBody = references?.localBodies.find(
          (item) => item._id === value
        );
        next.district = localBody?.district ?? "";
        next.state = localBody?.state ?? "";
      }
      if (resource === "categories" && name === "departmentId") {
        next.sharedDepartmentIds = (current.sharedDepartmentIds ?? "")
          .split(",")
          .filter((id) => id && id !== value)
          .join(",");
      }
      return next;
    });
  };

  const getFieldOptions = (field: ConfigField) => {
    if (field.options) return field.options;
    if (resource === "areas" && field.name === "localBodyId") {
      return (references?.localBodies ?? [])
        .filter((item) => item.isActive || item._id === formValues.localBodyId)
        .map((item) => ({
          value: item._id,
          label: `${item.name}${item.isActive ? "" : " (inactive)"}`,
        }));
    }
    if (resource === "categories" && (field.name === "departmentId" || field.name === "sharedDepartmentIds")) {
      return (references?.departments ?? [])
        .filter((item) => item.isActive || item._id === formValues.departmentId || (formValues.sharedDepartmentIds ?? "").split(",").includes(item._id))
        .map((item) => ({
          value: item._id,
          label: `${item.name}${item.isActive ? "" : " (inactive)"}`,
        }));
    }
    return [];
  };

  const submitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!resource) return;
    const payload: AdminMasterDataPayload = {};
    let validationMessage = "";
    FIELDS[resource].forEach((field) => {
      if (field.type === "hidden") return;
      const value = formValues[field.name]?.trim() ?? "";
      if (field.type === "multiselect") {
        payload[field.name] = value.split(",").map((id) => id.trim()).filter(Boolean);
        return;
      }
      if (
        field.name === "wardNumber" ||
        field.name === "wardCount" ||
        field.name === "resolutionTime"
      ) {
        const numericValue = Number(value);
        if (
          !Number.isFinite(numericValue) ||
          numericValue < 1 ||
          ((field.name === "wardNumber" || field.name === "wardCount") &&
            !Number.isInteger(numericValue))
        ) {
          validationMessage = `${field.label} must be a positive number.`;
          return;
        }
        payload[field.name] = numericValue;
        return;
      }
      if (field.name === "pincode" || field.name === "icon") {
        payload[field.name] = value || null;
        return;
      }
      payload[field.name] = value;
    });
    if (validationMessage) {
      setFormError(validationMessage);
      return;
    }
    setMutatingId(editingRecord?._id ?? "new");
    setFormError("");
    setActionError("");
    setSuccessMessage("");
    try {
      const response = editingRecord
        ? await updateAdminMasterData(resource, editingRecord._id, payload)
        : await createAdminMasterData(resource, payload);
      setSuccessMessage(response.message);
      closeForm();
      await refreshConfiguration();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save configuration."
      );
    } finally {
      setMutatingId("");
    }
  };

  const toggleRecordStatus = async (record: AdminMasterDataRecord) => {
    if (!resource) return;
    if (
      record.isActive &&
      !window.confirm(`Deactivate ${record.name}?`)
    ) {
      return;
    }
    setMutatingId(record._id);
    setActionError("");
    setSuccessMessage("");
    try {
      const response = record.isActive
        ? await deactivateAdminMasterData(resource, record._id)
        : await updateAdminMasterData(resource, record._id, { isActive: true });
      setSuccessMessage(response.message);
      await refreshConfiguration();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to update configuration status."
      );
    } finally {
      setMutatingId("");
    }
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setSearch(searchInput.trim());
  };

  const masterDataColumns: DataTableColumn<AdminMasterDataRecord>[] = [
    {
      key: "name",
      header: "Name",
      render: (record) => <span className="ct-table__primary">{record.name}</span>,
    },
    {
      key: "code",
      header: "Code / Ward",
      render: (record) => {
        if (resource === "local-bodies") {
          const serialNumber = record.wardCount;
          if (serialNumber == null) return "—";
          return `${serialNumber} ${serialNumber === 1 ? "Ward" : "Wards"}`;
        }
        return record.wardNumber
          ? `Ward ${record.wardNumber}`
          : record.constituencyCode ?? record.code ?? "—";
      },
    },
    {
      key: "parent",
      header: "Parent",
      render: (record) => {
        if (resource === "local-bodies") {
          return "—";
        }
        if (resource === "areas") {
          return getPopulatedName(record.localBodyId);
        }
        if (resource === "categories") {
          return getPopulatedName(record.departmentId);
        }
        return "—";
      },
    },
    {
      key: "location",
      header: "Location / details",
      render: (record) => {
        if (resource === "local-bodies") {
          return [record.district, record.state].filter(Boolean).join(", ") || "—";
        }
        if (resource === "constituencies") {
          return [record.district, record.state].filter(Boolean).join(", ") || "—";
        }
        if (resource === "areas") {
          return record.pincode || "—";
        }
        if (resource === "categories") {
          return record.resolutionTime
            ? `${record.resolutionTime} ${record.resolutionTimeUnit}`
            : "—";
        }
        return record.description || "—";
      },
    },
    {
      key: "status",
      header: "Status",
      render: (record) => (
        <Badge variant={statusBadgeVariant(record.isActive ? "active" : "blocked")}>
          {record.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (record) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="soft"
            size="sm"
            onClick={() => openEditForm(record)}
          >
            Edit
          </Button>
          <Button
            variant={record.isActive ? "outline" : "primary"}
            size="sm"
            disabled={mutatingId === record._id}
            onClick={() => void toggleRecordStatus(record)}
          >
            {record.isActive ? "Deactivate" : "Activate"}
          </Button>
        </div>
      ),
    },
  ];

  const auditColumns: DataTableColumn<AdminAuditLogItem>[] = [
    {
      key: "action",
      header: "Action",
      render: (log) => formatStatusLabel(log.action),
    },
    {
      key: "target",
      header: "Target",
      render: (log) =>
        `${log.targetModel ? formatStatusLabel(log.targetModel) : "—"}${
          log.targetId ? ` · ${String(log.targetId).slice(-8)}` : ""
        }`,
    },
    {
      key: "description",
      header: "Description",
      render: (log) => log.description,
    },
    {
      key: "date",
      header: "Date",
      render: (log) => formatDate(log.createdAt),
    },
  ];

  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Platform Configuration"
        subtitle="Manage master data, deactivate records safely, and review the audit trail."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refreshConfiguration()}
            disabled={loading || referencesLoading}
          >
            ↻ Refresh
          </Button>
        }
      />

      {error && <ErrorAlert message={error} onRetry={refresh} />}
      {referenceError && <ErrorAlert message={referenceError} />}
      {actionError && <ErrorAlert message={actionError} />}
      {successMessage && <SuccessAlert message={successMessage} />}

      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <Button
            key={tab.id}
            variant={activeTab === tab.id ? "primary" : "outline"}
            size="sm"
            onClick={() => changeTab(tab.id)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <form className="flex flex-wrap gap-2" onSubmit={submitSearch}>
          <TextInput
            aria-label={`Search ${resource ? RESOURCE_LABELS[resource] : "audit logs"}`}
            placeholder={activeTab === "audit-logs" ? "Search audit descriptions" : "Search records"}
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <Button type="submit" size="sm">
            Search
          </Button>
        </form>
        {resource && (
          <div className="flex flex-wrap items-center gap-2">
            <SelectInput
              aria-label="Filter configuration by status"
              value={statusFilter}
              onChange={(event) => {
                setLoading(true);
                setPage(1);
                setStatusFilter(event.target.value as "" | "true" | "false");
              }}
            >
              <option value="">All statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </SelectInput>
            <Button
              onClick={openCreateForm}
              disabled={referencesLoading || Boolean(referenceError)}
            >
              Add {RESOURCE_LABELS[resource]}
            </Button>
          </div>
        )}
      </div>

      {loading || (resource && referencesLoading) ? (
        <LoadingState message="Loading platform configuration..." />
      ) : activeTab === "audit-logs" ? (
        auditLogs.length === 0 ? (
          <EmptyState
            title="No audit entries found"
            description="Configuration and user-management actions will be recorded here."
          />
        ) : (
          <DataTable
            title={`${total} audit entries`}
            columns={auditColumns}
            rows={auditLogs}
            rowKey={(log) => log._id}
            pagination={{
              page,
              totalPages,
              onPageChange: (nextPage) => {
                setLoading(true);
                setPage(nextPage);
              },
            }}
          />
        )
      ) : records.length === 0 ? (
        <EmptyState
          title={`No ${resource ? RESOURCE_LABELS[resource].toLowerCase() : "configuration"} records found`}
          description="Add a record or change the search and status filters."
        />
      ) : (
        <DataTable
          title={`${total} ${resource ? RESOURCE_LABELS[resource].toLowerCase() : ""} records`}
          columns={masterDataColumns}
          rows={records}
          rowKey={(record) => record._id}
          pagination={{
            page,
            totalPages,
            onPageChange: (nextPage) => {
              setLoading(true);
              setPage(nextPage);
            },
          }}
        />
      )}

      <Modal
        open={isFormOpen}
        onClose={closeForm}
        title={`${editingRecord ? "Edit" : "Add"} ${
          resource ? RESOURCE_LABELS[resource] : "configuration"
        }`}
        subtitle="Changes are recorded in the platform audit log."
        size="lg"
      >
        {resource && (
          <form className="space-y-4 p-5" onSubmit={submitForm}>
            {formError && <ErrorAlert message={formError} />}
            {FIELDS[resource].map((field) => {
              if (field.type === "hidden") return null;
              const value = formValues[field.name] ?? "";
              const readOnly =
                resource === "areas" &&
                (field.name === "district" || field.name === "state");
              const inputId = `configuration-${String(field.name)}`;
              return (
                <FormField
                  key={field.name}
                  label={field.label}
                  htmlFor={inputId}
                  required={field.required !== false}
                >
                  {field.type === "textarea" ? (
                    <TextArea
                      id={inputId}
                      value={value}
                      rows={3}
                      onChange={(event) =>
                        setFieldValue(field.name, event.target.value)
                      }
                    />
                  ) : field.type === "multiselect" ? (
                    <div className="space-y-2 rounded-lg border border-slate-200 p-3">
                      {getFieldOptions(field).map((option) => {
                        const selected = value.split(",").includes(option.value);
                        return (
                          <label key={option.value} className="flex items-center gap-2 text-sm text-slate-700">
                            <input
                              type="checkbox"
                              checked={selected}
                              disabled={option.value === formValues.departmentId}
                              onChange={(event) => {
                                const ids = new Set(value.split(",").filter(Boolean));
                                if (event.target.checked) ids.add(option.value);
                                else ids.delete(option.value);
                                setFieldValue(field.name, [...ids].join(","));
                              }}
                            />
                            {option.label}{option.value === formValues.departmentId ? " (default)" : ""}
                          </label>
                        );
                      })}
                    </div>
                  ) : field.type === "select" ? (
                    <SelectInput
                      id={inputId}
                      value={value}
                      required
                      disabled={referencesLoading || Boolean(referenceError)}
                      onChange={(event) =>
                        setFieldValue(field.name, event.target.value)
                      }
                    >
                      <option value="">Select {field.label.toLowerCase()}</option>
                      {getFieldOptions(field).map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </SelectInput>
                  ) : (
                    <TextInput
                      id={inputId}
                      type={field.type === "number" ? "number" : "text"}
                      min={field.type === "number" ? 1 : undefined}
                      maxLength={field.name === "pincode" ? 6 : undefined}
                      required={field.required !== false}
                      readOnly={readOnly}
                      value={value}
                      onChange={(event) =>
                        setFieldValue(field.name, event.target.value)
                      }
                    />
                  )}
                </FormField>
              );
            })}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={closeForm}>
                Cancel
              </Button>
              <Button
                type="submit"
                loading={mutatingId === (editingRecord?._id ?? "new")}
              >
                {editingRecord ? "Save changes" : "Create record"}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
