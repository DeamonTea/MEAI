'use strict';

const { createClient } = require('@supabase/supabase-js');

function createSupabaseClient({ url, publishableKey, storage }) {
  if (!url || !publishableKey) throw new Error('Thiếu cấu hình Supabase.');
  return createClient(url, publishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storage,
      storageKey: 'meai-auth-session',
    },
  });
}

module.exports = { createSupabaseClient };
