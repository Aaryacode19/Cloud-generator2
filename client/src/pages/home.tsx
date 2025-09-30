import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { UploadZone } from "@/components/upload-zone";
import { WordCloud } from "@/components/word-cloud";
import { FrequencyChart } from "@/components/frequency-chart";
import { SearchResults } from "@/components/search-results";
import { GlossaryModal } from "@/components/glossary-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { 
  Upload, 
  Book, 
  Search, 
  BarChart3, 
  Play, 
  Download, 
  HelpCircle,
  Cloud,
  List
} from "lucide-react";

interface ScriptureFile {
  id: string;
  filename: string;
  originalName: string;
  uploadedAt: string;
}

interface AnalysisResult {
  id: string;
  scriptureId: string;
  searchTerm: string | null;
  topWords: Array<{word: string, count: number}>;
  totalWords: number;
  uniqueWords: number;
  wordCloudData: string;
  searchResults: Array<{text: string, reference: string}> | null;
  processingTime: string;
}

interface GlossaryData {
  definition: string;
  context: string;
  relatedTerms: string[];
}

export default function Home() {
  const [selectedScripture, setSelectedScripture] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState("");
  const [showWordCloud, setShowWordCloud] = useState(true);
  const [showFrequency, setShowFrequency] = useState(true);
  const [showChart, setShowChart] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [glossaryTerm, setGlossaryTerm] = useState<string | null>(null);
  const [currentAnalysis, setCurrentAnalysis] = useState<AnalysisResult | null>(null);
  const [showInfo, setShowInfo] = useState(false);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch scripture files
  const { data: scriptureFiles = [], refetch: refetchScriptures } = useQuery<ScriptureFile[]>({
    queryKey: ["/api/scriptures"],
  });

  // Upload mutation
  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiRequest("POST", "/api/upload", formData);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scriptures"] });
      refetchScriptures(); // Explicitly refetch
      toast({
        title: "Upload successful",
        description: "Scripture file uploaded successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Analysis mutation
  const analysisMutation = useMutation({
    mutationFn: async ({ scriptureId, searchTerm }: { scriptureId: string; searchTerm?: string }) => {
      const res = await apiRequest("POST", "/api/analyze", { scriptureId, searchTerm });
      return res.json();
    },
    onSuccess: (data: AnalysisResult) => {
      setCurrentAnalysis(data);
      setIsAnalyzing(false);
      toast({
        title: "Analysis complete",
        description: `Processed ${data.totalWords} words in ${data.processingTime}`,
      });
    },
    onError: (error) => {
      setIsAnalyzing(false);
      toast({
        title: "Analysis failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Glossary query
  const { data: glossaryData } = useQuery<GlossaryData>({
    queryKey: ["/api/glossary", glossaryTerm],
    enabled: !!glossaryTerm,
  });

  const handleFileUpload = (file: File) => {
    uploadMutation.mutate(file);
  };

  const handleRunAnalysis = () => {
    if (!selectedScripture) {
      toast({
        title: "No scripture selected",
        description: "Please select a scripture file to analyze.",
        variant: "destructive",
      });
      return;
    }
    
    setIsAnalyzing(true);
    analysisMutation.mutate({ 
      scriptureId: selectedScripture, 
      searchTerm: searchTerm || undefined 
    });
  };

  const handleGlossaryClick = (term: string) => {
    setGlossaryTerm(term);
  };

  const selectedFile = scriptureFiles.find(f => f.id === selectedScripture);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-3">
              <h1 className="text-xl font-bold text-foreground">Scripture Analyzer</h1>
            </div>
            <div className="flex items-center space-x-4">
              <button 
                className="text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => setShowInfo(!showInfo)}
                data-testid="button-info"
              >
                <HelpCircle className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8">
        {/* Mobile-first centered layout */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 lg:gap-8">
          
          {/* Controls Section - Centered on mobile, left on desktop */}
          <div className="lg:col-span-2 space-y-4 sm:space-y-6 order-1 lg:order-1">
            
            {/* File Upload Section */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Upload className="h-5 w-5 text-primary mr-2" />
                  Upload Scripture Files
                </CardTitle>
              </CardHeader>
              <CardContent>
                <UploadZone 
                  onFileUpload={handleFileUpload}
                  isUploading={uploadMutation.isPending}
                />
                {uploadMutation.isSuccess && (
                  <div className="mt-4 flex items-center text-sm text-green-600">
                    <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                    File uploaded successfully
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Scripture Selection */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Book className="h-5 w-5 text-primary mr-2" />
                  Select Scripture
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Select 
                  value={selectedScripture} 
                  onValueChange={setSelectedScripture}
                  data-testid="select-scripture"
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a scripture..." />
                  </SelectTrigger>
                  <SelectContent>
                    {scriptureFiles.length > 0 ? (
                      scriptureFiles.map((file) => (
                        <SelectItem key={file.id} value={file.id}>
                          {file.originalName}
                        </SelectItem>
                      ))
                    ) : (
                      <SelectItem value="no-files" disabled>
                        No scripture files uploaded yet
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>

            {/* Search Section */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Search className="h-5 w-5 text-primary mr-2" />
                  Word Search
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="relative">
                  <Input
                    placeholder="Enter word to search..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pr-10"
                    data-testid="input-search"
                  />
                  <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>

            {/* Analysis Controls */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <BarChart3 className="h-5 w-5 text-primary mr-2" />
                  Analysis Options
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button 
                  onClick={handleRunAnalysis}
                  className="w-full text-base py-3 sm:py-2 sm:text-sm"
                  disabled={!selectedScripture || isAnalyzing}
                  data-testid="button-analyze"
                >
                  {isAnalyzing ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-foreground mr-2"></div>
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 mr-2" />
                      Run Analysis
                    </>
                  )}
                </Button>
                
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="wordcloud" 
                      checked={showWordCloud} 
                      onCheckedChange={(checked) => setShowWordCloud(checked === true)}
                      data-testid="checkbox-wordcloud"
                    />
                    <label htmlFor="wordcloud" className="text-sm">Generate Word Cloud</label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="frequency" 
                      checked={showFrequency} 
                      onCheckedChange={(checked) => setShowFrequency(checked === true)}
                      data-testid="checkbox-frequency"
                    />
                    <label htmlFor="frequency" className="text-sm">Show Word Frequency</label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="chart" 
                      checked={showChart} 
                      onCheckedChange={(checked) => setShowChart(checked === true)}
                      data-testid="checkbox-chart"
                    />
                    <label htmlFor="chart" className="text-sm">Display Bar Chart</label>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Main Content Area - Full width on mobile, right on desktop */}
          <div className="lg:col-span-3 space-y-4 sm:space-y-6 order-2 lg:order-2">

            {/* Analysis Status */}
            {currentAnalysis && (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>Analysis Status</CardTitle>
                    <span 
                      className="px-2 py-1 bg-green-100 text-green-700 rounded-md text-sm"
                      data-testid="status-complete"
                    >
                      Complete
                    </span>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="text-center p-3 bg-muted rounded-lg">
                      <div className="text-2xl font-bold text-primary" data-testid="text-total-words">
                        {currentAnalysis.totalWords.toLocaleString()}
                      </div>
                      <div className="text-sm text-muted-foreground">Total Words</div>
                    </div>
                    <div className="text-center p-3 bg-muted rounded-lg">
                      <div className="text-2xl font-bold text-primary" data-testid="text-unique-words">
                        {currentAnalysis.uniqueWords.toLocaleString()}
                      </div>
                      <div className="text-sm text-muted-foreground">Unique Words</div>
                    </div>
                    <div className="text-center p-3 bg-muted rounded-lg">
                      <div className="text-2xl font-bold text-primary" data-testid="text-processing-time">
                        {currentAnalysis.processingTime}
                      </div>
                      <div className="text-sm text-muted-foreground">Processing Time</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Word Cloud Section */}
            {currentAnalysis && showWordCloud && (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center">
                      <Cloud className="h-5 w-5 text-primary mr-2" />
                      Word Cloud Visualization
                    </CardTitle>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      data-testid="button-download-wordcloud"
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <WordCloud 
                    imageData={currentAnalysis.wordCloudData}
                    scriptureTitle={selectedFile?.originalName || ""}
                  />
                </CardContent>
              </Card>
            )}

            {/* Top Words Frequency */}
            {currentAnalysis && showFrequency && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <List className="h-5 w-5 text-primary mr-2" />
                    Top 15 Most Frequent Words
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {currentAnalysis.topWords.slice(0, 15).map((item, index) => (
                      <div 
                        key={index} 
                        className="flex items-center justify-between p-3 bg-muted rounded-lg cursor-pointer hover:bg-muted/80 transition-colors"
                        onClick={() => handleGlossaryClick(item.word)}
                        data-testid={`word-item-${index}`}
                      >
                        <span className="font-medium">{item.word}</span>
                        <span className="text-sm text-muted-foreground">{item.count}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Bar Chart Section */}
            {currentAnalysis && showChart && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <BarChart3 className="h-5 w-5 text-primary mr-2" />
                    Top 10 Words Bar Chart
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <FrequencyChart data={currentAnalysis.topWords.slice(0, 10)} />
                </CardContent>
              </Card>
            )}

            {/* Search Results Section */}
            {currentAnalysis && currentAnalysis.searchResults && currentAnalysis.searchResults.length > 0 && (
              <SearchResults 
                searchTerm={currentAnalysis.searchTerm || ""}
                results={currentAnalysis.searchResults}
              />
            )}

          </div>
        </div>
      </div>

      {/* Info Modal */}
      {showInfo && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50" onClick={() => setShowInfo(false)}>
          <Card className="max-w-2xl mx-4 p-6" onClick={(e) => e.stopPropagation()}>
            <CardHeader>
              <CardTitle className="flex items-center">
                <HelpCircle className="h-5 w-5 text-primary mr-2" />
                About Scripture Analyzer
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h3 className="font-semibold text-foreground mb-2">What is Scripture Analyzer?</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Scripture Analyzer is a powerful tool for analyzing sacred texts. Upload scripture files, search for specific words, and gain insights through word frequency analysis and visual word clouds.
                </p>
              </div>
              
              <div>
                <h3 className="font-semibold text-foreground mb-2">How to Use</h3>
                <ul className="text-sm text-muted-foreground space-y-2 list-disc list-inside">
                  <li>Upload a scripture file (ZIP format)</li>
                  <li>Select the uploaded scripture from the dropdown</li>
                  <li>Optionally enter a word to search for in the text</li>
                  <li>Click "Run Analysis" to generate insights</li>
                  <li>View word clouds, frequency charts, and search results</li>
                </ul>
              </div>

              <div>
                <h3 className="font-semibold text-foreground mb-2">Search Feature</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  When you search for a word, the app will show you where it appears in the text and, if available, display the word's meaning and context from the built-in glossary.
                </p>
              </div>
              
              <div className="flex justify-end pt-4">
                <Button onClick={() => setShowInfo(false)} data-testid="button-close-info">
                  Close
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Glossary Modal */}
      <GlossaryModal
        term={glossaryTerm}
        data={glossaryData}
        isOpen={!!glossaryTerm}
        onClose={() => setGlossaryTerm(null)}
        onSearchTerm={(term) => {
          setSearchTerm(term);
          setGlossaryTerm(null);
        }}
      />

      {/* Loading Overlay */}
      {isAnalyzing && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <Card className="p-8 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
            <h3 className="text-lg font-semibold mb-2">Processing Scripture</h3>
            <p className="text-muted-foreground">Analyzing text and generating word cloud...</p>
          </Card>
        </div>
      )}
    </div>
  );
}
