import Link from "next/link";

// ADMIN DASHBOARD PAGE
export default function AdminDashboardPage() {
  return (
    <div className="p-8">

      {/* HEADER */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-800">
          Admin Dashboard
        </h1>

        <p className="mt-2 text-sm text-gray-500">
          Welcome to the CivicTrack administration panel.
        </p>
      </div>

      {/* OVERVIEW */}
      <h2 className="mb-4 text-lg font-semibold text-slate-800">
        Overview
      </h2>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">

        <div className="rounded-xl border border-gray-200 bg-white p-6">
          <p className="text-sm text-gray-500">Total Officials</p>
          <h3 className="mt-3 text-3xl font-bold text-slate-800">--</h3>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-6">
          <p className="text-sm text-gray-500">Pending Requests</p>
          <h3 className="mt-3 text-3xl font-bold text-slate-800">--</h3>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-6">
          <p className="text-sm text-gray-500">Active Officials</p>
          <h3 className="mt-3 text-3xl font-bold text-slate-800">--</h3>
        </div>

      </div>

      {/* QUICK ACTIONS */}
      <div className="mt-10">
        <h2 className="mb-4 text-lg font-semibold text-slate-800">
          Quick Actions
        </h2>

        <div className="grid gap-5 sm:grid-cols-2">

          <Link
            href="/admin/officials"
            className="rounded-xl border border-gray-200 bg-white p-6 transition hover:border-teal-500"
          >
            <h3 className="font-semibold text-slate-800">
              Manage Officials
            </h3>
            <p className="mt-2 text-sm text-gray-500">
              View and manage authorized officials.
            </p>
          </Link>

          <Link
            href="/admin/requests"
            className="rounded-xl border border-gray-200 bg-white p-6 transition hover:border-teal-500"
          >
            <h3 className="font-semibold text-slate-800">
              Review Official Requests
            </h3>
            <p className="mt-2 text-sm text-gray-500">
              Review pending official registration requests.
            </p>
          </Link>

        </div>
      </div>

    </div>
  );
}
