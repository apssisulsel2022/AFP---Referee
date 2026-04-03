import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { createNotification } from "@/hooks/useNotifications";

export type RefereeRole = "UTAMA" | "CADANGAN";
export type AssignmentStatus = "pending" | "confirmed" | "cancelled" | "declined";

export interface EventAssignment {
  id: string;
  event_id: string;
  referee_id: string;
  role: RefereeRole;
  status: AssignmentStatus;
  created_at: string;
  updated_at: string;
  cancellation_reason?: string | null;
  cancelled_by?: string | null;
  // Joined data
  referee?: {
    id: string;
    full_name: string;
    license_level: string | null;
    profile_photo_url: string | null;
    kabupaten_kota?: {
      id: string;
      name: string;
    } | null;
  } | null;
  event?: {
    id: string;
    name: string;
    start_date: string | null;
    end_date: string | null;
    status: string;
  } | null;
  cancelled_by_profile?: {
    id: string;
    full_name: string;
  } | null;
}

export interface AvailableReferee {
  id: string;
  full_name: string;
  license_level: string | null;
  profile_photo_url: string | null;
  is_active: boolean;
  kabupaten_kota_id: string | null;
  kabupaten_kota_name: string | null;
  has_conflict: boolean;
}

// Get assignments for a specific event
export function useEventAssignments(eventId: string) {
  return useQuery({
    queryKey: ["event-assignments", eventId],
    queryFn: async () => {
      // Fetch assignments with joined referee and kabupaten_kota in a single request
      const { data, error } = await supabase
        .from("event_assignments")
        .select(`
          *,
          referee:referee_id (
            id, 
            full_name, 
            license_level, 
            profile_photo_url, 
            kabupaten_kota:kabupaten_kota_id (id, name)
          )
        `)
        .eq("event_id", eventId)
        .order("role", { ascending: true });

      if (error) throw error;
      return (data as unknown as EventAssignment[]) || [];
    },
    enabled: !!eventId,
  });
}

/**
 * Hook to get available referees for assignment.
 * Filters for active referees and checks for date conflicts with other events.
 */
export function useAvailableReferees(eventId: string) {
  return useQuery({
    queryKey: ["available-referees", eventId],
    queryFn: async () => {
      // 1. Get current event details to check for date overlaps
      const { data: event, error: eventError } = await supabase
        .from("events")
        .select("start_date, end_date, status")
        .eq("id", eventId)
        .single();

      if (eventError) throw eventError;
      if (!event) throw new Error("Event tidak ditemukan");
      if (event.status !== "DISETUJUI") {
        throw new Error("Hanya event yang disetujui yang bisa ditugaskan wasit");
      }

      // 2. Get all active referees (role: wasit) using RPC
      const { data: referees, error: refError } = await supabase
        .rpc("get_referees", { _is_active: true });

      if (refError) throw refError;

      // 3. Get all active assignments and their event dates to identify conflicts
      // This identifies any referee who is already busy during the current event's timeframe
      const { data: assignments, error: assignmentError } = await supabase
        .from("event_assignments")
        .select(`
          referee_id,
          event:event_id (id, start_date, end_date)
        `)
        .neq("status", "cancelled");

      if (assignmentError) throw assignmentError;

      const eStart = event.start_date || "";
      const eEnd = event.end_date || eStart;

      // 4. Identify referees with date conflicts
      const refereesWithConflicts = new Set<string>();
      
      (assignments || []).forEach(a => {
        const assignEvent = a.event as any; // Type casting for nested joined data
        if (!assignEvent?.start_date || !eStart) return;
        
        const aStart = assignEvent.start_date;
        const aEnd = assignEvent.end_date || aStart;
        
        // Date overlap formula: (StartA <= EndB) and (EndA >= StartB)
        if (aStart <= eEnd && aEnd >= eStart) {
          refereesWithConflicts.add(a.referee_id);
        }
      });

      // 5. Get referees already assigned to THIS specific event
      const assignedToThisEvent = new Set(
        (assignments || [])
          .filter(a => (a.event as any)?.id === eventId)
          .map(a => a.referee_id)
      );

      // 6. Map and filter results
      return (referees || [])
        .filter((r: { id: string }) => !assignedToThisEvent.has(r.id))
        .map((r: any) => ({
          id: r.id,
          full_name: r.full_name,
          license_level: r.license_level,
          profile_photo_url: r.profile_photo_url,
          is_active: r.is_active,
          kabupaten_kota_id: r.kabupaten_kota_id,
          kabupaten_kota_name: r.kabupaten_kota_name,
          has_conflict: refereesWithConflicts.has(r.id),
        })) as AvailableReferee[];
    },
    enabled: !!eventId,
  });
}

