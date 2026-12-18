
import 'dotenv/config';
import { getSupabaseAdminClient } from './supabase.ts';

async function testConnection() {
  console.log('Testing Supabase connection...');
  const supabase = getSupabaseAdminClient();

  const { data, error } = await supabase
    .from('profiles')
    .select('id')
    .limit(1);

  if (error) {
    console.error('Supabase connection test failed.');
    console.error('Error code:', error.code);
    console.error('Error message:', error.message);
    process.exitCode = 1;
    return;
  }

  console.log('SUCCESS: Supabase connection established.');
  console.log('Profiles returned:', data.length);
}

testConnection().catch((error) => {
  console.error('Unexpected connection error:', error.message);
  process.exitCode = 1;
});
