"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import type { AppRole } from "@/types";
import { getRoleLabel } from "@/lib/authStorage";

interface TutorialStep {
  icon: string;
  title: string;
  description: string;
}

const roleSteps: Record<AppRole, TutorialStep[]> = {
  resident: [
    { icon: "⌖", title: "Report a local problem", description: "Use Report Problem to describe what happened, choose its category, add the location, and attach photos when useful." },
    { icon: "▤", title: "Follow your complaints", description: "My Complaints shows each report's status and details, including a resolution or rejection reason when one is available." },
    { icon: "♧", title: "Stay up to date", description: "Check notifications for updates. Your profile section keeps your personal and account information." },
  ],
  authorized: [
    { icon: "▤", title: "Open assigned complaints", description: "The dashboard summarizes your assigned work. Assigned Cases lists complaints within your active responsibilities." },
    { icon: "⌖", title: "Review the reported location", description: "Open a complaint to check its description, address, ward, and local body before taking action." },
    { icon: "✓", title: "Record your action", description: "Update complaint status and add resolution details. If rejecting a report, provide a reason for the resident. Update History keeps prior changes available." },
  ],
  authorized_official: [
    { icon: "▤", title: "Monitor your constituency", description: "The dashboard and Complaints section show complaint totals, status, deadlines, and recent reports in your assigned jurisdiction." },
    { icon: "✓", title: "Review personnel requests", description: "Personnel Approvals lets you review and decide requests within your assigned jurisdiction." },
    { icon: "♧", title: "Manage and review personnel", description: "Personnel shows responsibility assignments. Constituency Reports provides complaint reporting for your jurisdiction." },
  ],
  admin: [
    { icon: "▤", title: "Review platform activity", description: "The dashboard summarizes platform accounts, official requests, and complaint status counts." },
    { icon: "✓", title: "Review official requests", description: "Official Requests lets you review incoming official registration and account requests." },
    { icon: "⚙", title: "Manage platform setup", description: "Manage Officials and Platform Users provide account administration. Configuration maintains departments, categories, and jurisdiction data." },
  ],
};

interface OnboardingTutorialProps {
  open: boolean;
  role: AppRole;
  onClose: () => void;
}

export function OnboardingTutorial({ open, role, onClose }: OnboardingTutorialProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const steps = roleSteps[role];
  const finalIndex = steps.length;
  const isFinalStep = stepIndex === finalIndex;

  useEffect(() => {
    if (open) {
      setStepIndex(0);
      setError("");
    }
  }, [open]);

  const finish = async () => {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await onClose();
    } catch (finishError) {
      setError(finishError instanceof Error ? finishError.message : "Unable to save tutorial progress.");
    } finally {
      setSaving(false);
    }
  };

  const currentStep = stepIndex === 0 ? null : steps[stepIndex - 1];

  return (
    <Modal
      open={open}
      onClose={() => { void finish(); }}
      title={stepIndex === 0 ? `Welcome to CivicTrack, ${getRoleLabel(role)}` : currentStep?.title ?? "Getting started"}
      subtitle={stepIndex === 0 ? "Here are a few ways to get started in your workspace." : undefined}
      size="md"
    >
      <div className="px-5 pb-5 pt-4 sm:px-6">
        <div className="flex items-start gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl font-semibold text-[#173b57]" aria-hidden="true">
            {currentStep?.icon ?? "⌂"}
          </span>
          <p className="pt-1 text-sm leading-6 text-slate-600">
            {currentStep?.description ?? "This short guide covers the tools and actions available in your role."}
          </p>
        </div>

        <div className="mt-6" role="progressbar" aria-label="Tutorial progress" aria-valuemin={1} aria-valuemax={finalIndex + 1} aria-valuenow={stepIndex + 1}>
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{stepIndex === 0 ? "Welcome" : `Step ${stepIndex} of ${finalIndex}`}</span>
            <span>{Math.round(((stepIndex + 1) / (finalIndex + 1)) * 100)}%</span>
          </div>
          <div className="mt-2 flex gap-1.5" aria-hidden="true">
            {Array.from({ length: finalIndex + 1 }, (_, index) => (
              <span key={index} className={`h-1.5 flex-1 rounded-full ${index <= stepIndex ? "bg-teal-600" : "bg-slate-200"}`} />
            ))}
          </div>
        </div>

        {error && <p className="mt-4 text-sm text-red-700" role="alert">{error}</p>}

        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <Button variant="ghost" size="sm" onClick={() => { void finish(); }} loading={saving}>
            Skip Tutorial
          </Button>
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setStepIndex((current) => Math.max(0, current - 1))} disabled={stepIndex === 0 || saving}>
              Back
            </Button>
            {isFinalStep ? (
              <Button size="sm" onClick={() => { void finish(); }} loading={saving}>
                Get Started
              </Button>
            ) : (
              <Button size="sm" onClick={() => setStepIndex((current) => current + 1)}>
                Next
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
