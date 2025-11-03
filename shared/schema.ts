import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const scriptureFiles = pgTable("scripture_files", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  filename: text("filename").notNull(),
  originalName: text("original_name").notNull(),
  uploadedAt: timestamp("uploaded_at").defaultNow().notNull(),
});

export const analysisResults = pgTable("analysis_results", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  scriptureId: varchar("scripture_id").references(() => scriptureFiles.id).notNull(),
  searchTerm: text("search_term"),
  scriptureNames: json("scripture_names").$type<Array<string>>().notNull(),
  topWords: json("top_words").$type<Array<{word: string, count: number}>>().notNull(),
  totalWords: integer("total_words").notNull(),
  uniqueWords: integer("unique_words").notNull(),
  wordCloudData: text("word_cloud_data"),
  wordResults: json("word_results").$type<Array<{word: string, results: Array<{text: string, reference: string, scripture: string}>, count: number}>>(),
  processingTime: text("processing_time"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertScriptureFileSchema = createInsertSchema(scriptureFiles).omit({
  id: true,
  uploadedAt: true,
});

export const insertAnalysisResultSchema = createInsertSchema(analysisResults).omit({
  id: true,
  createdAt: true,
});

export type InsertScriptureFile = z.infer<typeof insertScriptureFileSchema>;
export type ScriptureFile = typeof scriptureFiles.$inferSelect;

export type InsertAnalysisResult = z.infer<typeof insertAnalysisResultSchema>;
export type AnalysisResult = typeof analysisResults.$inferSelect;
