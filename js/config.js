// Supabase connection.
// Leave these empty to run in "demo mode": responses are stored only in this
// browser (localStorage), which is handy for testing locally.
//
// To go live: create the table with supabase/schema.sql, then paste your
// Project URL and anon (public) key from Supabase → Project Settings → API.
// The anon key is safe to expose in the browser; Row Level Security in
// schema.sql limits it to inserting and reading survey responses.
window.APP_CONFIG = {
  SUPABASE_URL: "",
  SUPABASE_ANON_KEY: "",
};
