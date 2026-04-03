import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface EligibleHonorEvent {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  location: string | null;
  status: string;
  assignment_id: string;
  role: string;
}

/**
 * Hook to fetch events where the referee can submit honor
 * Conditions:
 * 1. Referee is assigned with status "confirmed"
 * 2. Event is completed (status = "SELESAI")
 * 3. No honor has been submitted yet for this event
 */
export function useEligibleHonorEvents() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["eligible-honor-events", user?.id],
    queryFn: async () => {
      if (!user?.id) throw new Error("User not authenticated");

      // 1. Get existing honors for this referee to exclude them
      const { data: existingHonors, error: honorError } = await supabase
        .from("honors")
        .select("event_id")
        .eq("referee_id", user.id)
        .is("deleted_at", null);

      if (honorError) throw honorError;
      const honoredEventIds = (existingHonors || []).map(h => h.event_id).filter(Boolean) as string[];

      // 2. Get confirmed assignments for completed events that haven't been honored
      let query = supabase
        .from("event_assignments")
        .select(`
          id,
          event_id,
          role,
          event:event_id!inner (
            id,
            name,
            start_date,
            end_date,
            location,
            status
          )
        `)
        .eq("referee_id", user.id)
        .eq("status", "confirmed")
        .eq("event.status", "SELESAI")
        .is("deleted_at", null);

      // Exclude already honored events if any
      if (honoredEventIds.length > 0) {
        query = query.not("event_id", "in", `(${honoredEventIds.join(",")})`);
      }

      const { data: assignments, error: assignmentError } = await query;

      if (assignmentError) throw assignmentError;

      // 3. Map to result interface
      return (assignments || []).map(a => {
        const event = a.event as any;
        return {
          id: event.id,
          name: event.name,
          start_date: event.start_date,
          end_date: event.end_date,
          location: event.location,
          status: event.status,
          assignment_id: a.id,
          role: a.role || "UTAMA",
        };
      }) as EligibleHonorEvent[];
    },
    enabled: !!user?.id,
  });
}

/**
 * Check if an honor already exists for a specific event and referee
 */
export function useCheckHonorExists(eventId: string | null) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["check-honor-exists", user?.id, eventId],
    queryFn: async () => {
      if (!user?.id || !eventId) return false;

      const { data, error } = await supabase
        .from("honors")
        .select("id")
        .eq("referee_id", user.id)
        .eq("event_id", eventId)
        .is("deleted_at", null)
        .maybeSingle();

      if (error) throw error;
      return !!data;
    },
    enabled: !!user?.id && !!eventId,
  });
}
