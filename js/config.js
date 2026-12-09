// Public settings. These are safe to be in the browser: the database is protected by
// row-level security rules, so this key alone can't read anything without a signed-in, approved user.
export const CONFIG = {
  supabaseUrl: 'https://gyfeaalbhggfeyvbsflh.supabase.co',
  supabaseKey: 'sb_publishable_YZwFhfi6uWPp6zLbEVobCA_QZTXNWrL',
  vapidPublicKey: '', // filled in when push notifications are switched on
};
