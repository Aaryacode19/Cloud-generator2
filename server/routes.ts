import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import multer from "multer";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { z } from "zod";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const upload = multer({ 
  dest: path.join(__dirname, "../uploads/"),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/zip' || file.originalname.endsWith('.zip')) {
      cb(null, true);
    } else {
      cb(new Error('Only ZIP files are allowed'), false);
    }
  }
});

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Upload scripture ZIP file
  app.post("/api/upload", upload.single("file"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const scriptureFile = await storage.createScriptureFile({
        filename: req.file.filename,
        originalName: req.file.originalname,
      });

      res.json(scriptureFile);
    } catch (error) {
      console.error("Upload error:", error);
      res.status(500).json({ error: "Failed to upload file" });
    }
  });

  // Get all uploaded scripture files
  app.get("/api/scriptures", async (req, res) => {
    try {
      const files = await storage.getScriptureFiles();
      res.json(files);
    } catch (error) {
      console.error("Get scriptures error:", error);
      res.status(500).json({ error: "Failed to get scripture files" });
    }
  });

  // Analyze scripture file
  app.post("/api/analyze", async (req, res) => {
    try {
      // Validate request body
      const analyzeSchema = z.object({
        scriptureId: z.string().min(1, "Scripture ID is required"),
        searchTerm: z.string().optional(),
      });
      
      const validation = analyzeSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ 
          error: "Invalid request body", 
          details: validation.error.issues 
        });
      }
      
      const { scriptureId, searchTerm } = validation.data;

      const scriptureFile = await storage.getScriptureFile(scriptureId);
      if (!scriptureFile) {
        return res.status(404).json({ error: "Scripture file not found" });
      }

      const filePath = path.join(__dirname, "../uploads", scriptureFile.filename);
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
        filePath,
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

        if (code !== 0) {
          console.error("Python script error:", errorData);
          return res.status(500).json({ error: "Analysis failed", details: errorData });
        }

        try {
          // Parse Python script output
          const result = JSON.parse(outputData);
          
          // Validate Python result structure
          const resultSchema = z.object({
            topWords: z.array(z.object({ word: z.string(), count: z.number() })),
            totalWords: z.number(),
            uniqueWords: z.number(),
            wordCloudData: z.string(),
            searchResults: z.array(z.object({ text: z.string(), reference: z.string() })).nullable().optional(),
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
            scriptureId,
            searchTerm: searchTerm || null,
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

  // Get analysis results for a scripture
  app.get("/api/scriptures/:id/analyses", async (req, res) => {
    try {
      const { id } = req.params;
      const results = await storage.getAnalysisResultsByScripture(id);
      res.json(results);
    } catch (error) {
      console.error("Get analyses error:", error);
      res.status(500).json({ error: "Failed to get analysis results" });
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
