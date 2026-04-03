import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

export interface RefereeCard {
  id: string;
  referee_id: string;
  card_number: string;
  verification_code: string;
  issued_at: string;
  expires_at: string | null;
  status: "active" | "suspended" | "revoked" | "expired";
  last_verified_at: string | null;
  verification_count: number;
  created_at: string;
  updated_at: string;
  // Joined data
  referee?: {
    id: string;
    full_name: string;
    profile_photo_url: string | null;
    license_level: string | null;
    license_expiry: string | null;
    afk_origin: string | null;
    is_active: boolean | null;
    kabupaten_kota?: {
      name: string;
    } | null;
  };
}

export interface CardVerificationLog {
  id: string;
  card_id: string;
  verified_at: string;
  ip_address: string | null;
  user_agent: string | null;
  location: string | null;
}

// Generate verification code (UUID-like string)
function generateVerificationCode(): string {
  return crypto.randomUUID().replace(/-/g, "");
}

// Hook: Get current user's referee card
export function useMyRefereeCard() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["my-referee-card", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;

      const { data, error } = await supabase
        .from("referee_cards")
        .select(`
          *,
          referee:profiles(
            id,
            full_name,
            profile_photo_url,
            license_level,
            license_expiry,
            afk_origin,
            is_active,
            kabupaten_kota:kabupaten_kota(name)
          )
        `)
        .eq("referee_id", user.id)
        .maybeSingle();

      if (error) throw error;
      return data as RefereeCard | null;
    },
    enabled: !!user?.id,
  });
}

// Hook: Get all referee cards (admin) - alias for Settings page
export function useAllRefereeCards() {
  return useRefereeCards();
}

// Hook: Get all referee cards (admin)
export function useRefereeCards(filters?: {
  status?: string;
  search?: string;
}) {
  return useQuery({
    queryKey: ["referee-cards", filters],
    queryFn: async () => {
      let query = supabase
        .from("referee_cards")
        .select(`
          *,
          referee:profiles(
            id,
            full_name,
            profile_photo_url,
            license_level,
            license_expiry,
            afk_origin,
            is_active,
            kabupaten_kota:kabupaten_kota(name)
          )
        `)
        .order("created_at", { ascending: false });

      if (filters?.status) {
        query = query.eq("status", filters.status);
      }

      const { data, error } = await query;
      if (error) throw error;

      let filteredData = data as RefereeCard[];

      // Client-side search filter
      if (filters?.search) {
        const search = filters.search.toLowerCase();
        filteredData = filteredData.filter(
          (card) =>
            card.card_number.toLowerCase().includes(search) ||
            card.referee?.full_name?.toLowerCase().includes(search)
        );
      }

      return filteredData;
    },
  });
}

// Hook: Revoke card (admin)
export function useRevokeCard() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (cardId: string) => {
      const { data, error } = await supabase
        .from("referee_cards")
        .update({ status: "revoked" })
        .eq("id", cardId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["referee-cards"] });
      queryClient.invalidateQueries({ queryKey: ["my-referee-card"] });
      toast.success("ID Card berhasil dicabut");
    },
    onError: (error: any) => {
      toast.error(error.message || "Gagal mencabut ID Card");
    },
  });
}

// Hook: Renew expired card (admin)
export function useRenewCard() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (cardId: string) => {
      // Get the card to find referee's license expiry
      const { data: card } = await supabase
        .from("referee_cards")
        .select("referee_id")
        .eq("id", cardId)
        .single();

      if (!card) throw new Error("Card not found");

      // Get referee's updated license expiry
      const { data: referee } = await supabase
        .from("profiles")
        .select("license_expiry")
        .eq("id", card.referee_id)
        .single();

      const { data, error } = await supabase
        .from("referee_cards")
        .update({ 
          status: "active",
          expires_at: referee?.license_expiry || null,
          issued_at: new Date().toISOString(),
        })
        .eq("id", cardId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["referee-cards"] });
      queryClient.invalidateQueries({ queryKey: ["my-referee-card"] });
      toast.success("ID Card berhasil diperpanjang");
    },
    onError: (error: any) => {
      toast.error(error.message || "Gagal memperpanjang ID Card");
    },
  });
}

