"use client";

import { FormEvent, useMemo, useState } from "react";
import { createActivity } from "@/lib/activity";
import { getSupabaseClient } from "@/lib/supabase";
import type { CategoryRow, GearItemRow, ProfileRow } from "@/types/database";
import { MemberBadge } from "./member-badge";

interface GearInventoryProps {
  categories: CategoryRow[];
  gearItems: GearItemRow[];
  members: ProfileRow[];
  userId: string;
}

interface GearWithMember extends GearItemRow {
  holder: ProfileRow | null;
}

interface SaveGearValues {
  name: string;
  description: string;
  category_id: number;
}

export function GearInventory({ categories, gearItems, members, userId }: GearInventoryProps) {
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

  const groupedGear = useMemo(() => {
    return localCategories.map((category) => ({
      category,
      items: localGear.filter((item) => item.category_id === category.id),
    }));
  }, [localCategories, localGear]);

  async function addCategory(event: FormEvent) {
    event.preventDefault();
    if (!newCategory.trim()) return;
    setError(null);
    const sortOrder =
      localCategories.length === 0 ? 1 : Math.max(...localCategories.map((category) => category.sort_order)) + 1;
    const { data, error: insertError } = await supabase
      .from("categories")
      .insert({
        name: newCategory.trim(),
        sort_order: sortOrder,
      })
      .select("*")
      .single();
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setLocalCategories((prev) => [...prev, data].sort((a, b) => a.sort_order - b.sort_order));
    setExpanded((prev) => ({ ...prev, [data.id]: true }));
    setNewCategory("");
    await createActivity({
      userId,
      action: "added",
      entityType: "category",
      entityName: data.name,
      details: "Created inventory category",
    });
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
  }

  return (
    <div className="space-y-4">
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
        </form>
      </section>

      {error ? <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p> : null}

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
                          {localCategories.map((option) => (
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
