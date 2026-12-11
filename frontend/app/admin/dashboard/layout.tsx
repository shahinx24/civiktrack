import Link from "next/link";

// ADMIN DASHBOARD LAYOUT
export default function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-gray-50">

      {/* SIDEBAR */}
      <aside className="flex w-64 flex-col border-r border-gray-200 bg-white p-6">

        <Link href="/" className="mb-10 text-2xl font-bold text-slate-800">
          CivicTrack
        </Link>

        <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-gray-400">
          Admin Menu
        </p>

        <nav className="space-y-2">
          <Link
            href="/admin/dashboard"
            className="block rounded-lg bg-teal-50 px-4 py-3 font-medium text-teal-700"
          >
            Dashboard
          </Link>

          <Link
            href="/admin/officials"
            className="block rounded-lg px-4 py-3 text-gray-600 hover:bg-gray-100"
          >
            Manage Officials
          </Link>

          <Link
            href="/admin/requests"
            className="block rounded-lg px-4 py-3 text-gray-600 hover:bg-gray-100"
          >
            Official Requests
          </Link>
        </nav>

        <div className="mt-auto border-t border-gray-200 pt-5">
          <Link
            href="/"
            className="block rounded-lg px-4 py-3 text-sm text-red-600 hover:bg-red-50"
          >
            Back to Home
          </Link>
        </div>

      </aside>

      {/* MAIN CONTENT */}
      <main className="min-w-0 flex-1">
        {children}
      </main>

    </div>
  );
}