// Hook: Generate new card for a referee
export function useGenerateCard() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (refereeId: string) => {
      // First check if card already exists
      const { data: existing } = await supabase
        .from("referee_cards")
        .select("id")
        .eq("referee_id", refereeId)
        .maybeSingle();

      if (existing) {
        throw new Error("Wasit ini sudah memiliki ID Card");
      }

      // Get card number from database function
      const { data: cardNumber, error: cardNumError } = await supabase
        .rpc("generate_card_number", { p_referee_id: refereeId });

      if (cardNumError) throw cardNumError;

      // Get referee license expiry for card expiry
      const { data: referee } = await supabase
        .from("profiles")
        .select("license_expiry")
        .eq("id", refereeId)
        .single();

      const verificationCode = generateVerificationCode();

      const { data, error } = await supabase
        .from("referee_cards")
        .insert({
          referee_id: refereeId,
          card_number: cardNumber,
          verification_code: verificationCode,
          expires_at: referee?.license_expiry || null,
          status: "active",
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["referee-cards"] });
      queryClient.invalidateQueries({ queryKey: ["my-referee-card"] });
      toast.success("ID Card berhasil dibuat");
    },
    onError: (error: any) => {
      toast.error(error.message || "Gagal membuat ID Card");
    },
  });
}

// Hook: Regenerate card (new verification code)
export function useRegenerateCard() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (cardId: string) => {
      const newVerificationCode = generateVerificationCode();

      const { data, error } = await supabase
        .from("referee_cards")
        .update({
          verification_code: newVerificationCode,
          issued_at: new Date().toISOString(),
        })
        .eq("id", cardId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["referee-cards"] });
      queryClient.invalidateQueries({ queryKey: ["my-referee-card"] });
      toast.success("ID Card berhasil di-regenerate");
    },
    onError: (error: any) => {
      toast.error(error.message || "Gagal regenerate ID Card");
    },
  });
}

// Hook: Update card status
export function useUpdateCardStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      cardId,
      status,
    }: {
      cardId: string;
      status: "active" | "suspended" | "revoked";
    }) => {
      const { data, error } = await supabase
        .from("referee_cards")
        .update({ status })
        .eq("id", cardId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["referee-cards"] });
      queryClient.invalidateQueries({ queryKey: ["my-referee-card"] });
      const statusLabels = {
        active: "diaktifkan",
        suspended: "disuspend",
        revoked: "dicabut",
      };
      toast.success(`ID Card berhasil ${statusLabels[variables.status]}`);
    },
    onError: (error: any) => {
      toast.error(error.message || "Gagal mengubah status");
    },
  });
}

// Hook: Verify card (public)
export function useVerifyCard(code: string) {
  return useQuery({
    queryKey: ["verify-card", code],
    queryFn: async () => {
      if (!code) return null;

      // Get card data
      const { data: card, error } = await supabase
        .from("referee_cards")
        .select(`
          *,
          referee:profiles(
            id,
            full_name,
            profile_photo_url,
            license_level,
            license_expiry,
            afk_origin,
            is_active,
            kabupaten_kota:kabupaten_kota(name)
          )
        `)
        .eq("verification_code", code)
        .maybeSingle();

      if (error) throw error;
      if (!card) return { valid: false, message: "Kartu tidak ditemukan" };

      // Check status
      if (card.status === "revoked") {
        return { valid: false, message: "Kartu ini telah dicabut" };
      }
      if (card.status === "suspended") {
        return { valid: false, message: "Kartu ini sedang disuspend" };
      }
      if (card.status === "expired") {
        return { valid: false, message: "Kartu ini sudah kadaluarsa" };
      }

      // Check expiry
      if (card.expires_at && new Date(card.expires_at) < new Date()) {
        return { valid: false, message: "Kartu ini sudah kadaluarsa" };
      }

      // Log verification
      await supabase.from("card_verification_logs").insert({
        card_id: card.id,
      });

      // Update verification count
      await supabase
        .from("referee_cards")
        .update({
          verification_count: (card.verification_count || 0) + 1,
          last_verified_at: new Date().toISOString(),
        })
        .eq("id", card.id);

      return {
        valid: true,
        card: card as RefereeCard,
      };
    },
    enabled: !!code,
    staleTime: 0, // Always fresh for verification
  });
}