// Get referee's assignments with joined event details
export function useRefereeAssignments(refereeId: string) {
  return useQuery({
    queryKey: ["referee-assignments", refereeId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("event_assignments")
        .select(`
          *,
          event:event_id (
            id, 
            name, 
            start_date, 
            end_date, 
            status, 
            location, 
            kabupaten_kota:kabupaten_kota_id (id, name)
          )
        `)
        .eq("referee_id", refereeId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data as unknown as EventAssignment[]) || [];
    },
    enabled: !!refereeId,
  });
}

// Assign referee to event
export function useAssignReferee() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      eventId,
      refereeId,
      role = "CADANGAN",
    }: {
      eventId: string;
      refereeId: string;
      role?: RefereeRole;
    }) => {
      const { data, error } = await supabase
        .from("event_assignments")
        .insert({
          event_id: eventId,
          referee_id: refereeId,
          role,
          status: "pending",
        })
        .select()
        .single();

      if (error) {
        // Parse trigger error messages
        if (error.message.includes("unapproved event")) {
          throw new Error("Event belum disetujui");
        }
        if (error.message.includes("inactive referee")) {
          throw new Error("Wasit tidak aktif");
        }
        if (error.message.includes("schedule conflict")) {
          throw new Error("Wasit sudah bertugas di event lain pada tanggal yang sama");
        }
        throw error;
      }

      // Fetch event name for notification
      const { data: event } = await supabase
        .from("events")
        .select("name")
        .eq("id", eventId)
        .single();

      return { ...data, eventName: event?.name || "Event" };
    },
    onSuccess: async (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["event-assignments", variables.eventId] });
      queryClient.invalidateQueries({ queryKey: ["available-referees", variables.eventId] });
      queryClient.invalidateQueries({ queryKey: ["referee-assignments", variables.refereeId] });

      // Create in-app notification for referee
      await createNotification({
        userId: variables.refereeId,
        type: "assignment",
        action: "assigned",
        title: "Penugasan Baru",
        message: `Anda ditugaskan sebagai wasit ${variables.role || "CADANGAN"} pada ${data.eventName}.`,
        entityType: "event_assignments",
        entityId: data.id,
      });

      // Send email notification (async, don't await)
      supabase.functions.invoke("send-assignment-notification", {
        body: {
          assignmentId: data.id,
          refereeId: variables.refereeId,
          eventId: variables.eventId,
          type: "assignment",
          role: variables.role,
        },
      }).catch((err) => {
        console.error("Failed to send assignment email:", err);
      });

      toast.success("Wasit berhasil ditugaskan");
    },
    onError: (error) => {
      toast.error(error.message || "Gagal menugaskan wasit");
    },
  });
}

// Update assignment (role or status)
export function useUpdateAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      assignmentId,
      role,
      status,
    }: {
      assignmentId: string;
      role?: RefereeRole;
      status?: AssignmentStatus;
    }) => {
      const updates: Record<string, unknown> = {};
      if (role) updates.role = role;
      if (status) updates.status = status;

      const { data, error } = await supabase
        .from("event_assignments")
        .update(updates)
        .eq("id", assignmentId)
        .select(`*, event_id, referee_id`)
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["event-assignments", data.event_id] });
      queryClient.invalidateQueries({ queryKey: ["available-referees", data.event_id] });
      queryClient.invalidateQueries({ queryKey: ["referee-assignments", data.referee_id] });
      toast.success("Penugasan berhasil diperbarui");
    },
    onError: (error) => {
      toast.error("Gagal memperbarui penugasan: " + error.message);
    },
  });
}

