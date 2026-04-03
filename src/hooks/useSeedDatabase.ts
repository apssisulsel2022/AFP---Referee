import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface SeedResult {
  success: boolean;
  message: string;
  summary: {
    users_created: number;
    users_skipped: number;
    events_created: number;
    assignments_created: number;
    honors_created: number;
    reviews_created: number;
  };
  created_users?: { email: string; id: string; role: string }[];
  skipped_users?: { email: string; reason: string }[];
  errors?: { email: string; error: string }[];
}

export function useSeedDatabase() {
  const [isSeeding, setIsSeeding] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);

  const seedDatabase = async (): Promise<SeedResult | null> => {
    setIsSeeding(true);
    setProgress('Memulai seeding database...');

    try {
      setProgress('Menghubungi server...');
      
      const { data, error } = await supabase.functions.invoke('seed-database', {
        method: 'POST',
      });

      if (error) {
        throw new Error(error.message);
      }

      if (!data.success) {
        throw new Error(data.error || 'Seed database gagal');
      }

      setProgress('Seeding selesai!');
      toast.success('Database berhasil di-seed!', {
        description: `${data.summary.users_created} user dibuat, ${data.summary.events_created} event dibuat`,
      });

      return data as SeedResult;
    } catch (error) {
      console.error('Seed error:', error);
      toast.error('Gagal melakukan seed database', {
        description: error instanceof Error ? error.message : 'Terjadi kesalahan',
      });
      return null;
    } finally {
      setIsSeeding(false);
      setTimeout(() => setProgress(null), 3000);
    }
  };

  return {
    seedDatabase,
    isSeeding,
    progress,
  };
}

// Seed data summary for display
export const SEED_DATA_SUMMARY = {
  users: [
    { role: 'Admin Provinsi', count: 1, password: 'Admin123!' },
    { role: 'Admin Kab/Kota', count: 2, password: 'Admin123!' },
    { role: 'Panitia', count: 2, password: 'Panitia123!' },
    { role: 'Evaluator', count: 1, password: 'Evaluator123!' },
    { role: 'Wasit', count: 15, password: 'Wasit123!' },
  ],
  wasitDetails: [
    { level: 'Level 1', count: 5, description: '5 wasit dengan lisensi Level 1 (tertinggi)' },
    { level: 'Level 2', count: 6, description: '6 wasit dengan lisensi Level 2, termasuk 1 inactive dan 1 expired' },
    { level: 'Level 3', count: 4, description: '4 wasit dengan lisensi Level 3, beberapa akan segera expired' },
  ],
  events: {
    total: 5,
    description: '5 event dengan berbagai status (Selesai, Disetujui, Diajukan, Ditolak)',
  },
  other: [
    'Penugasan wasit ke event',
    'Honor untuk event yang selesai',
    'Review publik untuk wasit',
  ],
};
