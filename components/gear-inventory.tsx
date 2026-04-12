"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { createActivity } from "@/lib/activity";
import { getSupabaseClient } from "@/lib/supabase";
import type { CategoryRow, GearItemRow, ProfileRow } from "@/types/database";
import { MemberBadge } from "./member-badge";
import { MemberFilterDropdown } from "./member-filter-dropdown";

interface GearInventoryProps {
  categories: CategoryRow[];
  gearItems: GearItemRow[];
  members: ProfileRow[];
  userId: string;
  memberFilterId: string;
  onMemberFilterChange: (memberId: string) => void;
  onWorkspaceRefresh?: () => Promise<void> | void;
}

interface GearWithMember extends GearItemRow {
  holder: ProfileRow | null;
}

interface SaveGearValues {
  name: string;
  description: string;
  category_id: number;
}

interface BulkPreviewItem {
  name: string;
  categoryName: string;
  willCreateCategory: boolean;
}

function sortCategories(a: CategoryRow, b: CategoryRow) {
  const aHasCustomOrder = a.sort_order > 0;
  const bHasCustomOrder = b.sort_order > 0;

  if (aHasCustomOrder && bHasCustomOrder) {
    if (a.sort_order !== b.sort_order) {
      return a.sort_order - b.sort_order;
    }
    return a.name.localeCompare(b.name);
  }

  if (aHasCustomOrder !== bHasCustomOrder) {
    return aHasCustomOrder ? -1 : 1;
  }

  return a.name.localeCompare(b.name);
}

