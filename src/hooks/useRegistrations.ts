import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { createNotification } from "@/hooks/useNotifications";

interface PendingRegistration {
  id: string;
  full_name: string;
  email: string | null;
  kabupaten_kota_id: string | null;
  kabupaten_kota_name: string | null;
  requested_role: string | null;
  registration_status: string | null;
  created_at: string | null;
}

interface RegistrationHistory {
  id: string;
  full_name: string;
  email: string | null;
  kabupaten_kota_id: string | null;
  kabupaten_kota_name: string | null;
  requested_role: string | null;
  registration_status: string | null;
  rejected_reason: string | null;
  approved_at: string | null;
  approved_by: string | null;
  approver_name: string | null;
  created_at: string | null;
}

export function usePendingRegistrations() {
  return useQuery({
    queryKey: ["pending-registrations"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_pending_registrations");

      if (error) throw error;
      return data as PendingRegistration[];
    },
  });
}

export function useRegistrationHistory() {
  return useQuery({
    queryKey: ["registration-history"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_registration_history");

      if (error) throw error;
      return data as RegistrationHistory[];
    },
  });
}

export function usePendingCount() {
  return useQuery({
    queryKey: ["pending-registrations-count"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_pending_registrations");

      if (error) throw error;
      return data?.length || 0;
    },
  });
}

export function useApproveRegistration() {
  const queryClient = useQueryClient();
  const { user, isAdminProvinsi, kabupatenKotaId } = useAuth();

  return useMutation({
    mutationFn: async ({ 
      userId, 
      role, 
      userKabupatenKotaId 
    }: { 
      userId: string; 
      role: "wasit" | "panitia";
      userKabupatenKotaId: string | null;
    }) => {
      // 1. Validate regional access
      if (!isAdminProvinsi() && userKabupatenKotaId !== kabupatenKotaId) {
        throw new Error("Tidak berhak approve user dari wilayah lain");
      }

      // 2. Update profile status
      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          registration_status: "approved",
          approved_at: new Date().toISOString(),
          approved_by: user?.id,
        })
        .eq("id", userId);

      if (profileError) throw profileError;

      // 3. Assign role - check if exists first, then insert or update
      const { data: existingRole } = await supabase
        .from("user_roles")
        .select("id")
        .eq("user_id", userId)
        .maybeSingle();

      if (existingRole) {
        // Update existing role
        const { error: roleError } = await supabase
          .from("user_roles")
          .update({ role })
          .eq("user_id", userId);
        if (roleError) throw roleError;
      } else {
        // Insert new role
        const { error: roleError } = await supabase
          .from("user_roles")
          .insert({ user_id: userId, role });
        if (roleError) throw roleError;
      }
    },
    onSuccess: async (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["pending-registrations"] });
      queryClient.invalidateQueries({ queryKey: ["registration-history"] });
      queryClient.invalidateQueries({ queryKey: ["pending-registrations-count"] });
      queryClient.invalidateQueries({ queryKey: ["users"] });

      // Create notification for approved user
      await createNotification({
        userId: variables.userId,
        type: "registration",
        action: "approved",
        title: "Pendaftaran Disetujui",
        message: `Selamat! Pendaftaran Anda sebagai ${variables.role === "wasit" ? "Wasit" : "Panitia"} telah disetujui.`,
        entityType: "profiles",
        entityId: variables.userId,
      });
    },
  });
}

export function useRejectRegistration() {
  const queryClient = useQueryClient();
  const { user, isAdminProvinsi, kabupatenKotaId } = useAuth();

  return useMutation({
    mutationFn: async ({ 
      userId, 
      reason,
      userKabupatenKotaId 
    }: { 
      userId: string; 
      reason: string;
      userKabupatenKotaId: string | null;
    }) => {
      // 1. Validate regional access
      if (!isAdminProvinsi() && userKabupatenKotaId !== kabupatenKotaId) {
        throw new Error("Tidak berhak menolak user dari wilayah lain");
      }

      // 2. Update profile status to rejected with reason
      const { error } = await supabase
        .from("profiles")
        .update({
          registration_status: "rejected",
          rejected_reason: reason,
          approved_at: new Date().toISOString(),
          approved_by: user?.id,
        })
        .eq("id", userId);

      if (error) throw error;
    },
    onSuccess: async (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["pending-registrations"] });
      queryClient.invalidateQueries({ queryKey: ["registration-history"] });
      queryClient.invalidateQueries({ queryKey: ["pending-registrations-count"] });
      queryClient.invalidateQueries({ queryKey: ["users"] });

      // Create notification for rejected user
      await createNotification({
        userId: variables.userId,
        type: "registration",
        action: "rejected",
        title: "Pendaftaran Ditolak",
        message: `Pendaftaran Anda ditolak. Alasan: ${variables.reason}`,
        entityType: "profiles",
        entityId: variables.userId,
      });
    },
  });
}
