import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SeedUser {
  email: string;
  password: string;
  full_name: string;
  role: "admin_provinsi" | "admin_kab_kota" | "panitia" | "wasit" | "evaluator";
  kabupaten_kota_id?: string;
  birth_date?: string;
  license_level?: string;
  license_expiry?: string;
  afk_origin?: string;
  occupation?: string;
  is_active?: boolean;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    console.log("Starting database seeding...");

    // Get kabupaten_kota data
    const { data: kabKota } = await supabaseAdmin
      .from("kabupaten_kota")
      .select("id, name")
      .order("name");

    if (!kabKota || kabKota.length === 0) {
      return new Response(
        JSON.stringify({ error: "No kabupaten_kota data found" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const kabKotaMap = new Map(kabKota.map(k => [k.name, k.id]));
    
    // Get IDs for various kabupaten/kota
    const makassarId = kabKotaMap.get("Kota Makassar") || kabKota[0].id;
    const gowaId = kabKotaMap.get("Kabupaten Gowa") || kabKota[1]?.id || kabKota[0].id;
    const marosId = kabKotaMap.get("Kabupaten Maros") || kabKota[2]?.id || kabKota[0].id;
    const takalarId = kabKotaMap.get("Kabupaten Takalar") || kabKota[3]?.id || kabKota[0].id;
    const boneId = kabKotaMap.get("Kabupaten Bone") || kabKota[4]?.id || kabKota[0].id;
    const bulukumbaId = kabKotaMap.get("Kabupaten Bulukumba") || kabKota[5]?.id || kabKota[0].id;
    const sinjaiId = kabKotaMap.get("Kabupaten Sinjai") || kabKota[6]?.id || kabKota[0].id;
    const jenepontoId = kabKotaMap.get("Kabupaten Jeneponto") || kabKota[7]?.id || kabKota[0].id;
    const bantaengId = kabKotaMap.get("Kabupaten Bantaeng") || kabKota[8]?.id || kabKota[0].id;
    const wajoId = kabKotaMap.get("Kabupaten Wajo") || kabKota[9]?.id || kabKota[0].id;
    const soppengId = kabKotaMap.get("Kabupaten Soppeng") || kabKota[10]?.id || kabKota[0].id;
    const parepareId = kabKotaMap.get("Kota Parepare") || kabKota[11]?.id || kabKota[0].id;

    // Define seed users - 15 wasit with various license levels, status, and locations
    const seedUsers: SeedUser[] = [
      // Admin Provinsi
      {
        email: "admin.provinsi@afp-referee.id",
        password: "Admin123!",
        full_name: "Admin Provinsi AFP - Referee",
        role: "admin_provinsi",
        kabupaten_kota_id: makassarId,
        occupation: "Administrator",
      },
      // Admin Kab/Kota
      {
        email: "admin.makassar@afp-referee.id",
        password: "Admin123!",
        full_name: "Admin Kota Makassar",
        role: "admin_kab_kota",
        kabupaten_kota_id: makassarId,
        occupation: "Administrator",
      },
      {
        email: "admin.gowa@afp-referee.id",
        password: "Admin123!",
        full_name: "Admin Kabupaten Gowa",
        role: "admin_kab_kota",
        kabupaten_kota_id: gowaId,
        occupation: "Administrator",
      },
      // Panitia
      {
        email: "panitia.makassar@afp-referee.id",
        password: "Panitia123!",
        full_name: "Panitia Makassar 1",
        role: "panitia",
        kabupaten_kota_id: makassarId,
        occupation: "Event Organizer",
      },
      {
        email: "panitia.gowa@afp-referee.id",
        password: "Panitia123!",
        full_name: "Panitia Gowa 1",
        role: "panitia",
        kabupaten_kota_id: gowaId,
        occupation: "Event Organizer",
      },
      // Evaluator
      {
        email: "evaluator@afp-referee.id",
        password: "Evaluator123!",
        full_name: "Evaluator AFP - Referee",
        role: "evaluator",
        kabupaten_kota_id: makassarId,
        occupation: "Evaluator",
      },
      // ============= 15 WASIT =============
      // Level 1 (Lisensi C) - 5 wasit
      {
        email: "ahmad.rizky@afp-referee.id",
        password: "Wasit123!",
        full_name: "Ahmad Rizky Pratama",
        role: "wasit",
        kabupaten_kota_id: makassarId,
        birth_date: "1990-05-15",
        license_level: "level_1",
        license_expiry: "2026-12-31",
        afk_origin: "AFK Makassar",
        occupation: "Guru Olahraga",
        is_active: true,
      },
      {
        email: "budi.santoso@afp-referee.id",
        password: "Wasit123!",
        full_name: "Budi Santoso",
        role: "wasit",
        kabupaten_kota_id: gowaId,
        birth_date: "1988-08-20",
        license_level: "level_1",
        license_expiry: "2026-06-30",
        afk_origin: "AFK Gowa",
        occupation: "Pelatih Futsal",
        is_active: true,
      },
      {
        email: "gunawan.setiawan@afp-referee.id",
        password: "Wasit123!",
        full_name: "Gunawan Setiawan",
        role: "wasit",
        kabupaten_kota_id: boneId,
        birth_date: "1991-09-30",
        license_level: "level_1",
        license_expiry: "2026-03-20",
        afk_origin: "AFK Bone",
        occupation: "PNS",
        is_active: true,
      },
      {
        email: "kurnia.hidayat@afp-referee.id",
        password: "Wasit123!",
        full_name: "Kurnia Hidayat",
        role: "wasit",
        kabupaten_kota_id: jenepontoId,
        birth_date: "1987-04-22",
        license_level: "level_1",
        license_expiry: "2026-08-20",
        afk_origin: "AFK Jeneponto",
        occupation: "Wiraswasta",
        is_active: true,
      },
      {
        email: "oscar.pratama@afp-referee.id",
        password: "Wasit123!",
        full_name: "Oscar Pratama",
        role: "wasit",
        kabupaten_kota_id: parepareId,
        birth_date: "1989-11-08",
        license_level: "level_1",
        license_expiry: "2026-07-15",
        afk_origin: "AFK Parepare",
        occupation: "Karyawan BUMN",
        is_active: true,
      },
      // Level 2 (Lisensi B) - 6 wasit
      {
        email: "cahya.putra@afp-referee.id",
        password: "Wasit123!",
        full_name: "Cahya Putra Wijaya",
        role: "wasit",
        kabupaten_kota_id: marosId,
        birth_date: "1992-03-10",
        license_level: "level_2",
        license_expiry: "2025-08-15",
        afk_origin: "AFK Maros",
        occupation: "Wiraswasta",
        is_active: true,
      },
      {
        email: "dedi.kurniawan@afp-referee.id",
        password: "Wasit123!",
        full_name: "Dedi Kurniawan",
        role: "wasit",
        kabupaten_kota_id: makassarId,
        birth_date: "1995-11-25",
        license_level: "level_2",
        license_expiry: "2025-10-20",
        afk_origin: "AFK Makassar",
        occupation: "Karyawan Swasta",
        is_active: false, // Inactive wasit
      },
      {
        email: "hendra.saputra@afp-referee.id",
        password: "Wasit123!",
        full_name: "Hendra Saputra",
        role: "wasit",
        kabupaten_kota_id: makassarId,
        birth_date: "1994-12-05",
        license_level: "level_2",
        license_expiry: "2025-11-10",
        afk_origin: "AFK Makassar",
        occupation: "Guru",
        is_active: true,
      },
      {
        email: "irfan.maulana@afp-referee.id",
        password: "Wasit123!",
        full_name: "Irfan Maulana",
        role: "wasit",
        kabupaten_kota_id: bulukumbaId,
        birth_date: "1993-06-18",
        license_level: "level_2",
        license_expiry: "2026-02-28",
        afk_origin: "AFK Bulukumba",
        occupation: "Freelancer",
        is_active: true,
      },
      {
        email: "lukman.hakim@afp-referee.id",
        password: "Wasit123!",
        full_name: "Lukman Hakim",
        role: "wasit",
        kabupaten_kota_id: bantaengId,
        birth_date: "1986-02-14",
        license_level: "level_2",
        license_expiry: "2024-12-31", // Expired license
        afk_origin: "AFK Bantaeng",
        occupation: "Pensiunan",
        is_active: false, // Inactive due to expired license
      },
      {
        email: "nur.alam@afp-referee.id",
        password: "Wasit123!",
        full_name: "Nur Alam",
        role: "wasit",
        kabupaten_kota_id: soppengId,
        birth_date: "1990-07-25",
        license_level: "level_2",
        license_expiry: "2025-05-20",
        afk_origin: "AFK Soppeng",
        occupation: "Petani",
        is_active: true,
      },
      // Level 3 (Lisensi A) - 4 wasit
      {
        email: "eko.prasetyo@afp-referee.id",
        password: "Wasit123!",
        full_name: "Eko Prasetyo",
        role: "wasit",
        kabupaten_kota_id: takalarId,
        birth_date: "1993-07-08",
        license_level: "level_3",
        license_expiry: "2025-04-30", // Expiring soon
        afk_origin: "AFK Takalar",
        occupation: "Mahasiswa",
        is_active: true,
      },
      {
        email: "fajar.ramadhan@afp-referee.id",
        password: "Wasit123!",
        full_name: "Fajar Ramadhan",
        role: "wasit",
        kabupaten_kota_id: gowaId,
        birth_date: "1997-01-12",
        license_level: "level_3",
        license_expiry: "2025-09-15",
        afk_origin: "AFK Gowa",
        occupation: "Freelancer",
        is_active: true,
      },
      {
        email: "joko.susanto@afp-referee.id",
        password: "Wasit123!",
        full_name: "Joko Susanto",
        role: "wasit",
        kabupaten_kota_id: sinjaiId,
        birth_date: "1996-10-03",
        license_level: "level_3",
        license_expiry: "2025-03-15", // Expiring very soon
        afk_origin: "AFK Sinjai",
        occupation: "Mahasiswa",
        is_active: true,
      },
      {
        email: "muhammad.fauzi@afp-referee.id",
        password: "Wasit123!",
        full_name: "Muhammad Fauzi",
        role: "wasit",
        kabupaten_kota_id: wajoId,
        birth_date: "1985-09-17",
        license_level: "level_3",
        license_expiry: "2026-01-15",
        afk_origin: "AFK Wajo",
        occupation: "Pedagang",
        is_active: true,
      },
    ];

    const createdUsers: { email: string; id: string; role: string }[] = [];
    const skippedUsers: { email: string; reason: string }[] = [];
    const errors: { email: string; error: string }[] = [];

    for (const user of seedUsers) {
      try {
        // Check if user already exists
        const { data: existingUser } = await supabaseAdmin.auth.admin.listUsers();
        const userExists = existingUser?.users?.some(u => u.email === user.email);
        
        if (userExists) {
          console.log(`User ${user.email} already exists, skipping...`);
          skippedUsers.push({ email: user.email, reason: "Already exists" });
          continue;
        }

        // Create auth user
        const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
          email: user.email,
          password: user.password,
          email_confirm: true,
          user_metadata: { full_name: user.full_name },
        });

        if (createError) {
          errors.push({ email: user.email, error: createError.message });
          continue;
        }

        // Update profile
        const profileUpdate: Record<string, unknown> = {
          kabupaten_kota_id: user.kabupaten_kota_id,
          is_profile_complete: true,
          is_active: user.is_active ?? true,
        };

        if (user.birth_date) profileUpdate.birth_date = user.birth_date;
        if (user.license_level) profileUpdate.license_level = user.license_level;
        if (user.license_expiry) profileUpdate.license_expiry = user.license_expiry;
        if (user.afk_origin) profileUpdate.afk_origin = user.afk_origin;
        if (user.occupation) profileUpdate.occupation = user.occupation;

        await supabaseAdmin
          .from("profiles")
          .update(profileUpdate)
          .eq("id", newUser.user.id);

        // Assign role
        await supabaseAdmin
          .from("user_roles")
          .insert({ user_id: newUser.user.id, role: user.role });

        createdUsers.push({ email: user.email, id: newUser.user.id, role: user.role });
        console.log(`Created user: ${user.email} with role ${user.role}`);
      } catch (err) {
        errors.push({ email: user.email, error: String(err) });
      }
    }

    // Get wasit user IDs for events and assignments
    const { data: wasitUsers } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("role", "wasit");

    const wasitIds = wasitUsers?.map(w => w.user_id) || [];

    // Get panitia user IDs
    const { data: panitiaUsers } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("role", "panitia");

    const panitiaId = panitiaUsers?.[0]?.user_id;

    // Get admin provinsi ID
    const { data: adminUsers } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin_provinsi");

    const adminId = adminUsers?.[0]?.user_id;

    let eventsCreated = 0;
    let assignmentsCreated = 0;
    let honorsCreated = 0;
    let reviewsCreated = 0;

    // Create events
    if (panitiaId && wasitIds.length > 0) {
      const events = [
        {
          name: "Piala Walikota Futsal 2025",
          date: "2025-01-15",
          start_date: "2025-01-15",
          end_date: "2025-01-17",
          location: "GOR Sudiang, Makassar",
          category: "Profesional",
          description: "Turnamen futsal tahunan tingkat kota dengan peserta dari seluruh kecamatan",
          status: "SELESAI",
          kabupaten_kota_id: makassarId,
          created_by: panitiaId,
        },
        {
          name: "Liga Futsal Pelajar Gowa",
          date: "2025-02-20",
          start_date: "2025-02-20",
          end_date: "2025-02-22",
          location: "GOR Sungguminasa, Gowa",
          category: "Pelajar",
          description: "Kompetisi futsal antar sekolah SMA/SMK se-Kabupaten Gowa",
          status: "DISETUJUI",
          kabupaten_kota_id: gowaId,
          created_by: panitiaId,
        },
        {
          name: "Turnamen Futsal Ramadhan",
          date: "2025-03-10",
          start_date: "2025-03-10",
          end_date: "2025-03-12",
          location: "Lapangan Karebosi, Makassar",
          category: "Umum",
          description: "Turnamen futsal menyambut bulan suci Ramadhan",
          status: "DIAJUKAN",
          kabupaten_kota_id: makassarId,
          created_by: panitiaId,
        },
        {
          name: "Kejuaraan Futsal Antar Kecamatan",
          date: "2025-04-05",
          start_date: "2025-04-05",
          end_date: "2025-04-06",
          location: "GOR Mattoangin, Makassar",
          category: "Umum",
          description: "Kompetisi futsal antar kecamatan se-Makassar",
          status: "DIAJUKAN",
          kabupaten_kota_id: makassarId,
          created_by: panitiaId,
        },
        {
          name: "Festival Futsal AFP - Referee 2025",
          date: "2025-05-15",
          start_date: "2025-05-15",
          end_date: "2025-05-18",
          location: "GOR Sudiang, Makassar",
          category: "Profesional",
          description: "Festival futsal terbesar di AFP - Referee dengan hadiah jutaan rupiah",
          status: "DITOLAK",
          kabupaten_kota_id: makassarId,
          created_by: panitiaId,
        },
      ];

      // Check if events already exist
      const { data: existingEvents } = await supabaseAdmin
        .from("events")
        .select("name")
        .in("name", events.map(e => e.name));

      const existingEventNames = new Set(existingEvents?.map(e => e.name) || []);
      const newEvents = events.filter(e => !existingEventNames.has(e.name));

      if (newEvents.length > 0) {
        const { data: createdEvents, error: eventError } = await supabaseAdmin
          .from("events")
          .insert(newEvents)
          .select();

        if (eventError) {
          console.error("Error creating events:", eventError);
        } else {
          eventsCreated = createdEvents?.length || 0;
          console.log(`Created ${eventsCreated} events`);

          // Create event approvals
          if (createdEvents && adminId) {
            const approvals = createdEvents.map(event => ({
              event_id: event.id,
              status: event.status === "DIAJUKAN" ? "pending" : 
                     event.status === "DISETUJUI" || event.status === "SELESAI" ? "approved" : "rejected",
              approver_id: event.status === "DIAJUKAN" ? null : adminId,
              notes: event.status === "DIAJUKAN" ? "Event menunggu persetujuan" :
                     event.status === "DITOLAK" ? "Jadwal bentrok dengan event lain" : "Event disetujui",
            }));

            await supabaseAdmin.from("event_approvals").insert(approvals);

            // Create event assignments for approved/completed events
            const assignableEvents = createdEvents.filter(e => 
              e.status === "DISETUJUI" || e.status === "SELESAI"
            );

            for (const event of assignableEvents) {
              // Assign 3 wasit per event
              const assignCount = Math.min(3, wasitIds.length);
              for (let i = 0; i < assignCount; i++) {
                await supabaseAdmin.from("event_assignments").insert({
                  event_id: event.id,
                  referee_id: wasitIds[i],
                  role: i === 0 ? "wasit_utama" : i === 1 ? "wasit_kedua" : "wasit_ketiga",
                  status: "confirmed",
                });
                assignmentsCreated++;
              }
            }

            // Create honors for completed events
            const completedEvents = createdEvents.filter(e => e.status === "SELESAI");
            for (const event of completedEvents) {
              // Get assignments for this event
              const { data: assignments } = await supabaseAdmin
                .from("event_assignments")
                .select("referee_id, role")
                .eq("event_id", event.id);

              for (const assignment of assignments || []) {
                const amount = assignment.role === "wasit_utama" ? 500000 : 
                              assignment.role === "wasit_kedua" ? 400000 : 350000;
                await supabaseAdmin.from("honors").insert({
                  referee_id: assignment.referee_id,
                  event_id: event.id,
                  amount,
                  status: "verified",
                  verified_by: adminId,
                  verified_at: new Date().toISOString(),
                  notes: "Honor untuk event " + event.name,
                });
                honorsCreated++;
              }
            }
          }
        }
      } else {
        console.log("Events already exist, skipping event creation");
      }
    }

    // Create referee reviews
    if (wasitIds.length > 0) {
      // Check if reviews already exist
      const { data: existingReviews } = await supabaseAdmin
        .from("referee_reviews")
        .select("id")
        .limit(1);

      if (!existingReviews || existingReviews.length === 0) {
        const reviewers = [
          "Bapak Andi Mappanyukki", 
          "Ibu Siti Fatimah", 
          "Pak Ahmad Daeng Sitaba", 
          "Bu Nurjannah", 
          "Mas Joko Prasetyo",
          "Mbak Dewi Sartika",
          "Pak Rusli Rahman",
          "Bu Aminah"
        ];
        const comments = [
          "Wasit sangat profesional dan adil dalam memimpin pertandingan",
          "Keputusan wasit sangat baik dan konsisten",
          "Performa wasit memuaskan, pertandingan berjalan lancar",
          "Wasit tegas dalam mengambil keputusan",
          "Wasit sangat membantu kelancaran pertandingan",
          "Komunikasi wasit dengan pemain sangat baik",
          "Wasit menguasai peraturan dengan sangat baik",
          "Penampilan wasit sangat meyakinkan",
          "Wasit cepat dan tepat dalam mengambil keputusan",
        ];

        const reviews = [];
        for (let i = 0; i < Math.min(10, wasitIds.length); i++) {
          const reviewCount = Math.floor(Math.random() * 4) + 2; // 2-5 reviews per wasit
          for (let j = 0; j < reviewCount; j++) {
            reviews.push({
              referee_id: wasitIds[i],
              rating: Math.floor(Math.random() * 2) + 4, // 4-5 stars
              reviewer_name: reviewers[Math.floor(Math.random() * reviewers.length)],
              comment: comments[Math.floor(Math.random() * comments.length)],
            });
          }
        }

        const { error: reviewError } = await supabaseAdmin.from("referee_reviews").insert(reviews);
        if (!reviewError) {
          reviewsCreated = reviews.length;
          console.log(`Created ${reviewsCreated} referee reviews`);
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Database seeded successfully",
        summary: {
          users_created: createdUsers.length,
          users_skipped: skippedUsers.length,
          events_created: eventsCreated,
          assignments_created: assignmentsCreated,
          honors_created: honorsCreated,
          reviews_created: reviewsCreated,
        },
        created_users: createdUsers,
        skipped_users: skippedUsers.length > 0 ? skippedUsers : undefined,
        errors: errors.length > 0 ? errors : undefined,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Seed error:", error);
    return new Response(
      JSON.stringify({ error: String(error) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
