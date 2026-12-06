import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }
  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const users = [
      { email: "admin@swiftaid.in", phone: "9999999999", password: "admin123", name: "System Admin", role: "ADMIN", blood_group: "O+", medical_condition: null, allergy: null, city: "Dehradun" },
      { email: "ramesh@swiftaid.in", phone: "9000000001", password: "patient123", name: "Ramesh Kumar", role: "PATIENT", blood_group: "B+", medical_condition: "Diabetic", allergy: "Penicillin", city: "Dehradun" },
      { email: "priya@swiftaid.in", phone: "9000000002", password: "patient123", name: "Priya Singh", role: "PATIENT", blood_group: "O+", medical_condition: "Normal", allergy: null, city: "Rishikesh" },
      { email: "mohan@swiftaid.in", phone: "9000000003", password: "patient123", name: "Mohan Lal", role: "PATIENT", blood_group: "A+", medical_condition: "Normal", allergy: null, city: "Haridwar" },
      { email: "suresh@swiftaid.in", phone: "9000000004", password: "driver123", name: "Suresh Negi", role: "DRIVER", blood_group: "B+", medical_condition: null, allergy: null, city: "Dehradun", vehicle_type: "Tata Sumo", vehicle_number: "UK07AB1234", license_number: "DL0720190001234", lat: 30.3165, lng: 78.0322 },
      { email: "ram@swiftaid.in", phone: "9000000005", password: "driver123", name: "Ram Prasad", role: "DRIVER", blood_group: "O+", medical_condition: null, allergy: null, city: "Rishikesh", vehicle_type: "Bolero", vehicle_number: "UK08CD5678", license_number: "DL0820190005678", lat: 30.1158, lng: 78.2050 },
      { email: "gopal@swiftaid.in", phone: "9000000006", password: "driver123", name: "Gopal Singh", role: "DRIVER", blood_group: "A+", medical_condition: null, allergy: null, city: "Haridwar", vehicle_type: "Scorpio", vehicle_number: "UK09EF9012", license_number: "DL0920190009012", lat: 29.9457, lng: 78.1646 },
      { email: "anita@swiftaid.in", phone: "9000000007", password: "doctor123", name: "Dr. Anita Sharma", role: "DOCTOR", blood_group: "A+", medical_condition: null, allergy: null, city: "Dehradun", specialty: "Cardiologist", hospital_idx: 0 },
      { email: "rahul@swiftaid.in", phone: "9000000008", password: "doctor123", name: "Dr. Rahul Joshi", role: "DOCTOR", blood_group: "O+", medical_condition: null, allergy: null, city: "Rishikesh", specialty: "General Physician", hospital_idx: 1 },
      { email: "hospital@swiftaid.in", phone: "9000000009", password: "hospital123", name: "Doon Hospital In-Charge", role: "HOSPITAL", blood_group: "B+", medical_condition: null, allergy: null, city: "Dehradun", hospital_idx: 0 },
    ];

    const results: any[] = [];
    const hospitalIds: string[] = [];
    const { data: hospitals } = await supabase.from("hospitals").select("id").order("created_at", { ascending: true });
    hospitals?.forEach((h) => hospitalIds.push(h.id));

    for (const u of users) {
      const { data: existing } = await supabase
        .from("profiles")
        .select("id")
        .eq("phone", u.phone)
        .maybeSingle();
      if (existing) {
        // Ensure driver row exists even if profile was created previously
        if (u.role === "DRIVER") {
          await supabase.from("drivers").upsert({
            id: existing.id,
            vehicle_type: u.vehicle_type,
            vehicle_number: u.vehicle_number,
            license_number: u.license_number,
            is_available: true,
            current_lat: u.lat,
            current_lng: u.lng,
            rating: 5.0,
            total_trips: 0,
            bank_account: "0000" + u.phone.slice(-7),
            ifsc_code: "SBIN0001234",
            city: u.city,
          }, { onConflict: "id" });
        }
        results.push({ phone: u.phone, status: "exists", id: existing.id });
        continue;
      }
      const { data, error } = await supabase.auth.admin.createUser({
        email: u.email,
        password: u.password,
        phone: u.phone,
        email_confirm: true,
        user_metadata: { name: u.name, role: u.role },
      });
      if (error) {
        results.push({ phone: u.phone, status: "error", error: error.message });
        continue;
      }
      const uid = data.user.id;
      const { error: pErr } = await supabase.from("profiles").insert({
        id: uid,
        name: u.name,
        phone: u.phone,
        email: u.email,
        role: u.role,
        blood_group: u.blood_group,
        medical_condition: u.medical_condition,
        allergy: u.allergy,
        emergency_contact: "9876543210",
      });
      if (pErr) {
        results.push({ phone: u.phone, status: "profile_error", error: pErr.message });
        continue;
      }
      if (u.role === "DRIVER") {
        await supabase.from("drivers").insert({
          id: uid,
          vehicle_type: u.vehicle_type,
          vehicle_number: u.vehicle_number,
          license_number: u.license_number,
          is_available: true,
          current_lat: u.lat,
          current_lng: u.lng,
          rating: 5.0,
          total_trips: 0,
          bank_account: "0000" + u.phone.slice(-7),
          ifsc_code: "SBIN0001234",
          city: u.city,
        });
      }
      results.push({ phone: u.phone, status: "created", id: uid });
    }

    // Seed hospital_staff for HOSPITAL role users
    const { data: hospitalProfiles } = await supabase
      .from("profiles")
      .select("id, email")
      .eq("role", "HOSPITAL");
    if (hospitalProfiles && hospitalProfiles.length && hospitalIds.length) {
      for (const hp of hospitalProfiles) {
        const u = users.find((x) => x.email === hp.email);
        const hidx = u?.hospital_idx ?? 0;
        const hid = hospitalIds[hidx] || hospitalIds[0];
        if (hid) {
          await supabase.from("hospital_staff").upsert({
            hospital_id: hid,
            user_id: hp.id,
            designation: "IN_CHARGE",
            is_on_duty: true,
          }, { onConflict: "hospital_id,user_id" });
        }
      }
    }
    // Seed hospital_staff for DOCTOR role users
    const { data: doctorProfiles } = await supabase
      .from("profiles")
      .select("id, email")
      .eq("role", "DOCTOR");
    if (doctorProfiles && doctorProfiles.length && hospitalIds.length) {
      for (const dp of doctorProfiles) {
        const u = users.find((x) => x.email === dp.email);
        const hidx = u?.hospital_idx ?? 0;
        const hid = hospitalIds[hidx] || hospitalIds[0];
        if (hid) {
          await supabase.from("hospital_staff").upsert({
            hospital_id: hid,
            user_id: dp.id,
            designation: "DOCTOR",
            is_on_duty: true,
          }, { onConflict: "hospital_id,user_id" });
        }
      }
    }

    // Seed family members for patient
    const { data: patientProfile } = await supabase
      .from("profiles")
      .select("id")
      .eq("email", "ramesh@swiftaid.in")
      .maybeSingle();
    if (patientProfile) {
      const fam = [
        { name: "Sunita Kumar", phone: "9876543211", whatsapp: "9876543211", relationship: "Wife", is_primary: true },
        { name: "Amit Kumar", phone: "9876543212", whatsapp: "9876543212", relationship: "Son", is_primary: false },
      ];
      for (const f of fam) {
        await supabase.from("family_members").upsert({
          patient_id: patientProfile.id, name: f.name, phone: f.phone,
          whatsapp: f.whatsapp, relationship: f.relationship, is_primary: f.is_primary,
        }, { onConflict: "patient_id,phone" });
      }
    }

    return new Response(JSON.stringify({ ok: true, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