export function GearInventory({
  categories,
  gearItems,
  members,
  userId,
  memberFilterId,
  onMemberFilterChange,
  onWorkspaceRefresh,
}: GearInventoryProps) {
  const supabase = getSupabaseClient();
  const [localCategories, setLocalCategories] = useState(categories);
  const [localGear, setLocalGear] = useState<GearWithMember[]>(
    gearItems.map((item) => ({
      ...item,
      holder: members.find((member) => member.id === item.holder_id) ?? null,
    })),
  );
  const [expanded, setExpanded] = useState<Record<number, boolean>>(() =>
    Object.fromEntries(categories.map((category) => [category.id, true])),
  );
  const [newCategory, setNewCategory] = useState("");
  const [newItem, setNewItem] = useState<Record<number, { name: string; description: string }>>({});
  const [editingCategory, setEditingCategory] = useState<number | null>(null);
  const [editingGear, setEditingGear] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkInput, setBulkInput] = useState("");
  const [bulkSmartParse, setBulkSmartParse] = useState(true);
  const [bulkCategoryId, setBulkCategoryId] = useState<string>(() =>
    categories[0] ? String(categories[0].id) : "",
  );
  const [bulkSubmitting, setBulkSubmitting] = useState(false);

  const sortedCategories = useMemo(
    () => [...localCategories].sort(sortCategories),
    [localCategories],
  );

  useEffect(() => {
    setLocalCategories(categories);
    setExpanded((prev) => ({
      ...Object.fromEntries(categories.map((category) => [category.id, true])),
      ...prev,
    }));
  }, [categories]);

  useEffect(() => {
    setLocalGear(
      gearItems.map((item) => ({
        ...item,
        holder: members.find((member) => member.id === item.holder_id) ?? null,
      })),
    );
  }, [gearItems, members]);

  const groupedGear = useMemo(() => {
    return sortedCategories.map((category) => ({
      category,
      items: localGear
        .filter((item) => memberFilterId === "all" || item.holder_id === memberFilterId)
        .filter((item) => item.category_id === category.id)
        .sort((a, b) => a.name.localeCompare(b.name)),
    }));
  }, [memberFilterId, sortedCategories, localGear]);

  useEffect(() => {
    if (!bulkCategoryId && sortedCategories[0]) {
      setBulkCategoryId(String(sortedCategories[0].id));
    }
  }, [bulkCategoryId, sortedCategories]);

  const bulkPreview = useMemo<BulkPreviewItem[]>(() => {
    const lines = bulkInput
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === 0) return [];

    const selectedCategory =
      sortedCategories.find((category) => String(category.id) === bulkCategoryId) ??
      sortedCategories[0] ??
      null;
    const categoryByName = new Map(
      sortedCategories.map((category) => [category.name.toLowerCase(), category]),
    );

    return lines
      .map((line) => {
        let name = line;
        let categoryName = selectedCategory?.name ?? "";

        if (bulkSmartParse && line.includes(",")) {
          const [lineName, ...rest] = line.split(",");
          name = lineName.trim();
          const parsedCategoryName = rest.join(",").trim();
          if (parsedCategoryName) {
            categoryName = parsedCategoryName;
          }
        }

        if (!name || !categoryName) return null;

        const existingCategory = categoryByName.get(categoryName.toLowerCase());
        return {
          name,
          categoryName,
          willCreateCategory: !existingCategory,
        };
      })
      .filter((item): item is BulkPreviewItem => item !== null);
  }, [bulkCategoryId, bulkInput, bulkSmartParse, sortedCategories]);

  async function syncWorkspaceData() {
    await onWorkspaceRefresh?.();
  }

  async function addCategory(event: FormEvent) {
    event.preventDefault();
    if (!newCategory.trim()) return;
    setError(null);
    const { data, error: insertError } = await supabase
      .from("categories")
      .insert({
        name: newCategory.trim(),
        sort_order: 0,
      })
      .select("*")
      .single();
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setLocalCategories((prev) => [...prev, data]);
    setExpanded((prev) => ({ ...prev, [data.id]: true }));
    setNewCategory("");
    await createActivity({
      userId,
      action: "added",
      entityType: "category",
      entityName: data.name,
      details: "Created inventory category",
    });
    await syncWorkspaceData();
  }

  async function saveCategory(categoryId: number, name: string) {
    if (!name.trim()) return;
    setError(null);
    const existing = localCategories.find((category) => category.id === categoryId);
    const { data, error: updateError } = await supabase
      .from("categories")
      .update({ name: name.trim() })
      .eq("id", categoryId)
      .select("*")
      .single();
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setLocalCategories((prev) => prev.map((category) => (category.id === categoryId ? data : category)));
    setEditingCategory(null);
    await createActivity({
      userId,
      action: "updated",
      entityType: "category",
      entityName: data.name,
      details: `Renamed from ${existing?.name ?? "unknown"}`,
    });
    await syncWorkspaceData();
  }

  async function deleteCategory(categoryId: number) {
    setError(null);
    const category = localCategories.find((entry) => entry.id === categoryId);
    if (!category) return;
    const hasItems = localGear.some((item) => item.category_id === categoryId);
    if (hasItems) {
      setError("Move or delete gear in this category before deleting it.");
      return;
    }

    const { error: deleteError } = await supabase.from("categories").delete().eq("id", categoryId);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setLocalCategories((prev) => prev.filter((entry) => entry.id !== categoryId));
    await createActivity({
      userId,
      action: "deleted",
      entityType: "category",
      entityName: category.name,
      details: "Removed inventory category",
    });
    await syncWorkspaceData();
  }

  async function addGear(categoryId: number, event: FormEvent) {
    event.preventDefault();
    const pending = newItem[categoryId];
    if (!pending?.name.trim()) return;
    setError(null);
    const { data, error: insertError } = await supabase
      .from("gear_items")
      .insert({
        category_id: categoryId,
        name: pending.name.trim(),
        description: pending.description.trim() ? pending.description.trim() : null,
        holder_id: null,
      })
      .select("*")
      .single();
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setLocalGear((prev) => [...prev, { ...data, holder: null }]);
    setNewItem((prev) => ({ ...prev, [categoryId]: { name: "", description: "" } }));
    const category = localCategories.find((entry) => entry.id === categoryId);
    await createActivity({
      userId,
      action: "added",
      entityType: "gear_item",
      entityName: data.name,
      details: `Added to ${category?.name ?? "category"}`,
    });
    await syncWorkspaceData();
  }

  async function saveGear(gearId: number, values: SaveGearValues) {
    setError(null);
    const existing = localGear.find((item) => item.id === gearId);
    const { data, error: updateError } = await supabase
      .from("gear_items")
      .update({
        name: values.name.trim(),
        description: values.description?.trim() ? values.description.trim() : null,
        category_id: values.category_id,
      })
      .eq("id", gearId)
      .select("*")
      .single();
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setLocalGear((prev) =>
      prev.map((item) =>
        item.id === gearId
          ? { ...data, holder: members.find((member) => member.id === data.holder_id) ?? null }
          : item,
      ),
    );
    setEditingGear(null);
    await createActivity({
      userId,
      action: "updated",
      entityType: "gear_item",
      entityName: data.name,
      details: `Updated from ${existing?.name ?? "unknown"}`,
    });
    await syncWorkspaceData();
  }

  async function deleteGear(gearId: number) {
    setError(null);
    const item = localGear.find((entry) => entry.id === gearId);
    if (!item) return;
    const { error: deleteError } = await supabase.from("gear_items").delete().eq("id", gearId);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setLocalGear((prev) => prev.filter((entry) => entry.id !== gearId));
    await createActivity({
      userId,
      action: "deleted",
      entityType: "gear_item",
      entityName: item.name,
      details: "Deleted inventory item",
    });
    await syncWorkspaceData();
  }

  async function updateHolder(gearId: number, holderId: string | null) {
    setError(null);
    const gear = localGear.find((item) => item.id === gearId);
    if (!gear) return;
    const previousHolder = members.find((member) => member.id === gear.holder_id) ?? null;
    const nextHolder = members.find((member) => member.id === holderId) ?? null;
    const { data, error: updateError } = await supabase
      .from("gear_items")
      .update({ holder_id: holderId })
      .eq("id", gearId)
      .select("*")
      .single();
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setLocalGear((prev) =>
      prev.map((item) =>
        item.id === gearId ? { ...data, holder: members.find((member) => member.id === data.holder_id) ?? null } : item,
      ),
    );
    await createActivity({
      userId,
      action: "updated",
      entityType: "gear_item",
      entityName: gear.name,
      details: `Moved holder from ${previousHolder?.display_name ?? "Unassigned"} to ${
        nextHolder?.display_name ?? "Unassigned"
      }`,
    });
    await syncWorkspaceData();
  }

  async function addBulkGearItems() {
    if (bulkPreview.length === 0) return;
    setBulkSubmitting(true);
    setError(null);

    const categoryByName = new Map(
      localCategories.map((category) => [category.name.toLowerCase(), category]),
    );
    const missingCategoryNames = [...new Set(
      bulkPreview
        .map((item) => item.categoryName.trim())
        .filter((categoryName) => !categoryByName.has(categoryName.toLowerCase())),
    )];

    if (missingCategoryNames.length > 0) {
      const { data: createdCategories, error: createCategoryError } = await supabase
        .from("categories")
        .insert(
          missingCategoryNames.map((name) => ({
            name,
            sort_order: 0,
          })),
        )
        .select("*");

      if (createCategoryError) {
        setError(createCategoryError.message);
        setBulkSubmitting(false);
        return;
      }

      const categoryRows = createdCategories ?? [];
      for (const category of categoryRows) {
        categoryByName.set(category.name.toLowerCase(), category);
      }
      setLocalCategories((prev) => [...prev, ...categoryRows]);
      setExpanded((prev) => ({
        ...prev,
        ...Object.fromEntries(categoryRows.map((category) => [category.id, true])),
      }));

      await Promise.all(
        categoryRows.map((category) =>
          createActivity({
            userId,
            action: "added",
            entityType: "category",
            entityName: category.name,
            details: "Auto-created from bulk add",
          }),
        ),
      );
      await syncWorkspaceData();
    }

    const insertPayload = bulkPreview.map((item) => {
      const category = categoryByName.get(item.categoryName.toLowerCase());
      if (!category) {
        throw new Error(`Category ${item.categoryName} is missing.`);
      }
      return {
        name: item.name,
        description: null,
        category_id: category.id,
        holder_id: null,
      };
    });

    const { data: insertedItems, error: insertError } = await supabase
      .from("gear_items")
      .insert(insertPayload)
      .select("*");

    if (insertError) {
      setError(insertError.message);
      setBulkSubmitting(false);
      return;
    }

    const insertedRows = insertedItems ?? [];
    setLocalGear((prev) => [...prev, ...insertedRows.map((item) => ({ ...item, holder: null }))]);

    const categoryById = new Map([...categoryByName.values()].map((category) => [category.id, category]));
    await Promise.all(
      insertedRows.map((item) =>
        createActivity({
          userId,
          action: "added",
          entityType: "gear_item",
          entityName: item.name,
          details: `Bulk added to ${categoryById.get(item.category_id)?.name ?? "category"}`,
        }),
      ),
    );
    await syncWorkspaceData();

    setBulkSubmitting(false);
    setBulkInput("");
    setBulkOpen(false);
  }

  return (
    <div className="space-y-4">
      <section className="panel p-4">
        <h2 className="text-lg font-semibold">Gear Filter</h2>
        <p className="mt-1 text-sm text-slate-400">
          Filter inventory by member currently storing the gear.
        </p>
        <div className="mt-3">
          <MemberFilterDropdown
            members={members}
            value={memberFilterId}
            onChange={onMemberFilterChange}
          />
        </div>
      </section>

      <section className="panel p-4">
        <h2 className="text-lg font-semibold">Categories</h2>
        <p className="mt-1 text-sm text-slate-400">Manage gear groupings for the whole band.</p>
        <form className="mt-4 flex gap-2" onSubmit={addCategory}>
          <input
            className="input-field"
            placeholder="Add category (e.g., Mics)"
            value={newCategory}
            onChange={(event) => setNewCategory(event.target.value)}
          />
          <button className="btn-primary" type="submit">
            Add
          </button>
          <button className="btn-secondary" type="button" onClick={() => setBulkOpen(true)}>
            Bulk Add
          </button>
        </form>
      </section>

      {error ? <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p> : null}

      {bulkOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <section className="panel max-h-[90vh] w-full max-w-2xl overflow-y-auto p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Bulk Add Gear Items</h3>
              <button className="btn-secondary" type="button" onClick={() => setBulkOpen(false)}>
                Close
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <label className="block text-sm text-slate-300">
                Default category
                <select
                  className="input-field mt-1"
                  value={bulkCategoryId}
                  onChange={(event) => setBulkCategoryId(event.target.value)}
                >
                  {sortedCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-2 text-sm text-slate-300">
                <input
                  type="checkbox"
                  checked={bulkSmartParse}
                  onChange={(event) => setBulkSmartParse(event.target.checked)}
                />
                Smart Parse (line with comma becomes &quot;item name, category name&quot;)
              </label>

              <label className="block text-sm text-slate-300">
                Items (one per line)
                <textarea
                  className="input-field mt-1 min-h-[180px]"
                  placeholder="SM58&#10;XLR Cable 25ft, Cables&#10;Main Snake, Cables"
                  value={bulkInput}
                  onChange={(event) => setBulkInput(event.target.value)}
                />
              </label>

              <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-3">
                <h4 className="font-medium text-slate-100">Preview ({bulkPreview.length})</h4>
                {bulkPreview.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-400">No valid lines to add yet.</p>
                ) : (
                  <ul className="mt-2 space-y-2 text-sm">
                    {bulkPreview.map((item, index) => (
                      <li
                        key={`${item.name}-${item.categoryName}-${index}`}
                        className="rounded-lg border border-slate-700 bg-slate-950/60 p-2"
                      >
                        <p className="font-medium text-slate-100">{item.name}</p>
                        <p className="text-xs text-slate-400">
                          Category: {item.categoryName}
                          {item.willCreateCategory ? " (will create category)" : ""}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <button
                className="btn-primary"
                type="button"
                disabled={bulkSubmitting || bulkPreview.length === 0}
                onClick={() => void addBulkGearItems()}
              >
                {bulkSubmitting ? "Adding..." : "Add All"}
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {groupedGear.map(({ category, items }) => {
        const isExpanded = expanded[category.id] ?? true;
        return (
          <section key={category.id} className="panel p-4">
            <div className="flex items-center justify-between gap-2">
              {editingCategory === category.id ? (
                <form
                  className="flex w-full gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const formData = new FormData(event.currentTarget);
                    const name = String(formData.get("name") ?? "");
                    void saveCategory(category.id, name);
                  }}
                >
                  <input className="input-field" name="name" defaultValue={category.name} />
                  <button className="btn-secondary" type="submit">
                    Save
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  className="flex flex-1 items-center justify-between rounded-xl border border-slate-700 px-3 py-2 text-left"
                  onClick={() => setExpanded((prev) => ({ ...prev, [category.id]: !isExpanded }))}
                >
                  <span className="font-semibold">{category.name}</span>
                  <span className="text-sm text-slate-400">{items.length} items</span>
                </button>
              )}
              <div className="flex gap-2">
                <button className="btn-secondary" type="button" onClick={() => setEditingCategory(category.id)}>
                  Edit
                </button>
                <button className="btn-danger" type="button" onClick={() => void deleteCategory(category.id)}>
                  Delete
                </button>
              </div>
            </div>

            {isExpanded ? (
              <div className="mt-4 space-y-3">
                {items.map((item) => (
                  <article key={item.id} className="rounded-xl border border-slate-700 bg-slate-900/60 p-3">
                    {editingGear === item.id ? (
                      <form
                        className="space-y-2"
                        onSubmit={(event) => {
                          event.preventDefault();
                          const formData = new FormData(event.currentTarget);
                          const name = String(formData.get("name") ?? "");
                          const description = String(formData.get("description") ?? "");
                          const categoryId = Number(formData.get("category_id"));
                          void saveGear(item.id, { name, description, category_id: categoryId });
                        }}
                      >
                        <input name="name" className="input-field" defaultValue={item.name} />
                        <input
                          name="description"
                          className="input-field"
                          defaultValue={item.description ?? ""}
                          placeholder="Description"
                        />
                        <select name="category_id" className="input-field" defaultValue={String(item.category_id)}>
                          {sortedCategories.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.name}
                            </option>
                          ))}
                        </select>
                        <div className="flex gap-2">
                          <button type="submit" className="btn-secondary">
                            Save
                          </button>
                          <button type="button" className="btn-secondary" onClick={() => setEditingGear(null)}>
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-semibold">{item.name}</h3>
                            {item.description ? <p className="text-sm text-slate-400">{item.description}</p> : null}
                          </div>
                          <div className="flex gap-2">
                            <button className="btn-secondary" type="button" onClick={() => setEditingGear(item.id)}>
                              Edit
                            </button>
                            <button className="btn-danger" type="button" onClick={() => void deleteGear(item.id)}>
                              Delete
                            </button>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                          <select
                            className="input-field"
                            value={item.holder_id ?? ""}
                            onChange={(event) => void updateHolder(item.id, event.target.value || null)}
                          >
                            <option value="">Unassigned holder</option>
                            {members.map((member) => (
                              <option key={member.id} value={member.id}>
                                {member.display_name}
                              </option>
                            ))}
                          </select>
                          {item.holder ? <MemberBadge profile={item.holder} /> : <span className="text-sm text-slate-400">No holder</span>}
                        </div>
                      </>
                    )}
                  </article>
                ))}

                <form
                  className="rounded-xl border border-dashed border-slate-700 p-3"
                  onSubmit={(event) => void addGear(category.id, event)}
                >
                  <p className="mb-2 text-sm text-slate-300">Add gear item to {category.name}</p>
                  <input
                    className="input-field"
                    placeholder="Item name"
                    value={newItem[category.id]?.name ?? ""}
                    onChange={(event) =>
                      setNewItem((prev) => ({
                        ...prev,
                        [category.id]: { name: event.target.value, description: prev[category.id]?.description ?? "" },
                      }))
                    }
                  />
                  <input
                    className="input-field mt-2"
                    placeholder="Description (optional)"
                    value={newItem[category.id]?.description ?? ""}
                    onChange={(event) =>
                      setNewItem((prev) => ({
                        ...prev,
                        [category.id]: { description: event.target.value, name: prev[category.id]?.name ?? "" },
                      }))
                    }
                  />
                  <button className="btn-primary mt-2" type="submit">
                    Add Item
                  </button>
                </form>
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