// Hook: Get verification logs for a card
export function useCardVerificationLogs(cardId: string) {
  return useQuery({
    queryKey: ["card-verification-logs", cardId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("card_verification_logs")
        .select("*")
        .eq("card_id", cardId)
        .order("verified_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      return data as CardVerificationLog[];
    },
    enabled: !!cardId,
  });
}

// Hook: Bulk generate cards for referees without cards
export function useBulkGenerateCards() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      // Get all referees without cards
      const { data: referees, error: refError } = await supabase
        .from("profiles")
        .select("id, license_expiry")
        .eq("is_active", true)
        .eq("is_profile_complete", true)
        .is("deleted_at", null);

      if (refError) throw refError;

      // Get existing cards
      const { data: existingCards } = await supabase
        .from("referee_cards")
        .select("referee_id");

      const existingRefereeIds = new Set(
        existingCards?.map((c) => c.referee_id) || []
      );

      // Filter referees without cards
      const refereesWithoutCards = referees?.filter(
        (r) => !existingRefereeIds.has(r.id)
      ) || [];

      let created = 0;
      let failed = 0;

      for (const referee of refereesWithoutCards) {
        try {
          const { data: cardNumber } = await supabase
            .rpc("generate_card_number", { p_referee_id: referee.id });

          await supabase.from("referee_cards").insert({
            referee_id: referee.id,
            card_number: cardNumber,
            verification_code: generateVerificationCode(),
            expires_at: referee.license_expiry || null,
            status: "active",
          });

          created++;
        } catch (e) {
          failed++;
        }
      }

      return { created, failed, total: refereesWithoutCards.length };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["referee-cards"] });
      toast.success(
        `Berhasil membuat ${result.created} ID Card` +
        (result.failed > 0 ? `, ${result.failed} gagal` : "")
      );
    },
    onError: (error: any) => {
      toast.error(error.message || "Gagal membuat ID Card massal");
    },
  });
}

// Hook: Auto-generate card for current user if eligible
export function useAutoGenerateCard() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!user?.id) return null;

      // Check if card already exists
      const { data: existing } = await supabase
        .from("referee_cards")
        .select("id")
        .eq("referee_id", user.id)
        .maybeSingle();

      if (existing) {
        return null; // Already has card
      }

      // Check if profile is complete
      const { data: profile } = await supabase
        .from("profiles")
        .select("is_profile_complete, license_expiry")
        .eq("id", user.id)
        .single();

      if (!profile?.is_profile_complete) {
        return null; // Profile not complete
      }

      // Generate card number
      const { data: cardNumber, error: cardNumError } = await supabase
        .rpc("generate_card_number", { p_referee_id: user.id });

      if (cardNumError) throw cardNumError;

      const verificationCode = generateVerificationCode();

      const { data, error } = await supabase
        .from("referee_cards")
        .insert({
          referee_id: user.id,
          card_number: cardNumber,
          verification_code: verificationCode,
          expires_at: profile.license_expiry || null,
          status: "active",
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      if (data) {
        queryClient.invalidateQueries({ queryKey: ["my-referee-card"] });
        toast.success("ID Card Anda telah dibuat otomatis!", {
          description: `Nomor kartu: ${data.card_number}`,
          action: {
            label: "Lihat",
            onClick: () => window.location.href = "/referee/id-card",
          },
        });
      }
    },
    onError: (error: any) => {
      console.error("Auto-generate card failed:", error);
    },
  });
}
