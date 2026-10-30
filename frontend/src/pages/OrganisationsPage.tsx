/**
 * The organisation directory.
 *
 * The People column is the mirror of the Contacts page's Organisations column:
 * affiliations are stored on the contact, so this page loads contacts too and
 * groups them by organisation to answer "who is here" without a second endpoint.
 */

import { useState, useEffect, Fragment } from "react";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import TableScroll from "../components/ui/TableScroll";
import { useAuth } from "../contexts/AuthContext";
import api from "../services/api";
import {
  ORG_TYPES,
  orgTypeLabel,
} from "../components/organisations/OrganisationConfig";
import OrganisationPeople, {
  peopleAt,
} from "../components/organisations/OrganisationPeople";
import ContactQuickCreateModal from "../components/contacts/ContactQuickCreateModal";
import type { Contact, Organisation, ApiError } from "../types";

const inputClass =
  "w-full border border-navy-200 rounded-lg px-3 py-1.5 text-sm text-navy-900 focus:outline-none focus:ring-2 focus:ring-navy-300";

/** Which organisation a quick-created contact joins, and the text typed to
 *  reach the dialog. */
interface CreateTarget {
  organisationId: string;
  query: string;
}

interface OrgForm {
  name: string;
  org_type: string;
  sector: string;
  state_territory: string;
  website: string;
  abn: string;
  notes: string;
}

