"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Visitor,
  getAdminSession,
  logoutAdmin,
  getVisitors,
  getVisitorsInsideCount,
  getVisitsTodayCount,
  searchVisitors,
  signOutVisitor,
  exportVisitorsToCSV,
  downloadFullBackup,
  restoreFromBackupFile,
  listSnapshots,
  restoreFromSnapshot,
} from "@/lib/store";
import { Loading } from "@/components/loading";

export default function AdminDashboardPage() {
  const router = useRouter();
  const [adminName, setAdminName] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [insideCount, setInsideCount] = useState(0);
  const [todayCount, setTodayCount] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [showSnapshots, setShowSnapshots] = useState(false);

  const refresh = useCallback(() => {
    setVisitors(query ? searchVisitors(query) : getVisitors());
    setInsideCount(getVisitorsInsideCount());
    setTodayCount(getVisitsTodayCount());
  }, [query]);

  useEffect(() => {
    const session = getAdminSession();
    if (!session) {
      router.push("/admin/login");
      return;
    }
    setAdminName(session.name);
    refresh();
  }, [router, refresh]);

  useEffect(() => {
    refresh();
  }, [query, refresh]);

  function handleSignOut(id: string) {
    const result = signOutVisitor(id);
    if (!result.ok) {
      setMessage(result.error ?? "Could not sign out visitor.");
      return;
    }
    setMessage(null);
    refresh();
  }

  function handleLogout() {
    logoutAdmin();
    router.push("/admin/login");
  }

  if (adminName === null) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loading message="Loading your dashboard." />
      </main>
    );
  }

  function handleRestoreFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    restoreFromBackupFile(file, (result) => {
      if (!result.ok) {
        setMessage(result.error ?? "Could not restore from that file.");
        return;
      }
      setMessage(null);
      refresh();
    });
    e.target.value = "";
  }

  function handleRestoreSnapshot(takenAt: string) {
    const confirmed = window.confirm(
      `Restore visitor records to how they looked at ${new Date(takenAt).toLocaleString()}? This replaces the current records.`
    );
    if (!confirmed) return;

    const result = restoreFromSnapshot(takenAt);
    if (!result.ok) {
      setMessage(result.error ?? "Could not restore that point in time.");
      return;
    }
    setMessage(null);
    setShowSnapshots(false);
    refresh();
  }

  const sorted = [...visitors].sort(
    (a, b) => new Date(b.timeIn).getTime() - new Date(a.timeIn).getTime()
  );

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">nahcoaviance</p>
          <h1 className="text-lg font-semibold text-slate-900">Admin Dashboard</h1>
        </div>
        <div className="flex items-center gap-4">
          {adminName && (
            <span className="text-sm text-slate-500">Signed in as {adminName}</span>
          )}
          <button
            onClick={handleLogout}
            className="text-sm text-slate-600 hover:text-slate-900 border border-slate-300 rounded-md px-3 py-1.5"
          >
            Log out
          </button>
        </div>
      </header>

      <section className="max-w-5xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <StatCard label="Signed in now" value={insideCount} />
          <StatCard label="Visits today" value={todayCount} />
          <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between">
            <p className="text-sm text-slate-500">Excel / CSV export</p>
            <button
              onClick={() => exportVisitorsToCSV(sorted)}
              className="mt-2 self-start bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-md px-4 py-2"
            >
              Export CSV
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-slate-700">Backup & recovery</p>
            <p className="text-sm text-slate-500 mt-0.5">
              Visitor records are backed up automatically on every sign-in and
              sign-out. Download a full copy, or restore from one if a device
              is lost or reset.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={downloadFullBackup}
              className="text-sm font-medium text-slate-700 hover:text-slate-900 border border-slate-300 rounded-md px-3 py-2"
            >
              Download backup
            </button>
            <label className="text-sm font-medium text-slate-700 hover:text-slate-900 border border-slate-300 rounded-md px-3 py-2 cursor-pointer">
              Restore backup
              <input
                type="file"
                accept="application/json"
                onChange={handleRestoreFile}
                className="hidden"
              />
            </label>
            <button
              onClick={() => setShowSnapshots((v) => !v)}
              className="text-xs text-slate-400 hover:text-slate-600 underline"
            >
              Restore points
            </button>
          </div>
        </div>

        {showSnapshots && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 mb-8">
            <p className="text-sm font-medium text-slate-700 mb-1">
              Automatic restore points
            </p>
            <p className="text-sm text-slate-500 mb-3">
              The system saves a snapshot every few minutes automatically. Only
              use this if current records look wrong — restoring replaces
              everything with how things looked at that time.
            </p>
            {listSnapshots().length === 0 ? (
              <p className="text-sm text-slate-400">
                No restore points yet — one will appear a few minutes after
                the first sign-in.
              </p>
            ) : (
              <ul className="space-y-2">
                {listSnapshots().map((s) => (
                  <li
                    key={s.takenAt}
                    className="flex items-center justify-between text-sm border border-slate-100 rounded-md px-3 py-2"
                  >
                    <span className="text-slate-600">
                      {new Date(s.takenAt).toLocaleString()} &middot; {s.visitorCount} record
                      {s.visitorCount === 1 ? "" : "s"}
                    </span>
                    <button
                      onClick={() => handleRestoreSnapshot(s.takenAt)}
                      className="text-xs font-medium text-blue-700 hover:text-blue-900"
                    >
                      Restore this
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="mb-4">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, organisation, or code..."
            className="w-full sm:w-96 rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        {message && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2 mb-4">
            {message}
          </p>
        )}

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-left text-slate-500">
                <th className="px-4 py-3 font-medium">Visitor</th>
                <th className="px-4 py-3 font-medium">Organisation</th>
                <th className="px-4 py-3 font-medium">Code</th>
                <th className="px-4 py-3 font-medium">In</th>
                <th className="px-4 py-3 font-medium">Out</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {sorted.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-400">
                    No visitors recorded yet.
                  </td>
                </tr>
              )}
              {sorted.map((v) => (
                <tr key={v.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-medium text-slate-900">{v.name}</td>
                  <td className="px-4 py-3 text-slate-600">{v.organisation}</td>
                  <td className="px-4 py-3 text-slate-500 font-mono text-xs">{v.code}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {new Date(v.timeIn).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {v.timeOut
                      ? new Date(v.timeOut).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block text-xs font-medium px-2 py-1 rounded-full ${
                        v.status === "INSIDE"
                          ? "bg-green-100 text-green-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {v.status === "INSIDE" ? "INSIDE" : "SIGNED OUT"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {v.status === "INSIDE" && (
                      <button
                        onClick={() => handleSignOut(v.id)}
                        className="text-xs font-medium text-blue-700 hover:text-blue-900"
                      >
                        Sign out
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <p className="text-2xl font-semibold text-slate-900">{value}</p>
      <p className="text-sm text-slate-500 mt-1">{label}</p>
    </div>
  );
}
