import "@/styles/components/state-blocks.css";
import "@/styles/components/button.css";
import React from "react";
import { Card } from "./Card";

export function LoadingState({ message = "Loading data..." }: { message?: string }) {
  return (
    <Card className="ct-state-card">
      <div className="ct-spinner ct-spinner--lg" aria-hidden="true" />
      <p className="ct-state-card__desc">{message}</p>
    </Card>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="ct-state-card">
      <div className="ct-state-card__icon">∅</div>
      <h3 className="ct-state-card__title">{title}</h3>
      <p className="ct-state-card__desc">{description}</p>
      {action && <div className="ct-state-card__action">{action}</div>}
    </Card>
  );
}

export function ErrorAlert({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className="ct-alert ct-alert--error">
      <span>{message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="ct-alert__retry">
          Retry
        </button>
      )}
    </div>
  );
}

export function SuccessAlert({ message }: { message: string }) {
  return (
    <div role="status" className="ct-alert ct-alert--success">
      {message}
    </div>
  );
}

export function BackendNotice({
  title,
  description,
  missingEndpoints,
}: {
  title: string;
  description: string;
  missingEndpoints: string[];
}) {
  return (
    <div className="ct-backend-notice">
      <div className="ct-backend-notice__row">
        <span className="ct-backend-notice__badge">!</span>
        <div className="min-w-0 flex-1">
          <h3 className="ct-backend-notice__title">{title}</h3>
          <p className="ct-backend-notice__desc">{description}</p>
          {missingEndpoints.length > 0 && (
            <div>
              <p className="ct-backend-notice__label">
                Required Backend Endpoints Not Yet Implemented
              </p>
              <ul className="ct-backend-notice__list">
                {missingEndpoints.map((ep) => (
                  <li key={ep} className="ct-endpoint-chip">
                    {ep}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
