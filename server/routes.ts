import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { z } from "zod";
import { fetchTextFilesFromStorage } from "./supabase-client";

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
        const content = fs.readFileSync(filePath, 'utf-8');
        textFiles.push({
          name: file,
          content
        });
      } catch (error) {
        console.error(`Error reading file ${file}:`, error);
      }
    }
  }
  
  console.log(`Found ${textFiles.length} local files`);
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
      if (searchTerm && searchTerm.trim() !== "") {
        console.log(`Filtering files for search term: "${searchTerm}"`);
        const searchLower = searchTerm.toLowerCase();
        const matchingFiles = files.filter(file => 
          file.content.toLowerCase().includes(searchLower)
        );
        
        if (matchingFiles.length === 0) {
          return res.status(404).json({ 
            error: `No files found containing the search term "${searchTerm}". Please try a different search term or run analysis without a search term.` 
          });
        }
        
        console.log(`Filtered from ${files.length} to ${matchingFiles.length} files containing "${searchTerm}"`);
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
        searchTerm || ""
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
            searchResults: z.array(z.object({ text: z.string(), reference: z.string(), scripture: z.string() })).nullable().optional(),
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
            searchTerm: searchTerm || null,
            scriptureNames: validatedResult.scriptureNames,
            topWords: validatedResult.topWords,
            totalWords: validatedResult.totalWords,
            uniqueWords: validatedResult.uniqueWords,
            wordCloudData: validatedResult.wordCloudData,
            searchResults: validatedResult.searchResults || null,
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
      
      // Built-in glossary data
      const glossary: Record<string, any> = {
        "om": {
          definition: "Om is the primordial sound and sacred syllable in Hinduism, symbolizing the ultimate reality, Brahman. In the Bhagavad Gita, Krishna declares 'Among words, I am Om,' signifying it as the essence of creation and divine presence.",
          context: "Throughout Hindu scriptures, Om represents the cosmic sound and is considered the most sacred mantra.",
          relatedTerms: ["brahman", "mantra", "sacred"]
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
        }
      };

      const termInfo = glossary[term.toLowerCase()];
      if (!termInfo) {
        return res.status(404).json({ error: "Term not found in glossary" });
      }

      res.json(termInfo);
    } catch (error) {
      console.error("Glossary error:", error);
      res.status(500).json({ error: "Failed to get glossary information" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