// Remove assignment (set status to cancelled)
export function useRemoveAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ assignmentId }: { assignmentId: string }) => {
      const { data, error } = await supabase
        .from("event_assignments")
        .update({ status: "cancelled" })
        .eq("id", assignmentId)
        .select(`*, event_id, referee_id`)
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["event-assignments", data.event_id] });
      queryClient.invalidateQueries({ queryKey: ["available-referees", data.event_id] });
      queryClient.invalidateQueries({ queryKey: ["referee-assignments", data.referee_id] });
      toast.success("Penugasan wasit dibatalkan");
    },
    onError: (error) => {
      toast.error("Gagal membatalkan penugasan: " + error.message);
    },
  });
}

// Confirm or decline assignment (for referees)
export function useConfirmAssignment() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async ({
      assignmentId,
      confirm,
    }: {
      assignmentId: string;
      confirm: boolean;
    }) => {
      // Verify the assignment belongs to current user
      const { data: assignment, error: fetchError } = await supabase
        .from("event_assignments")
        .select("*")
        .eq("id", assignmentId)
        .eq("referee_id", user?.id)
        .maybeSingle();

      if (fetchError) throw fetchError;
      if (!assignment) {
        throw new Error("Penugasan tidak ditemukan atau Anda tidak memiliki akses");
      }

      // Update the assignment status
      const newStatus = confirm ? "confirmed" : "declined";
      const { data, error } = await supabase
        .from("event_assignments")
        .update({ status: newStatus })
        .eq("id", assignmentId)
        .eq("referee_id", user?.id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        throw new Error("Gagal mengupdate penugasan. Pastikan Anda memiliki akses.");
      }
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["referee-events"] });
      queryClient.invalidateQueries({ queryKey: ["event-assignments"] });
      queryClient.invalidateQueries({ queryKey: ["referee-assignments"] });
      toast.success(
        variables.confirm 
          ? "Penugasan berhasil dikonfirmasi" 
          : "Penugasan berhasil ditolak"
      );
    },
    onError: (error) => {
      toast.error(error.message || "Gagal mengubah status penugasan");
    },
  });
}

// Cancel confirmed assignment (Admin Provinsi only)
export function useCancelConfirmedAssignment() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async ({
      assignmentId,
      reason,
    }: {
      assignmentId: string;
      reason: string;
    }) => {
      if (!user) throw new Error("User tidak terautentikasi");
      if (!reason.trim()) throw new Error("Alasan pembatalan wajib diisi");

      // Update assignment status to cancelled with reason
      const { data, error } = await supabase
        .from("event_assignments")
        .update({
          status: "cancelled",
          cancellation_reason: reason.trim(),
          cancelled_by: user.id,
        })
        .eq("id", assignmentId)
        .select(`*, event_id, referee_id`)
        .single();

      if (error) throw error;

      // Log to audit
      await supabase.from("audit_logs").insert({
        action: "CANCEL_ASSIGNMENT",
        entity_type: "event_assignments",
        entity_id: assignmentId,
        actor_id: user.id,
        metadata: { reason },
        new_data: { status: "cancelled", cancellation_reason: reason },
      });

      return data;
    },
    onSuccess: async (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["event-assignments", data.event_id] });
      queryClient.invalidateQueries({ queryKey: ["available-referees", data.event_id] });
      queryClient.invalidateQueries({ queryKey: ["referee-assignments", data.referee_id] });
      queryClient.invalidateQueries({ queryKey: ["referee-events"] });

      // Fetch event name for notification
      const { data: event } = await supabase
        .from("events")
        .select("name")
        .eq("id", data.event_id)
        .single();

      // Create notification for referee
      await createNotification({
        userId: data.referee_id,
        type: "assignment",
        action: "cancelled",
        title: "Penugasan Dibatalkan",
        message: `Penugasan Anda pada ${event?.name || "event"} telah dibatalkan.${variables.reason ? ` Alasan: ${variables.reason}` : ""}`,
        entityType: "event_assignments",
        entityId: data.id,
      });

      toast.success("Penugasan berhasil dibatalkan");
    },
    onError: (error) => {
      toast.error(error.message || "Gagal membatalkan penugasan");
    },
  });
}

// Helper functions
export function getRoleBadgeVariant(role: RefereeRole): "primary" | "info" {
  return role === "UTAMA" ? "primary" : "info";
}

export function getStatusBadgeVariant(status: AssignmentStatus) {
  switch (status) {
    case "confirmed":
      return "success" as const;
    case "cancelled":
    case "declined":
      return "error" as const;
    default:
      return "warning" as const;
  }
}
