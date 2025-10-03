import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error('Missing Supabase credentials. Please set SUPABASE_URL and SUPABASE_SERVICE_KEY environment variables.');
}

export const supabase = createClient(supabaseUrl, supabaseServiceKey);

export async function fetchTextFilesFromStorage(bucketName: string = 'scripture-files'): Promise<{ name: string; content: string }[]> {
  try {
    // List all files in the bucket
    const { data: files, error: listError } = await supabase.storage
      .from(bucketName)
      .list();

    if (listError) {
      console.error('Error listing files from Supabase:', listError);
      throw new Error(`Failed to list files: ${listError.message}`);
    }

    if (!files || files.length === 0) {
      return [];
    }

    // Filter for txt files only
    const txtFiles = files.filter(file => file.name.endsWith('.txt'));

    // Download each txt file
    const fileContents: { name: string; content: string }[] = [];
    
    for (const file of txtFiles) {
      const { data, error: downloadError } = await supabase.storage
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
    throw error;
  }
}
