// Supabase connection.
// Leave these empty to run in "demo mode": answers are stored only in this
// browser (localStorage), which is handy for testing locally.
//
// To go live:
//   1. In Supabase → SQL Editor, run supabase/schema.sql.
//   2. In Supabase → Project Settings → API (or "API Keys"), copy:
//        - Project URL              → SUPABASE_URL      e.g. "https://abcdxyz.supabase.co"
//        - anon public key, or the
//          publishable key          → SUPABASE_ANON_KEY  ("eyJ…" or "sb_publishable_…")
//
// This key is meant to be public and is safe in the browser and on GitHub.
// The database rules in schema.sql only let it add answers and read totals.
// Never put the service_role / secret key here.
window.APP_CONFIG = {
  SUPABASE_URL: "https://wqjgvfbkvlkhcxxrusuo.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_bro5lBJI45Dmd-MnCnSDNA_DkVHcRFh",
};
