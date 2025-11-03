import { type ScriptureFile, type InsertScriptureFile, type AnalysisResult, type InsertAnalysisResult } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // Scripture files
  createScriptureFile(file: InsertScriptureFile): Promise<ScriptureFile>;
  getScriptureFile(id: string): Promise<ScriptureFile | undefined>;
  getScriptureFiles(): Promise<ScriptureFile[]>;
  deleteScriptureFile(id: string): Promise<void>;
  
  // Analysis results
  createAnalysisResult(result: InsertAnalysisResult): Promise<AnalysisResult>;
  getAnalysisResult(id: string): Promise<AnalysisResult | undefined>;
  getAnalysisResultsByScripture(scriptureId: string): Promise<AnalysisResult[]>;
  deleteAnalysisResult(id: string): Promise<void>;
}

export class MemStorage implements IStorage {
  private scriptureFiles: Map<string, ScriptureFile>;
  private analysisResults: Map<string, AnalysisResult>;

  constructor() {
    this.scriptureFiles = new Map();
    this.analysisResults = new Map();
  }

  async createScriptureFile(insertFile: InsertScriptureFile): Promise<ScriptureFile> {
    const id = randomUUID();
    const file: ScriptureFile = { 
      ...insertFile, 
      id,
      uploadedAt: new Date()
    };
    this.scriptureFiles.set(id, file);
    return file;
  }

  async getScriptureFile(id: string): Promise<ScriptureFile | undefined> {
    return this.scriptureFiles.get(id);
  }

  async getScriptureFiles(): Promise<ScriptureFile[]> {
    return Array.from(this.scriptureFiles.values());
  }

  async deleteScriptureFile(id: string): Promise<void> {
    this.scriptureFiles.delete(id);
  }

  async createAnalysisResult(insertResult: InsertAnalysisResult): Promise<AnalysisResult> {
    const id = randomUUID();
    const result: AnalysisResult = { 
      id,
      scriptureId: insertResult.scriptureId,
      searchTerm: insertResult.searchTerm ?? null,
      scriptureNames: insertResult.scriptureNames as string[],
      topWords: insertResult.topWords as Array<{word: string, count: number}>,
      totalWords: insertResult.totalWords,
      uniqueWords: insertResult.uniqueWords,
      wordCloudData: insertResult.wordCloudData ?? null,
      wordResults: (insertResult.wordResults as Array<{word: string, results: Array<{text: string, reference: string, scripture: string}>, count: number}> | undefined) ?? null,
      processingTime: insertResult.processingTime ?? null,
      createdAt: new Date()
    };
    this.analysisResults.set(id, result);
    return result;
  }

  async getAnalysisResult(id: string): Promise<AnalysisResult | undefined> {
    return this.analysisResults.get(id);
  }

  async getAnalysisResultsByScripture(scriptureId: string): Promise<AnalysisResult[]> {
    return Array.from(this.analysisResults.values()).filter(
      result => result.scriptureId === scriptureId
    );
  }

  async deleteAnalysisResult(id: string): Promise<void> {
    this.analysisResults.delete(id);
  }
}

export const storage = new MemStorage();
