"use client";

import "@/styles/pages/workspace.css";
import { useCallback } from "react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { BackendNotice, ErrorAlert, LoadingState } from "@/components/ui/StateBlocks";
import { FormField, TextInput } from "@/components/ui/Input";
import { getMyProfile } from "@/features/auth/services/profileService";
import { useAsyncData } from "@/hooks/useAsyncData";

interface AccountSummaryCardProps {
  roleTitle: string;
  badgeText: string;
  noticeTitle?: string;
  noticeDescription?: string;
  missingEndpoints?: string[];
}

export function AccountSummaryCard({
  roleTitle,
  badgeText,
  noticeTitle,
  noticeDescription,
  missingEndpoints,
}: AccountSummaryCardProps) {
  const fetchProfile = useCallback(
    async () => (await getMyProfile()).data,
    []
  );
  const {
    data: fetchedProfile,
    loading,
    error: loadError,
    refresh,
  } = useAsyncData(fetchProfile, "Unable to load your profile.");
  const profile = fetchedProfile;

  return (
    <div className="ct-workspace-section">
      {noticeTitle && noticeDescription && (
        <BackendNotice
          title={noticeTitle}
          description={noticeDescription}
          missingEndpoints={missingEndpoints ?? []}
        />
      )}
      {loadError && (
        <ErrorAlert
          message={loadError}
          onRetry={() => {
            void refresh();
          }}
        />
      )}

      {loading ? (
        <LoadingState message="Loading your profile..." />
      ) : (
        profile && (
          <Card className="ct-profile-card">
            <div className="ct-profile-card__head">
              <h2 className="ct-summary-card__title">{roleTitle}</h2>
              <Badge variant="teal">{badgeText}</Badge>
            </div>

            <div
              key={`${profile.id}-${profile.name}-${
                profile.accountType === "user" ? profile.phone ?? "" : ""
              }`}
              className="mt-5 space-y-4"
            >
              <p className="text-sm text-slate-500">
                Profile editing is temporarily unavailable.
              </p>
              <FormField label="Full Name" htmlFor="profile-name" required>
                <TextInput
                  id="profile-name"
                  autoComplete="name"
                  value={profile.name}
                  readOnly
                />
              </FormField>

              <FormField label="Email" htmlFor="profile-email">
                <TextInput
                  id="profile-email"
                  type="email"
                  value={profile.email}
                  readOnly
                />
              </FormField>

              {profile.accountType === "user" && (
                <FormField label="Phone" htmlFor="profile-phone">
                  <TextInput
                    id="profile-phone"
                    type="tel"
                    autoComplete="tel"
                    value={profile.phone ?? ""}
                    readOnly
                  />
                </FormField>
              )}

              <dl className="ct-profile-grid">
                <div>
                  <dt className="ct-profile-grid__label">Account Status</dt>
                  <dd className="ct-profile-grid__value capitalize">
                    {profile.accountType === "admin"
                      ? profile.isActive
                        ? "active"
                        : "inactive"
                      : profile.accountStatus}
                  </dd>
                </div>
                {profile.accountType === "user" && (
                  <>
                    <div>
                      <dt className="ct-profile-grid__label">
                        Email Verification
                      </dt>
                      <dd className="ct-profile-grid__value capitalize">
                        {profile.isEmailVerified ? "verified" : "not verified"}
                      </dd>
                    </div>
                    <div>
                      <dt className="ct-profile-grid__label">
                        Phone Verification
                      </dt>
                      <dd className="ct-profile-grid__value capitalize">
                        {profile.isPhoneVerified ? "verified" : "not verified"}
                      </dd>
                    </div>
                  </>
                )}
              </dl>
            </div>
          </Card>
        )
      )}
    </div>
  );
}
