"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Notice, { type NoticeMessage } from "@/components/Notice";
import WorkspaceActivity from "@/components/WorkspaceActivity";
import WorkspaceBrand from "@/components/WorkspaceBrand";
import { useLanguage } from "@/contexts/LanguageContext";
import { callApi, FIELD, PRIMARY, SECONDARY } from "@/lib/api-client";
import { EXTRA_SEAT_PRICE } from "@/lib/plans";
import { canManage, hasRole, type Role } from "@/lib/workspace-rules";
import type { UserWorkspace } from "@/lib/types";

interface MemberRow {
  id: string;
  email: string;
  role: Role;
  pending: boolean;
  you: boolean;
}

interface Data {
  workspace: UserWorkspace | null;
  canCreate?: boolean;
  members?: MemberRow[];
  invites: { id: string; workspace: string }[];
}

const CARD = "rounded-2xl border border-slate-100 shadow-sm p-6";
const ROLE_KEYS: Record<Role, string> = {
  owner: "wsRoleOwner",
  admin: "wsRoleAdmin",
  member: "wsRoleMember",
  viewer: "wsRoleViewer",
};

export default function WorkspacePage() {
  const { t } = useLanguage();
  const { status } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [message, setMessage] = useState<NoticeMessage | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("member");
  const [extraSeats, setExtraSeats] = useState(0);

  const show = useCallback((loaded: Data) => {
    setData(loaded);
    setExtraSeats(loaded.workspace?.extraSeats || 0);
  }, []);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login?callbackUrl=/workspace");
    if (status === "authenticated") {
      callApi("/api/workspace")
        .then(show)
        .catch((error: Error) => setMessage({ text: error.message, isError: true }));
    }
  }, [status, router, show]);

  /** Esegue una modifica, poi rilegge lo spazio di lavoro. */
  const run = async (action: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      show(await callApi("/api/workspace"));
      if (success) setMessage({ text: success, isError: false });
      return true;
    } catch (error) {
      setMessage({ text: (error as Error).message, isError: true });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(() => callApi("/api/workspace/members", "POST", { email, role }), "wsInvited")) setEmail("");
  };

  const changeSeats = (e: React.FormEvent) => {
    e.preventDefault();
    const current = data?.workspace?.extraSeats || 0;
    if (extraSeats === current || !confirm(t("wsSeatsConfirm").replace("{n}", String(extraSeats)))) return;
    void run(() => callApi("/api/workspace/seats", "POST", { extraSeats }), "wsSeatsSaved");
  };

  const workspace = data?.workspace;
  const members = data?.members || [];
  const isAdmin = !!workspace?.active && hasRole(workspace.role, "admin");

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-16 space-y-6">
        <header className="flex items-center gap-4">
          {workspace?.brandLogo && (
            // eslint-disable-next-line @next/next/no-img-element -- immagine incorporata, niente da ottimizzare
            <img src={workspace.brandLogo} alt="" className="h-12 max-w-40 object-contain" />
          )}
          <div className="min-w-0">
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight break-words">
              {workspace?.name || t("wsTitle")}
            </h1>
            <p className="text-slate-500 mt-1">
              {workspace ? `${t("wsYourRole")}: ${t(ROLE_KEYS[workspace.role])}` : t("wsIntro")}
            </p>
          </div>
        </header>

        <Notice message={message} />
        {!data && !message && <p className="text-slate-500">{t("wsLoading")}</p>}

        {data?.invites.map((inv) => (
          <section key={inv.id} className={CARD}>
            <h2 className="font-bold text-slate-900">{t("wsInviteFrom").replace("{name}", inv.workspace)}</h2>
            <p className="text-sm text-slate-600 mt-1">{t("wsInviteNote")}</p>
            <div className="flex flex-wrap gap-2 mt-4">
              <button
                disabled={busy}
                className={PRIMARY}
                onClick={() => run(() => callApi("/api/workspace/members", "PUT", { id: inv.id, accept: true }), "wsJoined")}
              >
                {t("wsAccept")}
              </button>
              <button
                disabled={busy}
                className={SECONDARY}
                onClick={() => run(() => callApi("/api/workspace/members", "PUT", { id: inv.id, accept: false }))}
              >
                {t("wsDecline")}
              </button>
            </div>
          </section>
        ))}

        {data && !workspace && (
          <section className={CARD}>
            {data.canCreate ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(() => callApi("/api/workspace", "POST", { name }));
                }}
              >
                <label htmlFor="ws-name" className="font-bold text-slate-900">{t("wsCreateTitle")}</label>
                <div className="flex flex-wrap gap-2 mt-3">
                  <input
                    id="ws-name"
                    required
                    minLength={2}
                    maxLength={60}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t("wsNamePlaceholder")}
                    className={`${FIELD} flex-1 min-w-60`}
                  />
                  <button type="submit" disabled={busy} className={PRIMARY}>{t("wsCreate")}</button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-slate-600">{t("wsNeedsPro")}</p>
                <Link href="/pricing" className={PRIMARY}>{t("viewPlans")}</Link>
              </div>
            )}
          </section>
        )}

        {workspace && !workspace.active && (
          <section className={CARD}>
            <p className="text-sm text-slate-600">{t("wsInactive")}</p>
          </section>
        )}

        {workspace?.active && (
          <section className={CARD}>
            <h2 className="font-bold text-slate-900">
              {t("wsMembers")} <span className="font-normal text-slate-500">({members.length}/{workspace.seats})</span>
            </h2>
            <ul className="mt-3 divide-y divide-slate-100">
              {members.map((m) => {
                const manageable = canManage(workspace.role, m.role);
                return (
                  <li key={m.id} className="py-3 flex flex-wrap items-center gap-3 text-sm">
                    <span className="flex-1 min-w-48 break-all text-slate-900">
                      {m.email}
                      {m.you && <span className="text-slate-500"> ({t("wsYou")})</span>}
                      {m.pending && <span className="text-amber-700"> · {t("wsPending")}</span>}
                    </span>
                    {manageable ? (
                      <>
                        <select
                          aria-label={`${t("wsRole")}: ${m.email}`}
                          value={m.role}
                          disabled={busy}
                          onChange={(e) =>
                            run(() => callApi("/api/workspace/members", "PATCH", { id: m.id, role: e.target.value }))
                          }
                          className={`${FIELD} py-1.5`}
                        >
                          {(["admin", "member", "viewer"] as Role[])
                            .filter((r) => canManage(workspace.role, r))
                            .map((r) => <option key={r} value={r}>{t(ROLE_KEYS[r])}</option>)}
                        </select>
                        <button
                          disabled={busy}
                          aria-label={`${t("wsRemove")}: ${m.email}`}
                          className="text-rose-600 font-semibold hover:underline disabled:opacity-60"
                          onClick={() => {
                            if (confirm(t("wsRemoveConfirm").replace("{email}", m.email))) {
                              void run(() => callApi(`/api/workspace/members?id=${m.id}`, "DELETE"));
                            }
                          }}
                        >
                          {t("wsRemove")}
                        </button>
                      </>
                    ) : (
                      <span className="text-slate-500">{t(ROLE_KEYS[m.role])}</span>
                    )}
                  </li>
                );
              })}
            </ul>

            {isAdmin && (
              <form onSubmit={invite} className="mt-4 pt-4 border-t border-slate-100">
                <label htmlFor="ws-email" className="block text-sm text-slate-600 mb-2">{t("wsInviteLabel")}</label>
                <div className="flex flex-wrap gap-2">
                  <input
                    id="ws-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nome@esempio.it"
                    className={`${FIELD} flex-1 min-w-60`}
                  />
                  <select
                    aria-label={t("wsRole")}
                    value={role}
                    onChange={(e) => setRole(e.target.value as Role)}
                    className={FIELD}
                  >
                    {(["admin", "member", "viewer"] as Role[])
                      .filter((r) => canManage(workspace.role, r))
                      .map((r) => <option key={r} value={r}>{t(ROLE_KEYS[r])}</option>)}
                  </select>
                  <button type="submit" disabled={busy} className={PRIMARY}>{t("wsInvite")}</button>
                </div>
                <p className="text-xs text-slate-500 mt-2">{t("wsRolesNote")}</p>
              </form>
            )}

            {workspace.role === "owner" && (
              <form onSubmit={changeSeats} className="mt-4 pt-4 border-t border-slate-100">
                <label htmlFor="ws-seats" className="block text-sm text-slate-600 mb-2">
                  {t("wsSeatsLabel").replace("{price}", String(EXTRA_SEAT_PRICE))}
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    id="ws-seats"
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={extraSeats}
                    onChange={(e) => setExtraSeats(Number(e.target.value))}
                    className={`${FIELD} w-28`}
                  />
                  <button type="submit" disabled={busy || extraSeats === workspace.extraSeats} className={SECONDARY}>
                    {t("wsSeatsSave")}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        {isAdmin && (
          <>
            <WorkspaceBrand
              key={workspace.name + workspace.brandColor + workspace.brandLogo}
              workspace={workspace}
              busy={busy}
              onSave={(brand) => void run(() => callApi("/api/workspace", "PATCH", brand), "wsBrandSaved")}
            />
            <WorkspaceActivity key={JSON.stringify(members)} />
          </>
        )}

        {workspace && workspace.role !== "owner" && (
          <button
            disabled={busy}
            className="text-sm text-rose-600 font-semibold hover:underline disabled:opacity-60"
            onClick={() => {
              if (confirm(t("wsLeaveConfirm"))) void run(() => callApi("/api/workspace/members", "DELETE"));
            }}
          >
            {t("wsLeave")}
          </button>
        )}
      </main>
      <Footer />
    </div>
  );
}
