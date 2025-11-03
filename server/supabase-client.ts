import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import AdmZip from 'adm-zip';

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

    // Download files (both .txt and .zip)
    const fileContents: { name: string; content: string }[] = [];
    
    for (const file of files) {
      const { data, error: downloadError } = await client.storage
        .from(bucketName)
        .download(file.name);

      if (downloadError) {
        console.error(`Error downloading file ${file.name}:`, downloadError);
        continue;
      }

      if (data) {
        const buffer = Buffer.from(await data.arrayBuffer());
        
        // Check if it's a ZIP file
        const isZip = buffer.length >= 2 && buffer[0] === 0x50 && buffer[1] === 0x4B; // "PK"
        
        if (isZip) {
          // Extract text files from ZIP
          console.log(`Extracting ZIP file from Supabase: ${file.name}`);
          try {
            const zip = new AdmZip(buffer);
            const zipEntries = zip.getEntries();
            
            for (const entry of zipEntries) {
              // Skip directories and non-txt files
              if (entry.isDirectory || !entry.entryName.endsWith('.txt')) {
                continue;
              }
              
              const content = entry.getData().toString('utf-8');
              const fileName = entry.entryName.split('/').pop() || entry.entryName;
              fileContents.push({
                name: fileName,
                content
              });
              console.log(`Extracted from Supabase: ${fileName} (${content.length} characters)`);
            }
          } catch (zipError) {
            console.error(`Error extracting ZIP file ${file.name}:`, zipError);
          }
        } else if (file.name.endsWith('.txt')) {
          // Read as plain text file
          const content = buffer.toString('utf-8');
          fileContents.push({
            name: file.name,
            content
          });
        }
      }
    }

    console.log(`Total text files extracted from Supabase: ${fileContents.length}`);
    return fileContents;
  } catch (error) {
    console.error('Error fetching files from Supabase:', error);
    return [];
  }
}
