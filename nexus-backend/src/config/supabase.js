const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://hvgksutjuikxbvcavczc.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh2Z2tzdXRqdWlreGJ2Y2F2Y3pjIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NzcwNDgzMCwiZXhwIjoyMDkzMjgwODMwfQ._43P6e-QtR-YIlffsMfN8Csx4aw5oYP_KZcPqDSXqfI';

const supabase = createClient(supabaseUrl, supabaseKey);

module.exports = { supabase };
