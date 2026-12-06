import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function haversine(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    (Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) * Math.sin(dLng / 2));
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function calcFare(distanceKm: number) {
  const fare = distanceKm * 40 + 40;
  const platformFee = fare * 0.1;
  const driverPayout = fare - platformFee;
  return { fare, platformFee, driverPayout };
}

function json(body: any, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const url = new URL(req.url);
    const path = url.pathname.replace(/^\/sos-api\/?/, "");
    const method = req.method;
    const body = method !== "GET" ? await req.json().catch(() => ({})) : {};
    const userId = body.user_id || url.searchParams.get("user_id");

    // POST /trigger
    if (path === "trigger" && method === "POST") {
      const { lat, lng, emergency_type, notes } = body;
      const patientId = body.user_id;
      if (!patientId) return json({ error: "user_id required" }, 400);

      const { data: patient } = await supabase
        .from("profiles")
        .select("id, name, phone, blood_group, medical_condition, allergy, emergency_contact")
        .eq("id", patientId)
        .maybeSingle();

      // Find nearest hospital
      const { data: hospitals } = await supabase
        .from("hospitals")
        .select("id, name, address, phone, latitude, longitude, beds_available, icu_beds, specialties")
        .eq("is_active", true);
      let nearestHospital: any = null;
      if (hospitals && hospitals.length) {
        const ranked = hospitals
          .map((h) => ({ ...h, distance: haversine(lat, lng, h.latitude, h.longitude) }))
          .sort((a, b) => a.distance - b.distance);
        nearestHospital = ranked[0];
      }

      // Create SOS with status ACTIVE and NO driver assigned.
      // Drivers receive the SOS via realtime and must accept/decline (Rapido style).
      const { data: sos, error } = await supabase
        .from("sos_alerts")
        .insert({
          patient_id: patientId,
          driver_id: null,
          hospital_id: nearestHospital?.id || null,
          latitude: lat,
          longitude: lng,
          emergency_type: emergency_type || "GENERAL",
          status: "ACTIVE",
          notes,
          patient_name: patient?.name || "Unknown",
          patient_phone: patient?.phone || null,
          patient_blood_group: patient?.blood_group || null,
          patient_condition: patient?.medical_condition || null,
          patient_allergy: patient?.allergy || null,
          hospital_name: nearestHospital?.name || null,
          hospital_lat: nearestHospital?.latitude || null,
          hospital_lng: nearestHospital?.longitude || null,
        })
        .select()
        .single();
      if (error) return json({ error: error.message }, 500);

      // Create pending alerts for ALL available (online) drivers within 10km.
      // The realtime INSERT on sos_alerts also fires, but pending_alerts gives
      // us the distance/fare pre-computed and a 30s expiry per driver.
      const { data: onlineDrivers } = await supabase
        .from("drivers")
        .select("id, current_lat, current_lng, city")
        .eq("is_available", true);

      let etaMin = 0;
      let nearestDriverDist = 0;
      if (onlineDrivers && onlineDrivers.length) {
        const ranked = onlineDrivers
          .map((d) => ({ ...d, distance: haversine(lat, lng, d.current_lat, d.current_lng) }))
          .sort((a, b) => a.distance - b.distance);
        nearestDriverDist = ranked[0].distance;
        etaMin = Math.max(2, Math.round((nearestDriverDist / 30) * 60));
        for (const d of ranked) {
          if (d.distance > 10) continue;
          const fareInfo = calcFare(d.distance);
          await supabase.from("pending_alerts").insert({
            driver_id: d.id,
            sos_id: sos.id,
            patient_id: patientId,
            hospital_id: nearestHospital?.id || null,
            latitude: lat,
            longitude: lng,
            emergency_type: emergency_type || "GENERAL",
            patient_name: patient?.name || "Unknown",
            patient_phone: patient?.phone || "",
            hospital_name: nearestHospital?.name || null,
            hospital_address: nearestHospital?.address || null,
            hospital_lat: nearestHospital?.latitude || null,
            hospital_lng: nearestHospital?.longitude || null,
            distance_km: Math.round(d.distance * 10) / 10,
            fare_amount: Math.round(fareInfo.fare),
            status: "PENDING",
          });
        }
      }

      let trip: any = null;

      await supabase.from("audit_logs").insert({
        action: "SOS_TRIGGERED",
        user_id: patientId,
        details: { sos_id: sos.id, emergency_type: emergency_type, hospital_id: nearestHospital?.id },
      });

      // Create live tracking link
      const trackingCode = Math.random().toString(36).slice(2, 10).toUpperCase();
      await supabase.from("live_tracking_links").insert({
        sos_id: sos.id,
        tracking_code: trackingCode,
      });

      return json({
        ok: true,
        sos,
        tracking_code: trackingCode,
        driver: null,
        hospital: nearestHospital
          ? { id: nearestHospital.id, name: nearestHospital.name, address: nearestHospital.address, phone: nearestHospital.phone, latitude: nearestHospital.latitude, longitude: nearestHospital.longitude, beds_available: nearestHospital.beds_available, icu_beds: nearestHospital.icu_beds, distance_km: Math.round(nearestHospital.distance * 10) / 10 }
          : null,
        patient: patient,
        trip,
        eta_min: etaMin,
      });
    }

    // GET /active
    if (path === "active" && method === "GET") {
      const { data, error } = await supabase
        .from("sos_alerts")
        .select("*, patient:profiles!sos_alerts_patient_id_fkey(name, phone, blood_group, medical_condition, allergy), driver:profiles!sos_alerts_driver_id_fkey(name, phone), hospital:hospitals(name, address, phone)")
        .in("status", ["ACTIVE", "DRIVER_ASSIGNED", "IN_TRANSIT", "DELIVERED"])
        .order("created_at", { ascending: false });
      if (error) return json({ error: error.message }, 500);
      return json({ alerts: data });
    }

    // GET /my-alerts?user_id=
    if (path === "my-alerts" && method === "GET") {
      const uid = url.searchParams.get("user_id");
      const { data, error } = await supabase
        .from("sos_alerts")
        .select("*, driver:profiles!sos_alerts_driver_id_fkey(name, phone), hospital:hospitals(name, address)")
        .eq("patient_id", uid)
        .order("created_at", { ascending: false });
      if (error) return json({ error: error.message }, 500);
      return json({ alerts: data });
    }

    // PUT /cancel/:id  body { user_id }
    if (path.startsWith("cancel/") && method === "PUT") {
      const id = path.split("/")[1];
      const { error } = await supabase
        .from("sos_alerts")
        .update({ status: "CANCELLED", completed_at: new Date().toISOString() })
        .eq("id", id);
      if (error) return json({ error: error.message }, 500);
      // cancel associated trip
      await supabase.from("trips").update({ status: "CANCELLED", end_time: new Date().toISOString() }).eq("sos_id", id);
      // free driver
      const { data: sos } = await supabase.from("sos_alerts").select("driver_id").eq("id", id).maybeSingle();
      if (sos?.driver_id) await supabase.from("drivers").update({ is_available: true }).eq("id", sos.driver_id);
      await supabase.from("audit_logs").insert({ action: "SOS_CANCELLED", user_id: body.user_id, details: { sos_id: id } });
      return json({ ok: true });
    }

    // PUT /complete/:id  body { user_id }
    if (path.startsWith("complete/") && method === "PUT") {
      const id = path.split("/")[1];
      const { data: sos } = await supabase.from("sos_alerts").select("id, driver_id, patient_id").eq("id", id).maybeSingle();
      if (!sos) return json({ error: "SOS not found" }, 404);

      await supabase.from("sos_alerts").update({ status: "COMPLETED", completed_at: new Date().toISOString() }).eq("id", id);
      // Complete trip + create payment
      const { data: trip } = await supabase.from("trips").select("id, fare_amount, driver_id").eq("sos_id", id).maybeSingle();
      if (trip) {
        await supabase.from("trips").update({ status: "COMPLETED", end_time: new Date().toISOString() }).eq("id", trip.id);
        await supabase.from("payments").insert({
          trip_id: trip.id,
          amount: trip.fare_amount,
          pay_source: "PATIENT",
          status: "PENDING",
        });
        // Update driver earnings + total trips
        const { data: drv } = await supabase.from("drivers").select("today_earnings, month_earnings, total_trips").eq("id", trip.driver_id).maybeSingle();
        if (drv) {
          await supabase.from("drivers").update({
            is_available: true,
            today_earnings: drv.today_earnings + trip.fare_amount,
            month_earnings: drv.month_earnings + trip.fare_amount,
            total_trips: drv.total_trips + 1,
            updated_at: new Date().toISOString(),
          }).eq("id", trip.driver_id);
        }
      }
      await supabase.from("audit_logs").insert({ action: "SOS_COMPLETED", user_id: body.user_id, details: { sos_id: id } });
      // Check milestone + rewards
      if (trip) {
        try {
          await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/sos-api/check-milestone`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}` },
            body: JSON.stringify({ driver_id: trip.driver_id, trip_id: trip.id }),
          });
        } catch { /* non-critical */ }
      }
      return json({ ok: true });
    }

    // POST /accept/:sosId  body { driver_id }
    if (path.startsWith("accept/") && method === "POST") {
      const sosId = path.split("/")[1];
      const driverId = body.driver_id;
      const { data: sos } = await supabase.from("sos_alerts").select("id, driver_id").eq("id", sosId).maybeSingle();
      if (!sos) return json({ error: "SOS not found" }, 404);
      if (sos.driver_id && sos.driver_id !== driverId) return json({ error: "Already assigned to another driver" }, 409);
      await supabase.from("sos_alerts").update({
        status: "DRIVER_ASSIGNED",
        driver_id: driverId,
        driver_accepted_at: new Date().toISOString(),
      }).eq("id", sosId);
      await supabase.from("drivers").update({ is_available: false, updated_at: new Date().toISOString() }).eq("id", driverId);
      // ensure trip exists
      const { data: trip } = await supabase.from("trips").select("id").eq("sos_id", sosId).maybeSingle();
      if (!trip) {
        const { data: s2 } = await supabase.from("sos_alerts").select("patient_id, hospital_id, latitude, longitude").eq("id", sosId).maybeSingle();
        const { data: drv } = await supabase.from("drivers").select("current_lat, current_lng").eq("id", driverId).maybeSingle();
        const dist = s2 && drv ? haversine(s2.latitude, s2.longitude, drv.current_lat, drv.current_lng) : 5;
        const f = calcFare(dist);
        await supabase.from("trips").insert({
          sos_id: sosId, driver_id: driverId, patient_id: s2.patient_id, hospital_id: s2.hospital_id,
          distance_km: Math.round(dist * 10) / 10, fare_amount: Math.round(f.fare),
          platform_fee: Math.round(f.platformFee), driver_payout: Math.round(f.driverPayout), status: "ONGOING",
        });
      } else {
        await supabase.from("trips").update({ status: "ONGOING" }).eq("id", trip.id);
      }
      await supabase.from("audit_logs").insert({ action: "DRIVER_ACCEPTED", user_id: driverId, details: { sos_id: sosId } });
      return json({ ok: true });
    }

    // POST /reject/:sosId  body { driver_id }  -> just mark rejected, do NOT auto-reassign
    if (path.startsWith("reject/") && method === "POST") {
      const sosId = path.split("/")[1];
      const driverId = body.driver_id;
      // Expire any pending alert for this driver + SOS
      await supabase.from("pending_alerts").update({ status: "CANCELLED" }).eq("sos_id", sosId).eq("driver_id", driverId);
      return json({ ok: true });
    }

    // GET /driver/pending?driver_id=  — fetch pending alerts for a driver
    if (path === "driver/pending" && method === "GET") {
      const did = url.searchParams.get("driver_id");
      // Expire old alerts
      await supabase.from("pending_alerts").update({ status: "EXPIRED" }).eq("status", "PENDING").lt("expires_at", new Date().toISOString());
      const { data, error } = await supabase
        .from("pending_alerts")
        .select("*")
        .eq("driver_id", did)
        .eq("status", "PENDING")
        .order("created_at", { ascending: false });
      if (error) return json({ error: error.message }, 500);
      return json({ alerts: data || [] });
    }

    // POST /driver/pending/accept  body { pending_id, driver_id }
    if (path === "driver/pending/accept" && method === "POST") {
      const { data: pending } = await supabase.from("pending_alerts").select("*").eq("id", body.pending_id).maybeSingle();
      if (!pending) return json({ error: "Pending alert not found" }, 404);
      if (pending.status !== "PENDING") return json({ error: "Alert already processed or expired" }, 410);
      // Check SOS still active/unassigned
      const { data: sos } = await supabase.from("sos_alerts").select("id, status").eq("id", pending.sos_id).maybeSingle();
      if (!sos || sos.status === "COMPLETED" || sos.status === "CANCELLED" || sos.status === "DELIVERED") {
        await supabase.from("pending_alerts").update({ status: "EXPIRED" }).eq("id", body.pending_id);
        return json({ error: "Emergency no longer available" }, 410);
      }
      // Assign driver to SOS
      await supabase.from("sos_alerts").update({
        driver_id: body.driver_id,
        status: "DRIVER_ASSIGNED",
        driver_accepted_at: new Date().toISOString(),
      }).eq("id", pending.sos_id);
      await supabase.from("drivers").update({ is_available: false, updated_at: new Date().toISOString() }).eq("id", body.driver_id);
      // Create trip
      const fareInfo = calcFare(pending.distance_km || 5);
      const { data: trip } = await supabase.from("trips").insert({
        sos_id: pending.sos_id,
        driver_id: body.driver_id,
        patient_id: pending.patient_id,
        hospital_id: pending.hospital_id,
        distance_km: pending.distance_km || 5,
        fare_amount: pending.fare_amount || Math.round(fareInfo.fare),
        platform_fee: Math.round(fareInfo.platformFee),
        driver_payout: Math.round(fareInfo.driverPayout),
        status: "ONGOING",
      }).select().single();
      await supabase.from("pending_alerts").update({ status: "ACCEPTED" }).eq("id", body.pending_id);
      // Expire all other pending alerts for this SOS
      await supabase.from("pending_alerts").update({ status: "EXPIRED" }).eq("sos_id", pending.sos_id).neq("id", body.pending_id);
      return json({ ok: true, trip });
    }

    // POST /driver/pending/reject  body { pending_id }
    if (path === "driver/pending/reject" && method === "POST") {
      await supabase.from("pending_alerts").update({ status: "CANCELLED" }).eq("id", body.pending_id);
      return json({ ok: true });
    }

    // POST /driver/ensure  body { driver_id, name, phone }  — auto-create driver row if missing
    if (path === "driver/ensure" && method === "POST") {
      const { data: existing } = await supabase.from("drivers").select("id").eq("id", body.driver_id).maybeSingle();
      if (existing) return json({ ok: true, created: false });
      const { data, error } = await supabase.from("drivers").insert({
        id: body.driver_id,
        vehicle_type: "Ambulance",
        vehicle_number: "UK-01-AM-" + Math.floor(1000 + Math.random() * 9000),
        license_number: "UK-DL-" + Math.floor(10000 + Math.random() * 90000),
        is_available: true,
        current_lat: 30.3165,
        current_lng: 78.0322,
        rating: 5.0,
        total_trips: 0,
        bank_account: null,
        ifsc_code: null,
        city: "Dehradun",
      }).select().single();
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, created: true, driver: data });
    }

    // PUT /driver/location  body { driver_id, lat, lng }
    if (path === "driver/location" && method === "PUT") {
      const { error } = await supabase
        .from("drivers")
        .update({ current_lat: body.lat, current_lng: body.lng, updated_at: new Date().toISOString() })
        .eq("id", body.driver_id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    // PUT /driver/status  body { driver_id, is_available }
    if (path === "driver/status" && method === "PUT") {
      const { error } = await supabase
        .from("drivers")
        .update({ is_available: body.is_available, updated_at: new Date().toISOString() })
        .eq("id", body.driver_id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    // GET /driver/trips?driver_id=
    if (path === "driver/trips" && method === "GET") {
      const did = url.searchParams.get("driver_id");
      const { data, error } = await supabase
        .from("trips")
        .select("id, start_time, end_time, distance_km, fare_amount, driver_payout, status, patient:profiles!trips_patient_id_fkey(name, phone), hospital:hospitals(name, address), payments(id, status)")
        .eq("driver_id", did)
        .order("start_time", { ascending: false })
        .limit(50);
      if (error) return json({ error: error.message }, 500);
      return json({ trips: data });
    }

    // GET /driver/earnings?driver_id=
    if (path === "driver/earnings" && method === "GET") {
      const did = url.searchParams.get("driver_id");
      const { data: drv } = await supabase.from("drivers").select("today_earnings, month_earnings, rating, total_trips").eq("id", did).maybeSingle();
      const { data: weekTrips } = await supabase.from("trips").select("driver_payout, start_time").eq("driver_id", did).eq("status", "COMPLETED").gte("start_time", new Date(Date.now() - 7 * 86400000).toISOString());
      const weekEarnings = (weekTrips || []).reduce((s, t) => s + (t.driver_payout || 0), 0);
      const { data: pending } = await supabase.from("trips").select("driver_payout").eq("driver_id", did).eq("status", "COMPLETED");
      // pending payout = completed trips whose payment is PENDING
      const { data: pendingTrips } = await supabase
        .from("trips")
        .select("id, driver_payout, payments(status)")
        .eq("driver_id", did)
        .eq("status", "COMPLETED");
      let pendingPayout = 0;
      (pendingTrips || []).forEach((t: any) => {
        const pay = (t.payments || []).find((p: any) => p.status === "PENDING");
        if (pay) pendingPayout += t.driver_payout || 0;
      });
      return json({ today: drv?.today_earnings || 0, month: drv?.month_earnings || 0, week: weekEarnings, pending_payout: pendingPayout, rating: drv?.rating || 5, total_trips: drv?.total_trips || 0, next_payment_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) });
    }

    // GET /hospital/nearby?lat=&lng=
    if (path === "hospital/nearby" && method === "GET") {
      const lat = parseFloat(url.searchParams.get("lat") || "30.3165");
      const lng = parseFloat(url.searchParams.get("lng") || "78.0322");
      const { data, error } = await supabase.from("hospitals").select("*").eq("is_active", true);
      if (error) return json({ error: error.message }, 500);
      const ranked = (data || []).map((h) => ({ ...h, distance_km: Math.round(haversine(lat, lng, h.latitude, h.longitude) * 10) / 10 })).sort((a, b) => a.distance_km - b.distance_km);
      return json({ hospitals: ranked });
    }

    // GET /hospital/all
    if (path === "hospital/all" && method === "GET") {
      const { data, error } = await supabase.from("hospitals").select("*").order("created_at", { ascending: true });
      if (error) return json({ error: error.message }, 500);
      return json({ hospitals: data });
    }

    // POST /hospital/add  body { name, address, phone, latitude, longitude, beds_total, icu_beds_total, specialties }
    if (path === "hospital/add" && method === "POST") {
      const { data, error } = await supabase.from("hospitals").insert({
        name: body.name,
        address: body.address,
        phone: body.phone,
        latitude: body.latitude,
        longitude: body.longitude,
        beds_total: body.beds_total || 10,
        beds_available: body.beds_total || 10,
        icu_beds_total: body.icu_beds_total || 3,
        icu_beds: body.icu_beds_total || 3,
        specialties: body.specialties || [],
        is_active: true,
      }).select().single();
      if (error) return json({ error: error.message }, 500);
      // init blood bank
      const groups = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"];
      await supabase.from("blood_bank").insert(groups.map((g) => ({ hospital_id: data.id, blood_group: g, units: 5 })));
      await supabase.from("audit_logs").insert({ action: "HOSPITAL_ADDED", user_id: body.user_id, details: { hospital_id: data.id, name: body.name } });
      return json({ ok: true, hospital: data });
    }

    // PUT /hospital/update-beds/:id  body { beds_available, icu_beds }
    if (path.startsWith("hospital/update-beds/") && method === "PUT") {
      const id = path.split("/")[2];
      const { error } = await supabase.from("hospitals").update({
        beds_available: body.beds_available,
        icu_beds: body.icu_beds,
      }).eq("id", id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    // GET /hospital/incoming?hospital_id=
    if (path === "hospital/incoming" && method === "GET") {
      const hid = url.searchParams.get("hospital_id");
      const { data, error } = await supabase
        .from("sos_alerts")
        .select("*, patient:profiles!sos_alerts_patient_id_fkey(name, phone, blood_group, medical_condition, allergy, emergency_contact), driver:profiles!sos_alerts_driver_id_fkey(name, phone)")
        .eq("hospital_id", hid)
        .in("status", ["DRIVER_ASSIGNED", "IN_TRANSIT", "DELIVERED"])
        .order("created_at", { ascending: false });
      if (error) return json({ error: error.message }, 500);
      return json({ alerts: data });
    }

    // GET /hospital/staff?user_id=  — find hospital for a hospital staff user
    if (path === "hospital/staff" && method === "GET") {
      const uid = url.searchParams.get("user_id");
      const { data: staff, error: sErr } = await supabase
        .from("hospital_staff")
        .select("*, hospital:hospitals(*)")
        .eq("user_id", uid)
        .maybeSingle();
      if (sErr) return json({ error: sErr.message }, 500);
      if (!staff) return json({ error: "No hospital assigned" }, 404);
      return json({ staff });
    }

    // GET /hospital/doctors?hospital_id=  — doctors on duty at a hospital
    if (path === "hospital/doctors" && method === "GET") {
      const hid = url.searchParams.get("hospital_id");
      const { data, error } = await supabase
        .from("hospital_staff")
        .select("*, profile:profiles(name, phone)")
        .eq("hospital_id", hid)
        .eq("designation", "DOCTOR")
        .order("is_on_duty", { ascending: false });
      if (error) return json({ error: error.message }, 500);
      return json({ doctors: data || [] });
    }

    // PUT /hospital/update-beds-full  body { hospital_id, beds_available, icu_beds, ot_available }
    if (path === "hospital/update-beds-full" && method === "PUT") {
      const { error } = await supabase.from("hospitals").update({
        beds_available: body.beds_available,
        icu_beds: body.icu_beds,
        ot_available: body.ot_available,
      }).eq("id", body.hospital_id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    // POST /hospital/respond  body { sos_id, hospital_id, response, reason, redirect_hospital_id }
    if (path === "hospital/respond" && method === "POST") {
      const { data: existing } = await supabase.from("hospital_responses")
        .select("id").eq("sos_id", body.sos_id).eq("hospital_id", body.hospital_id).maybeSingle();
      if (existing) {
        const { error } = await supabase.from("hospital_responses").update({
          response: body.response,
          reason: body.reason || null,
          redirect_hospital_id: body.redirect_hospital_id || null,
          responded_at: new Date().toISOString(),
        }).eq("id", existing.id);
        if (error) return json({ error: error.message }, 500);
      } else {
        const { error } = await supabase.from("hospital_responses").insert({
          sos_id: body.sos_id,
          hospital_id: body.hospital_id,
          response: body.response,
          reason: body.reason || null,
          redirect_hospital_id: body.redirect_hospital_id || null,
          responded_at: new Date().toISOString(),
        });
        if (error) return json({ error: error.message }, 500);
      }
      // If redirected, update SOS to new hospital
      if (body.response === "REDIRECTED" && body.redirect_hospital_id) {
        await supabase.from("sos_alerts").update({ hospital_id: body.redirect_hospital_id }).eq("id", body.sos_id);
        // Update trip hospital too
        await supabase.from("trips").update({ hospital_id: body.redirect_hospital_id }).eq("sos_id", body.sos_id);
        await supabase.from("audit_logs").insert({
          action: "HOSPITAL_REDIRECT",
          user_id: body.user_id,
          details: { sos_id: body.sos_id, from_hospital: body.hospital_id, to_hospital: body.redirect_hospital_id, reason: body.reason },
        });
      } else if (body.response === "CONFIRMED") {
        await supabase.from("audit_logs").insert({
          action: "HOSPITAL_CONFIRMED",
          user_id: body.user_id,
          details: { sos_id: body.sos_id, hospital_id: body.hospital_id },
        });
      }
      return json({ ok: true });
    }

    // GET /hospital/responses?hospital_id=
    if (path === "hospital/responses" && method === "GET") {
      const hid = url.searchParams.get("hospital_id");
      const { data, error } = await supabase
        .from("hospital_responses")
        .select("*, sos:sos_alerts(*), redirect_hospital:hospitals!hospital_responses_redirect_hospital_id_fkey(name)")
        .eq("hospital_id", hid)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) return json({ error: error.message }, 500);
      return json({ responses: data || [] });
    }

    // GET /hospital/today-log?hospital_id=
    if (path === "hospital/today-log" && method === "GET") {
      const hid = url.searchParams.get("hospital_id");
      const startToday = new Date(); startToday.setHours(0, 0, 0, 0);
      const { data, error } = await supabase
        .from("sos_alerts")
        .select("*, patient:profiles!sos_alerts_patient_id_fkey(name), hospital_response:hospital_responses(response, reason)")
        .eq("hospital_id", hid)
        .gte("created_at", startToday.toISOString())
        .order("created_at", { ascending: false });
      if (error) return json({ error: error.message }, 500);
      return json({ log: data || [] });
    }
    if (path === "payment/create-order" && method === "POST") {
      // Razorpay order creation would happen here with real keys; for demo we simulate an order id
      const orderId = "order_" + Math.random().toString(36).slice(2, 14);
      const { data, error } = await supabase.from("payments").insert({
        trip_id: body.trip_id,
        amount: body.amount,
        pay_source: "PATIENT",
        razorpay_order_id: orderId,
        status: "PENDING",
      }).select().single();
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, order_id: orderId, payment_id: data.id, amount: body.amount, key: "rzp_test_swiftaid" });
    }

    // POST /payment/verify  body { payment_id, razorpay_payment_id, razorpay_signature }
    if (path === "payment/verify" && method === "POST") {
      const { error } = await supabase.from("payments").update({
        status: "COMPLETED",
        razorpay_payment_id: body.razorpay_payment_id || "pay_demo_" + Date.now(),
      }).eq("id", body.payment_id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    // GET /payment/history?user_id=
    if (path === "payment/history" && method === "GET") {
      const uid = url.searchParams.get("user_id");
      const { data, error } = await supabase
        .from("payments")
        .select("*, trip:trips(id, driver:profiles!trips_driver_id_fkey(name), patient:profiles!trips_patient_id_fkey(name), distance_km)")
        .order("created_at", { ascending: false });
      if (error) return json({ error: error.message }, 500);
      const filtered = (data || []).filter((p: any) => p.trip?.patient?.id === uid || p.trip?.driver?.id === uid || !uid);
      return json({ payments: filtered });
    }

    // POST /payment/admin-override  body { payment_id }
    if (path === "payment/admin-override" && method === "POST") {
      const { error } = await supabase.from("payments").update({
        status: "COMPLETED",
        pay_source: "ADMIN_OVERRIDE",
      }).eq("id", body.payment_id);
      if (error) return json({ error: error.message }, 500);
      await supabase.from("audit_logs").insert({ action: "PAYMENT_OVERRIDE", user_id: body.user_id, details: { payment_id: body.payment_id } });
      return json({ ok: true });
    }

    // GET /admin/dashboard
    if (path === "admin/dashboard" && method === "GET") {
      const { count: activeCount } = await supabase.from("sos_alerts").select("*", { count: "exact", head: true }).in("status", ["ACTIVE", "DRIVER_ASSIGNED", "IN_TRANSIT", "DELIVERED"]);
      const { count: onlineDrivers } = await supabase.from("drivers").select("*", { count: "exact", head: true }).eq("is_available", true);
      const startToday = new Date(); startToday.setHours(0, 0, 0, 0);
      const { count: tripsToday } = await supabase.from("trips").select("*", { count: "exact", head: true }).gte("start_time", startToday.toISOString());
      const { data: completedToday } = await supabase.from("trips").select("fare_amount, platform_fee, driver_payout").eq("status", "COMPLETED").gte("start_time", startToday.toISOString());
      const revenueToday = (completedToday || []).reduce((s, t) => s + (t.fare_amount || 0), 0);
      const platformFeeToday = (completedToday || []).reduce((s, t) => s + (t.platform_fee || 0), 0);
      const payoutsToday = (completedToday || []).reduce((s, t) => s + (t.driver_payout || 0), 0);
      const { count: totalDrivers } = await supabase.from("drivers").select("*", { count: "exact", head: true });
      const { count: onTripDrivers } = await supabase.from("drivers").select("*", { count: "exact", head: true }).eq("is_available", false);
      // weekly trips
      const weekAgo = new Date(Date.now() - 7 * 86400000);
      const { data: weekTrips } = await supabase.from("trips").select("start_time, fare_amount").gte("start_time", weekAgo.toISOString());
      const dayMap: Record<string, number> = {};
      (weekTrips || []).forEach((t) => {
        const d = new Date(t.start_time).toISOString().slice(0, 10);
        dayMap[d] = (dayMap[d] || 0) + 1;
      });
      // payment sources
      const { data: payments } = await supabase.from("payments").select("pay_source, amount, status").gte("created_at", weekAgo.toISOString());
      const srcCount = { PATIENT: 0, INSTITUTIONAL: 0, ADMIN_OVERRIDE: 0 };
      (payments || []).forEach((p) => { if (srcCount[p.pay_source] !== undefined) srcCount[p.pay_source]++; });
      // month revenue
      const monthAgo = new Date(Date.now() - 30 * 86400000);
      const { data: monthTrips } = await supabase.from("trips").select("fare_amount, platform_fee, driver_payout").eq("status", "COMPLETED").gte("start_time", monthAgo.toISOString());
      const monthRevenue = (monthTrips || []).reduce((s, t) => s + (t.fare_amount || 0), 0);
      // cities
      const { data: drvCities } = await supabase.from("drivers").select("city");
      const cities = [...new Set((drvCities || []).map((d) => d.city).filter(Boolean))];
      return json({
        active_sos: activeCount || 0,
        online_drivers: onlineDrivers || 0,
        trips_today: tripsToday || 0,
        revenue_today: revenueToday,
        platform_fee_today: platformFeeToday,
        payouts_today: payoutsToday,
        reserve_fund: Math.round(platformFeeToday * 0.5),
        total_drivers: totalDrivers || 0,
        on_trip_drivers: onTripDrivers || 0,
        offline_drivers: Math.max(0, (totalDrivers || 0) - (onlineDrivers || 0) - (onTripDrivers || 0)),
        week_trips: dayMap,
        payment_sources: srcCount,
        month_revenue: monthRevenue,
        cities,
      });
    }

    // GET /admin/drivers
    if (path === "admin/drivers" && method === "GET") {
      const { data, error } = await supabase
        .from("drivers")
        .select("id, vehicle_type, vehicle_number, is_available, rating, total_trips, today_earnings, month_earnings, city, current_lat, current_lng, profile:profiles(name, phone)")
        .order("rating", { ascending: false });
      if (error) return json({ error: error.message }, 500);
      return json({ drivers: data });
    }

    // GET /admin/audit-logs
    if (path === "admin/audit-logs" && method === "GET") {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("*, user:profiles(name)")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) return json({ error: error.message }, 500);
      return json({ logs: data });
    }

    // POST /admin/send-alert  body { message }
    if (path === "admin/send-alert" && method === "POST") {
      await supabase.from("audit_logs").insert({ action: "ALERT_SENT", user_id: body.user_id, details: { message: body.message } });
      return json({ ok: true, message: "Alert broadcast to all drivers" });
    }

    // POST /blood/register-donor  body { user_id, blood_group, city, last_donated, notify_me }
    if (path === "blood/register-donor" && method === "POST") {
      const { data, error } = await supabase.from("blood_donors").upsert({
        user_id: body.user_id,
        blood_group: body.blood_group,
        city: body.city,
        last_donated: body.last_donated || null,
        notify_me: body.notify_me !== undefined ? body.notify_me : true,
        is_available: true,
      }, { onConflict: "user_id" }).select().single();
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, donor: data });
    }

    // GET /blood/donors?blood_group=&city=
    if (path === "blood/donors" && method === "GET") {
      let q = supabase.from("blood_donors").select("*, profile:profiles(name, phone, blood_group)").eq("is_available", true);
      const bg = url.searchParams.get("blood_group");
      const city = url.searchParams.get("city");
      if (bg) q = q.eq("blood_group", bg);
      if (city) q = q.eq("city", city);
      const { data, error } = await q.order("created_at", { ascending: false });
      if (error) return json({ error: error.message }, 500);
      return json({ donors: data });
    }

    // GET /blood/bank
    if (path === "blood/bank" && method === "GET") {
      const { data, error } = await supabase
        .from("blood_bank")
        .select("*, hospital:hospitals(name)")
        .order("blood_group", { ascending: true });
      if (error) return json({ error: error.message }, 500);
      return json({ bank: data });
    }

    // GET /blood/impact
    if (path === "blood/impact" && method === "GET") {
      const { count: donors } = await supabase.from("blood_donors").select("*", { count: "exact", head: true });
      return json({ donors_registered: donors || 0, lives_saved: Math.floor((donors || 0) * 1.5), total_donations: Math.floor((donors || 0) * 0.8) });
    }

    // PUT /blood/update-availability  body { user_id, is_available }
    if (path === "blood/update-availability" && method === "PUT") {
      const { error } = await supabase.from("blood_donors").update({ is_available: body.is_available }).eq("user_id", body.user_id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    // ── FAMILY MEMBERS ──
    // GET /family?patient_id=
    if (path === "family" && method === "GET") {
      const pid = url.searchParams.get("patient_id");
      const { data, error } = await supabase.from("family_members").select("*").eq("patient_id", pid).order("is_primary", { ascending: false });
      if (error) return json({ error: error.message }, 500);
      return json({ members: data || [] });
    }
    // POST /family  body { patient_id, name, phone, whatsapp, relationship, is_primary }
    if (path === "family" && method === "POST") {
      const { data, error } = await supabase.from("family_members").insert({
        patient_id: body.patient_id, name: body.name, phone: body.phone,
        whatsapp: body.whatsapp || null, relationship: body.relationship || "Family",
        is_primary: body.is_primary || false,
      }).select().single();
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, member: data });
    }
    // DELETE /family/:id
    if (path.startsWith("family/") && method === "DELETE") {
      const id = path.split("/")[1];
      const { error } = await supabase.from("family_members").delete().eq("id", id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    // ── TRACKING ──
    // GET /track/:code  — public tracking data (no auth needed)
    if (path.startsWith("track/") && method === "GET") {
      const code = path.split("/")[1];
      const { data: link, error: lErr } = await supabase.from("live_tracking_links").select("*").eq("tracking_code", code).maybeSingle();
      if (lErr || !link) return json({ error: "Invalid tracking code" }, 404);
      // Increment view count
      await supabase.from("live_tracking_links").update({ view_count: link.view_count + 1 }).eq("id", link.id);
      // Get SOS data
      const { data: sos } = await supabase.from("sos_alerts").select("*, patient:profiles!sos_alerts_patient_id_fkey(name, phone, blood_group, medical_condition, allergy), driver:profiles!sos_alerts_driver_id_fkey(name, phone), driver_info:drivers!sos_alerts_driver_id_fkey(vehicle_type, vehicle_number, current_lat, current_lng, rating), hospital:hospitals(name, address, phone, latitude, longitude)").eq("id", link.sos_id).maybeSingle();
      if (!sos) return json({ error: "Emergency not found" }, 404);
      // Get trip for ETA
      const { data: trip } = await supabase.from("trips").select("*").eq("sos_id", sos.id).eq("status", "ONGOING").maybeSingle();
      return json({ sos, trip, expires_at: link.expires_at, is_expired: new Date(link.expires_at) < new Date() });
    }

    // ── DRIVER REWARDS ──
    // GET /rewards?driver_id=
    if (path === "rewards" && method === "GET") {
      const did = url.searchParams.get("driver_id");
      const { data: rewards, error: rErr } = await supabase.from("driver_rewards").select("*").eq("driver_id", did).order("created_at", { ascending: false });
      if (rErr) return json({ error: rErr.message }, 500);
      const { data: milestones, error: mErr } = await supabase.from("driver_milestones").select("*").eq("driver_id", did).order("milestone", { ascending: true });
      if (mErr) return json({ error: mErr.message }, 500);
      const { data: driver } = await supabase.from("drivers").select("total_trips, rating").eq("id", did).maybeSingle();
      const totalTrips = driver?.total_trips || 0;
      const MILESTONES = [
        { milestone: 10, badge: "First Responder", amount: 500 },
        { milestone: 25, badge: "Emergency Expert", amount: 1500 },
        { milestone: 50, badge: "SwiftAid Hero", amount: 3500 },
        { milestone: 100, badge: "Legend Driver", amount: 10000 },
      ];
      const nextMilestone = MILESTONES.find((m) => m.milestone > totalTrips);
      return json({ rewards: rewards || [], milestones: milestones || [], total_trips: totalTrips, next_milestone: nextMilestone || null });
    }

    // ── FALSE ALARMS ──
    // POST /false-alarm  body { sos_id, patient_id, detection_method, reported_by }
    if (path === "false-alarm" && method === "POST") {
      const { data: patient } = await supabase.from("profiles").select("false_alarm_count, warning_level").eq("id", body.patient_id).maybeSingle();
      if (!patient) return json({ error: "Patient not found" }, 404);
      const newCount = patient.false_alarm_count + 1;
      let warningLevel = patient.warning_level;
      let isBlocked = false;
      let blockedUntil: string | null = null;
      let blockReason: string | null = null;
      if (newCount === 1) warningLevel = 1;
      else if (newCount === 2) warningLevel = 2;
      else if (newCount === 3) warningLevel = 3;
      else if (newCount === 4) { warningLevel = 4; isBlocked = true; blockedUntil = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(); blockReason = "Multiple false emergencies (24h block)"; }
      else if (newCount >= 5) { warningLevel = 5; isBlocked = true; blockedUntil = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(); blockReason = "Repeated false emergencies (7 day block)"; }
      await supabase.from("false_alarms").insert({
        patient_id: body.patient_id, sos_id: body.sos_id,
        detection_method: body.detection_method || "SYSTEM", reported_by: body.reported_by || "SYSTEM",
      });
      await supabase.from("profiles").update({
        false_alarm_count: newCount, warning_level: warningLevel,
        is_blocked: isBlocked, blocked_until: blockedUntil, block_reason: blockReason,
      }).eq("id", body.patient_id);
      await supabase.from("sos_alerts").update({ status: "CANCELLED" }).eq("id", body.sos_id);
      return json({ ok: true, false_alarm_count: newCount, warning_level: warningLevel, is_blocked: isBlocked, blocked_until: blockedUntil });
    }

    // ── ADMIN ANALYTICS ──
    // GET /admin/drivers
    if (path === "admin/drivers" && method === "GET") {
      const { data, error } = await supabase.from("drivers").select("*, profile:profiles(name, phone)").order("total_trips", { ascending: false });
      if (error) return json({ error: error.message }, 500);
      const { data: rewards } = await supabase.from("driver_rewards").select("driver_id, status, amount");
      const { data: milestones } = await supabase.from("driver_milestones").select("driver_id, milestone");
      return json({ drivers: data || [], rewards: rewards || [], milestones: milestones || [] });
    }

    // GET /admin/hospitals
    if (path === "admin/hospitals" && method === "GET") {
      const { data: hospitals, error } = await supabase.from("hospitals").select("*").order("created_at", { ascending: true });
      if (error) return json({ error: error.message }, 500);
      const startToday = new Date(); startToday.setHours(0, 0, 0, 0);
      const results = [];
      for (const h of hospitals || []) {
        const { count: todayCount } = await supabase.from("sos_alerts").select("*", { count: "exact", head: true }).eq("hospital_id", h.id).gte("created_at", startToday.toISOString());
        const { count: accepted } = await supabase.from("hospital_responses").select("*", { count: "exact", head: true }).eq("hospital_id", h.id).eq("response", "CONFIRMED").gte("created_at", startToday.toISOString());
        const { count: redirected } = await supabase.from("hospital_responses").select("*", { count: "exact", head: true }).eq("hospital_id", h.id).eq("response", "REDIRECTED").gte("created_at", startToday.toISOString());
        results.push({ ...h, today_count: todayCount || 0, accepted_count: accepted || 0, redirected_count: redirected || 0 });
      }
      return json({ hospitals: results });
    }

    // GET /admin/patients
    if (path === "admin/patients" && method === "GET") {
      const { data: patients, error } = await supabase.from("profiles").select("*").eq("role", "PATIENT").order("created_at", { ascending: false });
      if (error) return json({ error: error.message }, 500);
      const results = [];
      for (const p of patients || []) {
        const { count: totalSos } = await supabase.from("sos_alerts").select("*", { count: "exact", head: true }).eq("patient_id", p.id);
        const { count: falseCount } = await supabase.from("false_alarms").select("*", { count: "exact", head: true }).eq("patient_id", p.id);
        const valid = (totalSos || 0) - (falseCount || 0);
        results.push({ ...p, total_sos: totalSos || 0, valid_sos: valid, false_sos: falseCount || 0 });
      }
      return json({ patients: results });
    }

    // POST /admin/unblock  body { patient_id }
    if (path === "admin/unblock" && method === "POST") {
      const { error } = await supabase.from("profiles").update({
        is_blocked: false, blocked_until: null, block_reason: null, warning_level: 0, false_alarm_count: 0,
      }).eq("id", body.patient_id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    // POST /admin/block  body { patient_id, reason, duration_hours }
    if (path === "admin/block" && method === "POST") {
      const until = new Date(Date.now() + (body.duration_hours || 24) * 60 * 60 * 1000).toISOString();
      const { error } = await supabase.from("profiles").update({
        is_blocked: true, blocked_until: until, block_reason: body.reason || "Admin block",
      }).eq("id", body.patient_id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    // GET /admin/trips
    if (path === "admin/trips" && method === "GET") {
      const { data, error } = await supabase.from("trips").select("*, patient:profiles!trips_patient_id_fkey(name, phone), driver:profiles!trips_driver_id_fkey(name), hospital:hospitals(name), sos:sos_alerts(emergency_type, status, notes)").order("start_time", { ascending: false }).limit(100);
      if (error) return json({ error: error.message }, 500);
      return json({ trips: data || [] });
    }

    // GET /admin/live-sos
    if (path === "admin/live-sos" && method === "GET") {
      const { data, error } = await supabase.from("sos_alerts").select("*, patient:profiles!sos_alerts_patient_id_fkey(name, phone), driver:profiles!sos_alerts_driver_id_fkey(name), driver_info:drivers!sos_alerts_driver_id_fkey(current_lat, current_lng, vehicle_number), hospital:hospitals(name, latitude, longitude)").in("status", ["ACTIVE", "DRIVER_ASSIGNED", "IN_TRANSIT"]).order("created_at", { ascending: false });
      if (error) return json({ error: error.message }, 500);
      const { data: drivers } = await supabase.from("drivers").select("id, current_lat, current_lng, is_available, profile:profiles(name)").eq("is_available", true);
      const { data: hospitals } = await supabase.from("hospitals").select("id, name, latitude, longitude, beds_available, icu_beds").eq("is_active", true);
      return json({ sos: data || [], drivers: drivers || [], hospitals: hospitals || [] });
    }

    // ── MILESTONE CHECK (called after trip completion) ──
    // POST /check-milestone  body { driver_id, trip_id }
    if (path === "check-milestone" && method === "POST") {
      const { data: driver } = await supabase.from("drivers").select("total_trips").eq("id", body.driver_id).maybeSingle();
      const totalTrips = driver?.total_trips || 0;
      const MILESTONES = [
        { milestone: 10, badge: "First Responder", amount: 500 },
        { milestone: 25, badge: "Emergency Expert", amount: 1500 },
        { milestone: 50, badge: "SwiftAid Hero", amount: 3500 },
        { milestone: 100, badge: "Legend Driver", amount: 10000 },
      ];
      const achieved = MILESTONES.find((m) => m.milestone === totalTrips);
      if (achieved) {
        const { data: existing } = await supabase.from("driver_milestones").select("id").eq("driver_id", body.driver_id).eq("milestone", achieved.milestone).maybeSingle();
        if (!existing) {
          await supabase.from("driver_milestones").insert({ driver_id: body.driver_id, milestone: achieved.milestone, reward_amount: achieved.amount, reward_status: "PENDING" });
          await supabase.from("driver_rewards").insert({ driver_id: body.driver_id, reward_type: "MILESTONE", amount: achieved.amount, reason: `${achieved.badge} - ${achieved.milestone} safe trips`, status: "PENDING", trip_id: body.trip_id || null });
        }
      }
      // Efficiency bonus checks
      if (body.trip_id) {
        const { data: trip } = await supabase.from("trips").select("*").eq("id", body.trip_id).maybeSingle();
        if (trip) {
          const hour = new Date(trip.start_time).getHours();
          if (hour >= 22 || hour < 6) {
            await supabase.from("driver_rewards").insert({ driver_id: body.driver_id, reward_type: "NIGHT", amount: 50, reason: "Night emergency bonus", status: "PENDING", trip_id: trip.id });
          }
          if (trip.distance_km && trip.distance_km > 20) {
            await supabase.from("driver_rewards").insert({ driver_id: body.driver_id, reward_type: "REMOTE", amount: 40, reason: "Remote area trip bonus", status: "PENDING", trip_id: trip.id });
          }
        }
      }
      return json({ ok: true, total_trips: totalTrips, milestone: achieved?.badge || null });
    }

    // GET /doctor-availability?hospital_id=  — for patient panel
    if (path === "doctor-availability" && method === "GET") {
      const hid = url.searchParams.get("hospital_id");
      const { data: hospital } = await supabase.from("hospitals").select("*").eq("id", hid).maybeSingle();
      const { data: doctors } = await supabase.from("hospital_staff").select("*, profile:profiles(name, phone)").eq("hospital_id", hid).eq("designation", "DOCTOR").eq("is_on_duty", true);
      const { data: blood } = await supabase.from("blood_bank").select("*").eq("hospital_id", hid);
      return json({ hospital, doctors: doctors || [], blood_bank: blood || [] });
    }

    return json({ error: "Route not found: " + method + " " + path }, 404);
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message, stack: err.stack }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
