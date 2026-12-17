"use client";

import "@/styles/pages/workspace.css";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  FormField,
  SelectInput,
  TextArea,
  TextInput,
} from "@/components/ui/Input";
import {
  ErrorAlert,
  SuccessAlert,
} from "@/components/ui/StateBlocks";
import { submitResidentIssue } from "@/features/resident/services/residentService";
import {
  getRegistrationAreas,
  getRegistrationCategories,
  getRegistrationConstituencies,
  getRegistrationLocalBodies,
  type AreaOption,
  type CategoryOption,
  type ConstituencyOption,
  type LocalBodyOption,
} from "@/features/auth/services/registrationLookupService";

export default function ResidentReportContent() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [constituencyId, setConstituencyId] = useState("");
  const [localBodyId, setLocalBodyId] = useState("");
  const [areaId, setAreaId] = useState("");

  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [constituencies, setConstituencies] = useState<ConstituencyOption[]>([]);
  const [localBodies, setLocalBodies] = useState<LocalBodyOption[]>([]);
  const [areas, setAreas] = useState<AreaOption[]>([]);
  const [lookupsLoading, setLookupsLoading] = useState(true);
  const [localBodiesLoading, setLocalBodiesLoading] = useState(false);
  const [areasLoading, setAreasLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [locationError, setLocationError] = useState("");
  const [formError, setFormError] = useState("");
  const [successIssueNumber, setSuccessIssueNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const localBodiesController = useRef<AbortController | null>(null);
  const areasController = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      getRegistrationConstituencies(),
      getRegistrationCategories(),
    ])
      .then(([nextConstituencies, nextCategories]) => {
        if (!active) return;
        setConstituencies(nextConstituencies);
        setCategories(nextCategories);
      })
      .catch((error: unknown) => {
        if (active) {
          setLookupError(
            error instanceof Error ? error.message : "Unable to load issue options."
          );
        }
      })
      .finally(() => {
        if (active) setLookupsLoading(false);
      });

    return () => {
      active = false;
      localBodiesController.current?.abort();
      areasController.current?.abort();
    };
  }, []);

  const handleConstituencyChange = (nextId: string) => {
    localBodiesController.current?.abort();
    areasController.current?.abort();
    setConstituencyId(nextId);
    setLocalBodyId("");
    setAreaId("");
    setLocalBodies([]);
    setAreas([]);
    setLocalBodiesLoading(false);
    setAreasLoading(false);
    setLocationError("");
    if (!nextId) return;

    const controller = new AbortController();
    localBodiesController.current = controller;
    setLocalBodiesLoading(true);
    getRegistrationLocalBodies(nextId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setLocalBodies(data);
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLocationError(
            error instanceof Error ? error.message : "Unable to load local bodies."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLocalBodiesLoading(false);
      });
  };

  const handleLocalBodyChange = (nextId: string) => {
    areasController.current?.abort();
    setLocalBodyId(nextId);
    setAreaId("");
    setAreas([]);
    setAreasLoading(false);
    setLocationError("");
    if (!nextId) return;

    const controller = new AbortController();
    areasController.current = controller;
    setAreasLoading(true);
    getRegistrationAreas(nextId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setAreas(data);
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLocationError(
            error instanceof Error ? error.message : "Unable to load wards."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setAreasLoading(false);
      });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    setSuccessIssueNumber("");

    setSubmitting(true);
    try {
      const response = await submitResidentIssue({
        title,
        description,
        address,
        categoryId,
        constituencyId,
        localBodyId,
        areaId,
      });
      setSuccessIssueNumber(response.data.issueNumber);
      setTitle("");
      setDescription("");
      setAddress("");
      setCategoryId("");
      setConstituencyId("");
      setLocalBodyId("");
      setAreaId("");
      setLocalBodies([]);
      setAreas([]);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Unable to submit your complaint."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Report a New Problem"
        subtitle="Submit a complaint with its category and written address."
      />

      {lookupError && <ErrorAlert message={lookupError} />}
      {locationError && <ErrorAlert message={locationError} />}
      {formError && <ErrorAlert message={formError} />}
      {successIssueNumber && (
        <SuccessAlert
          message={`Complaint ${successIssueNumber} was submitted successfully.`}
        />
      )}

      <Card className="ct-report-form-card">
        <form onSubmit={handleSubmit} className="space-y-5">
          <FormField
            label="Issue Title"
            htmlFor="issue-title"
            hint="Maximum 150 characters"
            required
          >
            <TextInput
              id="issue-title"
              maxLength={150}
              placeholder="Describe the issue briefly"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
          </FormField>

          <FormField
            label="Description"
            htmlFor="issue-description"
            hint="Maximum 5000 characters"
            required
          >
            <TextArea
              id="issue-description"
              maxLength={5000}
              placeholder="Provide details on what happened and why attention is needed..."
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              required
              rows={5}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Category"
              htmlFor="issue-category"
              hint="The responsible department and deadline are assigned automatically."
              required
            >
              <SelectInput
                id="issue-category"
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
                disabled={lookupsLoading}
                required
              >
                <option value="">
                  {lookupsLoading ? "Loading categories..." : "Select a category"}
                </option>
                {categories.map((category) => (
                  <option key={category._id} value={category._id}>
                    {category.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Constituency" htmlFor="issue-constituency" required>
              <SelectInput
                id="issue-constituency"
                value={constituencyId}
                onChange={(event) => handleConstituencyChange(event.target.value)}
                disabled={lookupsLoading}
                required
              >
                <option value="">
                  {lookupsLoading ? "Loading constituencies..." : "Select a constituency"}
                </option>
                {constituencies.map((constituency) => (
                  <option key={constituency._id} value={constituency._id}>
                    {constituency.name} — {constituency.district}
                  </option>
                ))}
              </SelectInput>
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Local Body" htmlFor="issue-localbody" required>
              <SelectInput
                id="issue-localbody"
                value={localBodyId}
                onChange={(event) => handleLocalBodyChange(event.target.value)}
                disabled={!constituencyId || localBodiesLoading}
                required
              >
                <option value="">
                  {localBodiesLoading ? "Loading local bodies..." : "Select a local body"}
                </option>
                {localBodies.map((localBody) => (
                  <option key={localBody._id} value={localBody._id}>
                    {localBody.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Ward / Area" htmlFor="issue-area" required>
              <SelectInput
                id="issue-area"
                value={areaId}
                onChange={(event) => setAreaId(event.target.value)}
                disabled={!localBodyId || areasLoading}
                required
              >
                <option value="">
                  {areasLoading ? "Loading wards..." : "Select a ward / area"}
                </option>
                {areas.map((area) => (
                  <option key={area._id} value={area._id}>
                    {area.name}
                    {area.wardNumber ? ` (Ward ${area.wardNumber})` : ""}
                  </option>
                ))}
              </SelectInput>
            </FormField>
          </div>

          <FormField
            label="Street Address / Landmark"
            htmlFor="issue-address"
            hint="Maximum 500 characters"
            required
          >
            <TextInput
              id="issue-address"
              maxLength={500}
              placeholder="Exact location or landmark"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              required
            />
          </FormField>

          <div className="ct-sla-note">
            Resolution deadlines are calculated automatically from the category&apos;s
            configured resolution time.
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              type="submit"
              loading={submitting}
              disabled={
                lookupsLoading ||
                localBodiesLoading ||
                areasLoading ||
                categories.length === 0 ||
                constituencies.length === 0
              }
            >
              Submit Complaint
            </Button>
            <Link href="/resident/issues" className="ct-auth-link text-sm">
              View My Complaints
            </Link>
          </div>
        </form>
      </Card>
    </div>
  );
}
