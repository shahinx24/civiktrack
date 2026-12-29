import "@/styles/components/table.css";
import React from "react";
import { Button } from "./Button";
import { Card } from "./Card";

export interface DataTableColumn<T> {
  key: string;
  header?: string;
  align?: "left" | "right";
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  title?: string;
  subtitle?: string;
  pagination?: {
    page: number;
    totalPages: number;
    onPageChange: (nextPage: number) => void;
  };
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  title,
  subtitle,
  pagination,
}: DataTableProps<T>) {
  return (
    <Card className="ct-table-card">
      {(title || subtitle) && (
        <div className="ct-table-card__header">
          <div>
            {title && <h2 className="ct-table-card__title">{title}</h2>}
            {subtitle && (
              <p className="ct-table-card__subtitle">{subtitle}</p>
            )}
          </div>
        </div>
      )}

      <div className="ct-table-wrap">
        <p className="ct-table__scroll-hint">
          Swipe or scroll horizontally to see every column.
        </p>
        <table className="ct-table">
          {columns.some((col) => col.header) && (
            <thead>
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={
                      col.align === "right" ? "ct-table__cell--right" : undefined
                    }
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {rows.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={
                      col.align === "right" ? "ct-table__cell--right" : undefined
                    }
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination && pagination.totalPages > 1 && (
        <div className="ct-table__pagination">
          <span>
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <div className="ct-table__pagination-actions">
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() =>
                pagination.onPageChange(Math.max(1, pagination.page - 1))
              }
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() =>
                pagination.onPageChange(
                  Math.min(pagination.totalPages, pagination.page + 1)
                )
              }
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