export default function OrganisationsPage(): React.JSX.Element {
  const { user } = useAuth();
  const [orgs, setOrgs] = useState<Organisation[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [showAdd, setShowAdd] = useState<boolean>(false);
  const [form, setForm] = useState<OrgForm>({
    name: "",
    org_type: "",
    sector: "",
    state_territory: "",
    website: "",
    abn: "",
    notes: "",
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<OrgForm>({
    name: "",
    org_type: "",
    sector: "",
    state_territory: "",
    website: "",
    abn: "",
    notes: "",
  });
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [creatingContact, setCreatingContact] = useState<CreateTarget | null>(
    null,
  );
  const [error, setError] = useState<string>("");

  const canAdd = user?.role === "admin" || user?.role === "assessor";
  const canEdit = user?.role === "admin" || user?.role === "assessor";
  const canRemove = user?.role === "admin";

  useEffect((): void => {
    api
      .get<Organisation[]>("/organisations")
      .then(({ data }) => {
        setOrgs(data);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
    api
      .get<Contact[]>("/contacts")
      .then(({ data }) => {
        setContacts(data);
      })
      .catch(() => {
        // Every count reads zero rather than the page failing outright.
      });
  }, []);

  // Affiliations live on the contact, so removing an organisation must also drop
  // it from the contacts held here — otherwise a deleted org keeps its people.
  function forgetOrganisation(id: string): void {
    setContacts((prev) =>
      prev.map((contact) =>
        contact.organisation_ids.includes(id)
          ? {
              ...contact,
              organisation_ids: contact.organisation_ids.filter(
                (orgId) => orgId !== id,
              ),
            }
          : contact,
      ),
    );
  }

  async function addOrg(): Promise<void> {
    if (!form.name.trim()) return;
    setError("");
    try {
      const { data } = await api.post<Organisation>("/organisations", {
        name: form.name.trim(),
        org_type: form.org_type || null,
        sector: form.sector.trim() || null,
        state_territory: form.state_territory.trim() || null,
        website: form.website.trim() || null,
        abn: form.abn.trim() || null,
        notes: form.notes.trim() || null,
      });
      setOrgs((prev) => [...prev, data]);
      setForm({
        name: "",
        org_type: "",
        sector: "",
        state_territory: "",
        website: "",
        abn: "",
        notes: "",
      });
      setShowAdd(false);
    } catch (err) {
      const apiError = err as ApiError;
      setError(apiError.response?.data?.detail ?? "Failed to add organisation");
    }
  }

  function startEdit(org: Organisation): void {
    setError("");
    setEditingId(org.id);
    setEditForm({
      name: org.name,
      org_type: org.org_type ?? "",
      sector: org.sector ?? "",
      state_territory: org.state_territory ?? "",
      website: org.website ?? "",
      abn: org.abn ?? "",
      notes: org.notes ?? "",
    });
  }

  function cancelEdit(): void {
    setEditingId(null);
  }

  async function saveEdit(org: Organisation): Promise<void> {
    const changes: Record<string, string | null> = {};
    for (const field of [
      "name",
      "org_type",
      "sector",
      "state_territory",
      "website",
      "abn",
      "notes",
    ]) {
      const next =
        field === "org_type"
          ? editForm[field as keyof OrgForm] || null
          : editForm[field as keyof OrgForm].trim() || null;
      if (next !== (org[field as keyof Organisation] ?? null))
        changes[field] = next;
    }
    if (!editForm.name.trim() || Object.keys(changes).length === 0) {
      setEditingId(null);
      return;
    }
    setError("");
    try {
      const { data } = await api.patch<Organisation>(
        `/organisations/${org.id}`,
        changes,
      );
      setOrgs((prev) => prev.map((o) => (o.id === org.id ? data : o)));
      setEditingId(null);
    } catch (err) {
      const apiError = err as ApiError;
      setError(
        apiError.response?.data?.detail ?? "Failed to update organisation",
      );
    }
  }

  /** A newly created contact joins the list every people count is derived from,
   *  already affiliated with the organisation it was created at. */
  function contactCreated(contact: Contact): void {
    setContacts((prev) => [...prev, contact]);
    setCreatingContact(null);
  }

  const columnCount = canEdit || canRemove ? 6 : 5;

  async function removeOrg(id: string): Promise<void> {
    setError("");
    try {
      await api.delete(`/organisations/${id}`);
      setOrgs((prev) => prev.filter((o) => o.id !== id));
      forgetOrganisation(id);
    } catch (err) {
      const apiError = err as ApiError;
      setError(
        apiError.response?.data?.detail ?? "Failed to remove organisation",
      );
    } finally {
      setConfirmingId(null);
    }
  }

  return (
    <Layout>
      <PageHeader
        title="Organisations"
        description="Organisations linked to pitches and contacts"
        action={
          canAdd && (
            <button
              onClick={() => {
                setShowAdd((s) => !s);
                setError("");
              }}
              className="bg-navy-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-navy-800 transition-colors"
            >
              + Add Organisation
            </button>
          )
        }
      />

      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
          {error}
        </div>
      )}

      {showAdd && canAdd && (
        <div className="mb-4 p-4 bg-navy-50 rounded-lg space-y-2">
          <input
            type="text"
            value={form.name}
            onChange={(e) => {
              setForm((p) => ({ ...p, name: e.target.value }));
            }}
            placeholder="Organisation name (required)"
            className={inputClass}
          />
          <select
            value={form.org_type}
            onChange={(e) => {
              setForm((p) => ({ ...p, org_type: e.target.value }));
            }}
            className={inputClass}
          >
            <option value="">Type (optional)</option>
            {ORG_TYPES.map((type) => (
              <option key={type} value={type}>
                {orgTypeLabel(type)}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={form.sector}
            onChange={(e) => {
              setForm((p) => ({ ...p, sector: e.target.value }));
            }}
            placeholder="Sector (optional)"
            className={inputClass}
          />
          <input
            type="text"
            value={form.state_territory}
            onChange={(e) => {
              setForm((p) => ({ ...p, state_territory: e.target.value }));
            }}
            placeholder="State/Territory (optional)"
            className={inputClass}
          />
          <input
            type="text"
            value={form.website}
            onChange={(e) => {
              setForm((p) => ({ ...p, website: e.target.value }));
            }}
            placeholder="Website (optional)"
            className={inputClass}
          />
          <input
            type="text"
            value={form.abn}
            onChange={(e) => {
              setForm((p) => ({ ...p, abn: e.target.value }));
            }}
            placeholder="ABN (optional)"
            className={inputClass}
          />
          <textarea
            value={form.notes}
            onChange={(e) => {
              setForm((p) => ({ ...p, notes: e.target.value }));
            }}
            placeholder="Notes (optional)"
            className={`${inputClass} resize-none`}
            rows={3}
          />
          <div className="flex gap-2 print:hidden">
            <button
              onClick={() => {
                void addOrg();
              }}
              disabled={!form.name.trim()}
              className="text-xs bg-navy-900 text-white px-3 py-1.5 rounded-lg disabled:opacity-50"
            >
              Create
            </button>
            <button
              onClick={() => {
                setShowAdd(false);
                setForm({
                  name: "",
                  org_type: "",
                  sector: "",
                  state_territory: "",
                  website: "",
                  abn: "",
                  notes: "",
                });
              }}
              className="text-xs border border-navy-200 text-navy-600 px-3 py-1.5 rounded-lg"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-navy-400">Loading...</p>
      ) : orgs.length === 0 ? (
        <div className="bg-white rounded-xl border border-navy-100 p-8 text-center">
          <p className="text-navy-500">No organisations yet.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-navy-100 overflow-hidden">
          <TableScroll>
            <table className="w-full text-sm">
              <thead className="bg-navy-50 border-b border-navy-100">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-navy-700">
                    Name
                  </th>
                  <th className="text-left px-4 py-3 font-semibold text-navy-700">
                    Type
                  </th>
                  <th className="text-left px-4 py-3 font-semibold text-navy-700">
                    Sector
                  </th>
                  <th className="text-left px-4 py-3 font-semibold text-navy-700">
                    State
                  </th>
                  <th className="text-left px-4 py-3 font-semibold text-navy-700">
                    People
                  </th>
                  {(canEdit || canRemove) && (
                    <th className="text-right px-4 py-3 font-semibold text-navy-700 print:hidden">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-50">
                {orgs.map((org) =>
                  editingId === org.id ? (
                    <tr key={org.id} className="bg-navy-50/50">
                      <td colSpan={columnCount} className="px-4 py-3">
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={editForm.name}
                            onChange={(e) => {
                              setEditForm((p) => ({
                                ...p,
                                name: e.target.value,
                              }));
                            }}
                            placeholder="Organisation name (required)"
                            aria-label="Organisation name"
                            className={inputClass}
                          />
                          <select
                            value={editForm.org_type}
                            onChange={(e) => {
                              setEditForm((p) => ({
                                ...p,
                                org_type: e.target.value,
                              }));
                            }}
                            aria-label="Organisation type"
                            className={inputClass}
                          >
                            <option value="">Type (optional)</option>
                            {ORG_TYPES.map((type) => (
                              <option key={type} value={type}>
                                {orgTypeLabel(type)}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={editForm.sector}
                            onChange={(e) => {
                              setEditForm((p) => ({
                                ...p,
                                sector: e.target.value,
                              }));
                            }}
                            placeholder="Sector (optional)"
                            aria-label="Organisation sector"
                            className={inputClass}
                          />
                          <input
                            type="text"
                            value={editForm.state_territory}
                            onChange={(e) => {
                              setEditForm((p) => ({
                                ...p,
                                state_territory: e.target.value,
                              }));
                            }}
                            placeholder="State/Territory (optional)"
                            aria-label="Organisation state/territory"
                            className={inputClass}
                          />
                          <input
                            type="text"
                            value={editForm.website}
                            onChange={(e) => {
                              setEditForm((p) => ({
                                ...p,
                                website: e.target.value,
                              }));
                            }}
                            placeholder="Website (optional)"
                            aria-label="Organisation website"
                            className={inputClass}
                          />
                          <input
                            type="text"
                            value={editForm.abn}
                            onChange={(e) => {
                              setEditForm((p) => ({
                                ...p,
                                abn: e.target.value,
                              }));
                            }}
                            placeholder="ABN (optional)"
                            aria-label="Organisation ABN"
                            className={inputClass}
                          />
                          <textarea
                            value={editForm.notes}
                            onChange={(e) => {
                              setEditForm((p) => ({
                                ...p,
                                notes: e.target.value,
                              }));
                            }}
                            placeholder="Notes (optional)"
                            aria-label="Organisation notes"
                            className={`${inputClass} resize-none`}
                            rows={2}
                          />
                          <div className="flex gap-2 print:hidden">
                            <button
                              onClick={() => {
                                void saveEdit(org);
                              }}
                              disabled={!editForm.name.trim()}
                              className="text-xs bg-navy-900 text-white px-3 py-1.5 rounded-lg disabled:opacity-50"
                            >
                              Save
                            </button>
                            <button
                              onClick={cancelEdit}
                              className="text-xs border border-navy-200 text-navy-600 px-3 py-1.5 rounded-lg"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <Fragment key={org.id}>
                      <tr className="hover:bg-navy-50/50 transition-colors">
                        <td className="px-4 py-3 font-medium text-navy-900">
                          {org.name}
                        </td>
                        <td className="px-4 py-3 text-navy-500 capitalize">
                          {org.org_type?.replace("_", " ") ?? "-"}
                        </td>
                        <td className="px-4 py-3 text-navy-500">
                          {org.sector ?? "-"}
                        </td>
                        <td className="px-4 py-3 text-navy-500">
                          {org.state_territory ?? "-"}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            aria-expanded={expandedId === org.id}
                            aria-label={`${expandedId === org.id ? "Hide" : "Show"} people at ${org.name}`}
                            onClick={() => {
                              setExpandedId((prev) =>
                                prev === org.id ? null : org.id,
                              );
                            }}
                            className="inline-flex items-center gap-1 text-navy-600 hover:text-navy-900"
                          >
                            <span
                              className="text-xs print:hidden"
                              aria-hidden="true"
                            >
                              {expandedId === org.id ? "▾" : "▸"}
                            </span>
                            {peopleAt(contacts, org.id).length}
                          </button>
                        </td>
                        {(canEdit || canRemove) && (
                          <td className="px-4 py-3 text-right print:hidden">
                            {confirmingId === org.id ? (
                              <span className="inline-flex gap-2">
                                <button
                                  onClick={() => {
                                    void removeOrg(org.id);
                                  }}
                                  className="text-xs text-red-600 hover:text-red-800 font-medium"
                                >
                                  Confirm
                                </button>
                                <button
                                  onClick={() => {
                                    setConfirmingId(null);
                                  }}
                                  className="text-xs text-navy-500 hover:text-navy-700"
                                >
                                  Cancel
                                </button>
                              </span>
                            ) : (
                              <span className="inline-flex gap-3">
                                {canEdit && (
                                  <button
                                    onClick={() => {
                                      startEdit(org);
                                    }}
                                    className="text-xs text-navy-600 hover:text-navy-900"
                                  >
                                    Edit
                                  </button>
                                )}
                                {canRemove && (
                                  <button
                                    onClick={() => {
                                      setConfirmingId(org.id);
                                      setError("");
                                    }}
                                    className="text-xs text-red-500 hover:text-red-700"
                                  >
                                    Remove
                                  </button>
                                )}
                              </span>
                            )}
                          </td>
                        )}
                      </tr>
                      {expandedId === org.id && (
                        <tr className="bg-navy-50/30">
                          <td colSpan={columnCount} className="px-4 py-3">
                            <OrganisationPeople
                              organisation={org}
                              contacts={contacts}
                              canEdit={canEdit}
                              onChanged={(contact) => {
                                setContacts((prev) =>
                                  prev.map((c) =>
                                    c.id === contact.id ? contact : c,
                                  ),
                                );
                                setError("");
                              }}
                              onCreate={
                                canEdit
                                  ? (query) => {
                                      setCreatingContact({
                                        organisationId: org.id,
                                        query,
                                      });
                                      setError("");
                                    }
                                  : undefined
                              }
                              onError={setError}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ),
                )}
              </tbody>
            </table>
          </TableScroll>
        </div>
      )}

      {/* Rendered here rather than inside the expanded row: the dialog is fixed
          to the viewport and has no business inside a table cell. */}
      {creatingContact !== null && (
        <ContactQuickCreateModal
          initialQuery={creatingContact.query}
          organisationIds={[creatingContact.organisationId]}
          onCreated={contactCreated}
          onCancel={() => {
            setCreatingContact(null);
          }}
        />
      )}
    </Layout>
  );
}
