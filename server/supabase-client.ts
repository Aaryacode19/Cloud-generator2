import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';

let supabaseInstance: SupabaseClient | null = null;

function getSupabaseClient(): SupabaseClient {
  if (!supabaseInstance) {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Missing Supabase credentials. Please set SUPABASE_URL and SUPABASE_SERVICE_KEY environment variables.');
    }

    supabaseInstance = createClient(supabaseUrl, supabaseServiceKey);
  }
  return supabaseInstance;
}

export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    return getSupabaseClient()[prop as keyof SupabaseClient];
  }
});

export async function fetchTextFilesFromStorage(bucketName: string = 'text files'): Promise<{ name: string; content: string }[]> {
  try {
    // Check if Supabase credentials are available
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;
    
    if (!supabaseUrl || !supabaseServiceKey) {
      console.log('Supabase credentials not available, skipping Supabase storage');
      return [];
    }
    
    console.log(`Attempting to fetch files from bucket: "${bucketName}"`);
    
    const client = getSupabaseClient();
    
    // List all files in the bucket
    const { data: files, error: listError } = await client.storage
      .from(bucketName)
      .list();

    if (listError) {
      console.error('Error listing files from Supabase:', listError);
      throw new Error(`Failed to list files: ${listError.message}`);
    }

    console.log(`Found ${files?.length || 0} files in bucket`);

    if (!files || files.length === 0) {
      return [];
    }

    // Filter for txt files only
    const txtFiles = files.filter(file => file.name.endsWith('.txt'));
    console.log(`Found ${txtFiles.length} .txt files:`, txtFiles.map(f => f.name));

    // Download each txt file
    const fileContents: { name: string; content: string }[] = [];
    
    for (const file of txtFiles) {
      const { data, error: downloadError } = await client.storage
        .from(bucketName)
        .download(file.name);

      if (downloadError) {
        console.error(`Error downloading file ${file.name}:`, downloadError);
        continue;
      }

      if (data) {
        const content = await data.text();
        fileContents.push({
          name: file.name,
          content
        });
      }
    }

    return fileContents;
  } catch (error) {
    console.error('Error fetching files from Supabase:', error);
    return [];
  }
}
