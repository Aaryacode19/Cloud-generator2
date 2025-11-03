import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { z } from "zod";
import { fetchTextFilesFromStorage } from "./supabase-client";
import AdmZip from "adm-zip";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function fetchLocalTextFiles(): Promise<{ name: string; content: string }[]> {
  const uploadsDir = path.join(__dirname, "../uploads");
  
  if (!fs.existsSync(uploadsDir)) {
    console.log("No uploads directory found");
    return [];
  }
  
  const files = fs.readdirSync(uploadsDir);
  const textFiles: { name: string; content: string }[] = [];
  
  for (const file of files) {
    const filePath = path.join(uploadsDir, file);
    const stats = fs.statSync(filePath);
    
    if (stats.isFile()) {
      try {
        // Check if it's a ZIP file by reading the first 2 bytes
        const buffer = fs.readFileSync(filePath);
        const isZip = buffer.length >= 2 && buffer[0] === 0x50 && buffer[1] === 0x4B; // "PK"
        
        if (isZip) {
          // Extract text files from ZIP
          console.log(`Extracting ZIP file: ${file}`);
          const zip = new AdmZip(filePath);
          const zipEntries = zip.getEntries();
          
          for (const entry of zipEntries) {
            // Skip directories and non-txt files
            if (entry.isDirectory || !entry.entryName.endsWith('.txt')) {
              continue;
            }
            
            const content = entry.getData().toString('utf-8');
            const fileName = path.basename(entry.entryName);
            textFiles.push({
              name: fileName,
              content
            });
            console.log(`Extracted: ${fileName} (${content.length} characters)`);
          }
        } else {
          // Read as plain text file
          const content = buffer.toString('utf-8');
          textFiles.push({
            name: file,
            content
          });
        }
      } catch (error) {
        console.error(`Error reading file ${file}:`, error);
      }
    }
  }
  
  console.log(`Found ${textFiles.length} text files from local storage`);
  return textFiles;
}

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Analyze files from Supabase storage
  app.post("/api/analyze", async (req, res) => {
    try {
      // Validate request body
      const analyzeSchema = z.object({
        searchTerm: z.string().optional(),
      });
      
      const validation = analyzeSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ 
          error: "Invalid request body", 
          details: validation.error.issues 
        });
      }
      
      const { searchTerm } = validation.data;
      
      // Trim the search term to remove whitespace
      const trimmedSearchTerm = searchTerm ? searchTerm.trim() : "";

      // Try to fetch from Supabase first, then fall back to local files
      let files = await fetchTextFilesFromStorage();
      
      if (!files || files.length === 0) {
        console.log("No files from Supabase, trying local uploads");
        files = await fetchLocalTextFiles();
      }
      
      if (!files || files.length === 0) {
        return res.status(404).json({ error: "No text files found. Please upload files to analyze." });
      }

      console.log(`Total files fetched: ${files.length}`);
      console.log(`File names: ${files.map(f => f.name).join(', ')}`);

      // Filter files based on search term if provided
      if (trimmedSearchTerm !== "") {
        console.log(`Filtering files for search term: "${trimmedSearchTerm}"`);
        
        // Split search term into individual words
        const searchWords = trimmedSearchTerm.toLowerCase().split(/\s+/).filter(w => w.length > 0);
        console.log(`Search words: ${searchWords.join(', ')}`);
        
        // Check each file for ANY of the search words
        const fileMatches = files.map(file => {
          const contentLower = file.content.toLowerCase();
          const matchingWords = searchWords.filter(word => contentLower.includes(word));
          return {
            name: file.name,
            matchingWords,
            contains: matchingWords.length > 0
          };
        });
        
        console.log('Search results per file:');
        fileMatches.forEach(fm => {
          console.log(`  ${fm.name}: ${fm.contains ? `YES (${fm.matchingWords.join(', ')})` : 'NO'}`);
        });
        
        const matchingFiles = files.filter(file => {
          const contentLower = file.content.toLowerCase();
          return searchWords.some(word => contentLower.includes(word));
        });
        
        if (matchingFiles.length === 0) {
          return res.status(404).json({ 
            error: `No files found containing any of the search words: ${searchWords.join(', ')}. Please try a different search term or run analysis without a search term.` 
          });
        }
        
        console.log(`Filtered from ${files.length} to ${matchingFiles.length} files containing any of the search words`);
        console.log(`Matching files: ${matchingFiles.map(f => f.name).join(', ')}`);
        files = matchingFiles;
      } else {
        console.log(`No search term provided, analyzing all ${files.length} files`);
      }

      // Combine all file contents with scripture markers
      const combinedContent = files.map(f => 
        `=== SCRIPTURE: ${f.name} ===\n${f.content}`
      ).join('\n\n');
      
      // Create a temporary file for processing
      const tempDir = path.join(__dirname, "../temp");
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }

      const tempFilePath = path.join(tempDir, `combined_${Date.now()}.txt`);
      fs.writeFileSync(tempFilePath, combinedContent, 'utf-8');

      const outputDir = path.join(__dirname, "../analysis-output");
      
      // Ensure output directory exists
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      const startTime = Date.now();

      // Run Python analysis script
      const pythonScript = path.join(__dirname, "python-analyzer.py");
      const python = spawn("python3", [
        pythonScript,
        tempFilePath,
        outputDir,
        trimmedSearchTerm
      ]);

      let outputData = "";
      let errorData = "";

      python.stdout.on("data", (data) => {
        outputData += data.toString();
      });

      python.stderr.on("data", (data) => {
        errorData += data.toString();
      });

      python.on("close", async (code) => {
        const processingTime = `${(Date.now() - startTime) / 1000}s`;

        // Clean up temp file
        try {
          if (fs.existsSync(tempFilePath)) {
            fs.unlinkSync(tempFilePath);
          }
        } catch (cleanupError) {
          console.error("Error cleaning up temp file:", cleanupError);
        }

        if (code !== 0) {
          console.error("Python script error:", errorData);
          return res.status(500).json({ error: "Analysis failed", details: errorData });
        }

        try {
          // Parse Python script output
          const result = JSON.parse(outputData);
          
          // Validate Python result structure
          const resultSchema = z.object({
            scriptureNames: z.array(z.string()),
            topWords: z.array(z.object({ word: z.string(), count: z.number() })),
            totalWords: z.number(),
            uniqueWords: z.number(),
            wordCloudData: z.string(),
            wordResults: z.array(z.object({ 
              word: z.string(), 
              results: z.array(z.object({ text: z.string(), reference: z.string(), scripture: z.string() })),
              count: z.number()
            })).optional(),
            error: z.string().optional()
          });
          
          // Check for Python error first
          if (result.error) {
            return res.status(400).json({ error: "Analysis failed", details: result.error });
          }
          
          const validationResult = resultSchema.safeParse(result);
          if (!validationResult.success) {
            console.error("Invalid Python result:", validationResult.error);
            return res.status(500).json({ error: "Invalid analysis results", details: validationResult.error.issues });
          }
          
          const validatedResult = validationResult.data;
          const analysisResult = await storage.createAnalysisResult({
            scriptureId: "supabase-files",
            searchTerm: trimmedSearchTerm || null,
            scriptureNames: validatedResult.scriptureNames,
            topWords: validatedResult.topWords,
            totalWords: validatedResult.totalWords,
            uniqueWords: validatedResult.uniqueWords,
            wordCloudData: validatedResult.wordCloudData,
            wordResults: validatedResult.wordResults || [],
            processingTime,
          });

          res.json(analysisResult);
        } catch (parseError) {
          console.error("Parse error:", parseError);
          res.status(500).json({ error: "Failed to parse analysis results" });
        }
      });

    } catch (error) {
      console.error("Analysis error:", error);
      res.status(500).json({ error: "Failed to start analysis" });
    }
  });

  // Get glossary information
  app.get("/api/glossary/:term", async (req, res) => {
    try {
      const { term } = req.params;
      const termLower = term.toLowerCase();
      
      // Built-in glossary data for spiritual/religious terms
      const glossary: Record<string, any> = {
        "om": {
          definition: "Om is the primordial sound and sacred syllable in Hinduism, symbolizing the ultimate reality, Brahman. In the Bhagavad Gita, Krishna declares 'Among words, I am Om,' signifying it as the essence of creation and divine presence.",
          context: "Throughout Hindu scriptures, Om represents the cosmic sound and is considered the most sacred mantra.",
          relatedTerms: ["brahman", "mantra", "sacred"]
        },
        "krishna": {
          definition: "Krishna is a major deity in Hinduism, revered as the eighth avatar of Vishnu and the Supreme Being. In the Bhagavad Gita, Krishna serves as Arjuna's charioteer and spiritual guide, revealing profound teachings about duty, devotion, and the path to liberation.",
          context: "The Bhagavad Gita is presented as a conversation between Krishna and Arjuna on the battlefield of Kurukshetra, where Krishna imparts divine wisdom about life, death, action, and the nature of reality.",
          relatedTerms: ["arjuna", "vishnu", "bhagavad gita", "avatar"]
        },
        "arjuna": {
          definition: "Arjuna is one of the five Pandava brothers and the central protagonist of the Bhagavad Gita. A skilled warrior, he faces a moral dilemma about fighting his own relatives in the Kurukshetra war, leading to Krishna's teachings.",
          context: "Arjuna's questions and doubts form the framework for Krishna's teachings in the Gita. His internal conflict represents the universal human struggle between duty and emotion.",
          relatedTerms: ["krishna", "pandava", "kurukshetra", "warrior"]
        },
        "dharma": {
          definition: "Dharma means duty, righteousness, and moral order. In the Bhagavad Gita, it represents one's sacred responsibility in life, encompassing both individual duty based on one's position and stage of life, as well as universal principles of righteous living.",
          context: "Throughout the Bhagavad Gita, Krishna emphasizes the importance of following one's dharma without attachment to results. The concept appears in key verses about duty, action, and spiritual practice.",
          relatedTerms: ["karma", "yoga", "adharma"]
        },
        "karma": {
          definition: "Karma refers to action and its consequences. The Gita emphasises selfless action (karma yoga) as a path to liberation.",
          context: "Krishna teaches Arjuna about performing actions without attachment to results, which is the essence of karma yoga.",
          relatedTerms: ["dharma", "yoga", "action"]
        },
        "yoga": {
          definition: "Yoga means union or discipline. In the Bhagavad Gita, Krishna describes multiple paths of yoga: Karma Yoga (path of selfless action), Bhakti Yoga (path of devotion), Jnana Yoga (path of knowledge), and Raja Yoga (path of meditation).",
          context: "The Gita presents yoga not just as physical practice but as various spiritual disciplines leading to union with the divine. Each chapter is titled as a different form of yoga.",
          relatedTerms: ["karma", "bhakti", "jnana", "meditation"]
        },
        "brahman": {
          definition: "Brahman is the ultimate reality, the supreme cosmic spirit in Hindu philosophy. It is the eternal, unchanging truth that underlies all existence.",
          context: "In the Bhagavad Gita, Krishna reveals himself as Brahman, the absolute reality beyond all forms and manifestations. Understanding Brahman is considered the highest knowledge.",
          relatedTerms: ["atman", "om", "supreme", "absolute"]
        },
        "atman": {
          definition: "Atman is the individual soul or self, considered eternal and indestructible in Hindu philosophy. It is believed to be identical with Brahman.",
          context: "Krishna teaches that the atman is eternal and cannot be destroyed. Understanding the true nature of the atman frees one from fear of death.",
          relatedTerms: ["brahman", "soul", "self", "eternal"]
        },
        "moksha": {
          definition: "Moksha means liberation or release from the cycle of birth, death, and rebirth (samsara). It is the ultimate spiritual goal in Hindu philosophy.",
          context: "The Bhagavad Gita teaches various paths to achieve moksha through yoga, devotion, knowledge, and selfless action.",
          relatedTerms: ["liberation", "samsara", "nirvana", "freedom"]
        },
        "bhakti": {
          definition: "Bhakti means devotion or loving devotion to God. Bhakti Yoga is the path of achieving union with the divine through love and devotion.",
          context: "Krishna emphasizes bhakti as one of the most accessible paths to spiritual realization, stating that even a little devotion can lead to great spiritual progress.",
          relatedTerms: ["devotion", "yoga", "krishna", "love"]
        },
        "nirvana": {
          definition: "Nirvana is the state of perfect peace, liberation from suffering and the cycle of rebirth in Buddhism. It represents the extinguishing of desire, hatred, and ignorance.",
          context: "In Buddhist teachings, nirvana is achieved through following the Noble Eightfold Path and is the ultimate goal of Buddhist practice.",
          relatedTerms: ["moksha", "enlightenment", "liberation", "buddha"]
        },
        "buddha": {
          definition: "Buddha means 'the awakened one' or 'the enlightened one.' It refers to Siddhartha Gautama, the founder of Buddhism, who achieved enlightenment and taught the path to liberation from suffering.",
          context: "The Buddha taught the Four Noble Truths and the Eightfold Path as the way to end suffering and achieve nirvana.",
          relatedTerms: ["enlightenment", "nirvana", "dharma", "buddhism"]
        },
        "tao": {
          definition: "Tao (or Dao) means 'the way' or 'the path' in Chinese philosophy. It represents the fundamental nature of the universe, the source of all existence, and the natural order that governs all things.",
          context: "In Taoism, living in harmony with the Tao means following the natural flow of life, practicing non-action (wu wei), and maintaining balance.",
          relatedTerms: ["way", "path", "wu wei", "balance"]
        },
        "samsara": {
          definition: "Samsara is the cycle of birth, death, and rebirth in Hindu and Buddhist philosophy. It is the continuous cycle of existence driven by karma.",
          context: "Liberation from samsara (moksha or nirvana) is a central goal in both Hindu and Buddhist traditions.",
          relatedTerms: ["rebirth", "karma", "moksha", "cycle"]
        },
        "vedas": {
          definition: "The Vedas are the oldest sacred texts of Hinduism, composed in Sanskrit. They are considered the foundation of Hindu philosophy and contain hymns, rituals, and spiritual knowledge.",
          context: "The Bhagavad Gita references Vedic knowledge while also transcending it, presenting a synthesis of various spiritual paths.",
          relatedTerms: ["scripture", "hinduism", "knowledge", "sacred"]
        }
      };

      // Check built-in glossary first
      const termInfo = glossary[termLower];
      if (termInfo) {
        return res.json(termInfo);
      }

      // If not in built-in glossary, try Free Dictionary API
      try {
        const dictionaryApiUrl = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(termLower)}`;
        const response = await fetch(dictionaryApiUrl);
        
        if (!response.ok) {
          return res.status(404).json({ 
            error: `No definition found for "${term}". Try searching for a different word.` 
          });
        }

        const data = await response.json();
        
        if (data && data.length > 0) {
          const entry = data[0];
          const meaning = entry.meanings?.[0];
          const definition = meaning?.definitions?.[0];
          
          // Format to match our glossary structure
          const formattedResponse = {
            definition: definition?.definition || `No definition available for "${term}".`,
            context: definition?.example ? `Example: "${definition.example}"` : "",
            relatedTerms: meaning?.synonyms?.slice(0, 4) || [],
            partOfSpeech: meaning?.partOfSpeech || "",
            phonetic: entry.phonetic || ""
          };
          
          return res.json(formattedResponse);
        }
        
        return res.status(404).json({ 
          error: `No definition found for "${term}".` 
        });
        
      } catch (apiError) {
        console.error("Dictionary API error:", apiError);
        return res.status(404).json({ 
          error: `Could not fetch definition for "${term}".` 
        });
      }
      
    } catch (error) {
      console.error("Glossary error:", error);
      res.status(500).json({ error: "Failed to get glossary information" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
