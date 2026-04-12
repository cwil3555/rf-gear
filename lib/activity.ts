import type { ActivityLogRow } from "@/types/database";
import { getSupabaseClient } from "@/lib/supabase";

type CreateActivityPayload = {
  userId: string;
  action: ActivityLogRow["action"];
  entityType: ActivityLogRow["entity_type"];
  entityName: ActivityLogRow["entity_name"];
  details?: string | null;
};

export async function createActivity(payload: CreateActivityPayload) {
  const supabase = getSupabaseClient();
  await supabase.from("activity_log").insert({
    user_id: payload.userId,
    action: payload.action,
    entity_type: payload.entityType,
    entity_name: payload.entityName,
    details: payload.details ?? null,
  });
}
