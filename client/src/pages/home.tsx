import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { WordCloud } from "@/components/word-cloud";
import { FrequencyChart } from "@/components/frequency-chart";
import { SearchResults } from "@/components/search-results";
import { GlossaryModal } from "@/components/glossary-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { 
  Search, 
  BarChart3, 
  Play, 
  Download, 
  HelpCircle,
  Cloud,
  List
} from "lucide-react";

interface AnalysisResult {
  id: string;
  scriptureId: string;
  searchTerm: string | null;
  scriptureNames: string[];
  topWords: Array<{word: string, count: number}>;
  totalWords: number;
  uniqueWords: number;
  wordCloudData: string;
  searchResults: Array<{text: string, reference: string, scripture: string}> | null;
  processingTime: string;
}

interface GlossaryData {
  definition: string;
  context: string;
  relatedTerms: string[];
}

export default function Home() {
  const [searchTerm, setSearchTerm] = useState("");
  const [showWordCloud, setShowWordCloud] = useState(true);
  const [showFrequency, setShowFrequency] = useState(true);
  const [showChart, setShowChart] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [glossaryTerm, setGlossaryTerm] = useState<string | null>(null);
  const [currentAnalysis, setCurrentAnalysis] = useState<AnalysisResult | null>(null);
  const [showInfo, setShowInfo] = useState(false);

  const { toast } = useToast();

  // Analysis mutation
  const analysisMutation = useMutation({
    mutationFn: async ({ searchTerm }: { searchTerm?: string }) => {
      const res = await apiRequest("POST", "/api/analyze", { searchTerm });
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

  const handleRunAnalysis = () => {
    setIsAnalyzing(true);
    analysisMutation.mutate({ 
      searchTerm: searchTerm || undefined 
    });
  };

  const handleGlossaryClick = (term: string) => {
    setGlossaryTerm(term);
  };

  return (
    <div className="min-h-screen relative z-10">
      {/* Header */}
      <header className="glass-card border-soft sticky top-0 z-40 backdrop-blur-xl shadow-soft rounded-b-[3rem]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14">
            <div className="flex items-center space-x-2">
              <h1 className="text-xl sm:text-2xl font-serif font-light text-navy soft-glow tracking-wide">
                Scripture Analyzer
              </h1>
            </div>
            <div className="flex items-center space-x-4">
              <button 
                className="text-steel hover:text-azure transition-all duration-300"
                onClick={() => setShowInfo(!showInfo)}
                data-testid="button-info"
              >
                <HelpCircle className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-3 sm:px-4 lg:px-6 py-3 sm:py-4">
        {/* Centered layout */}
        <div className="space-y-3 sm:space-y-4">
          
          {/* Controls Section */}
          <div className="space-y-3">

            {/* Search Section */}
            <Card className="glass-card fade-in transition-all duration-300">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center text-navy font-serif font-light text-lg">
                  <Search className="h-4 w-4 mr-2 text-azure" />
                  Word Search
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="relative">
                  <Input
                    placeholder="Enter word to search..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pr-10"
                    data-testid="input-search"
                  />
                  <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-steel" />
                </div>
              </CardContent>
            </Card>

            {/* Analysis Controls */}
            <Card className="glass-card fade-in transition-all duration-300" style={{ animationDelay: '0.1s' }}>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center text-navy font-serif font-light text-lg">
                  <BarChart3 className="h-4 w-4 mr-2 text-azure" />
                  Analysis Options
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                <Button 
                  onClick={handleRunAnalysis}
                  className="w-full py-5 elegant-button bg-gradient-to-r from-blue-400 to-blue-300 hover:from-blue-500 hover:to-blue-400 text-white font-light tracking-wide text-sm shadow-soft-lg"
                  disabled={isAnalyzing}
                  data-testid="button-analyze"
                >
                  {isAnalyzing ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 mr-2" />
                      Run Analysis
                    </>
                  )}
                </Button>
                
                <div className="space-y-2 p-3 bg-white/40 rounded-2xl border border-soft">
                  <div className="flex items-center space-x-3 hover:bg-white/50 p-2 rounded-xl transition-colors cursor-pointer">
                    <Checkbox 
                      id="wordcloud" 
                      checked={showWordCloud} 
                      onCheckedChange={(checked) => setShowWordCloud(checked === true)}
                      data-testid="checkbox-wordcloud"
                    />
                    <label htmlFor="wordcloud" className="text-sm text-navy cursor-pointer flex-1">Generate Word Cloud</label>
                  </div>
                  <div className="flex items-center space-x-3 hover:bg-white/50 p-2 rounded-xl transition-colors cursor-pointer">
                    <Checkbox 
                      id="frequency" 
                      checked={showFrequency} 
                      onCheckedChange={(checked) => setShowFrequency(checked === true)}
                      data-testid="checkbox-frequency"
                    />
                    <label htmlFor="frequency" className="text-sm text-navy cursor-pointer flex-1">Show Word Frequency</label>
                  </div>
                  <div className="flex items-center space-x-3 hover:bg-white/50 p-2 rounded-xl transition-colors cursor-pointer">
                    <Checkbox 
                      id="chart" 
                      checked={showChart} 
                      onCheckedChange={(checked) => setShowChart(checked === true)}
                      data-testid="checkbox-chart"
                    />
                    <label htmlFor="chart" className="text-sm text-navy cursor-pointer flex-1">Display Bar Chart</label>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Main Content Area */}
          <div className="space-y-3">

            {/* Analysis Status */}
            {currentAnalysis && (
              <Card className="glass-card fade-in transition-all duration-300">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-navy font-serif font-light text-lg">Analysis Status</CardTitle>
                    <span 
                      className="px-3 py-1 bg-gradient-to-r from-blue-200 to-blue-100 text-navy rounded-full text-xs font-light tracking-wide shadow-soft"
                      data-testid="status-complete"
                    >
                      ✓ Complete
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="text-center p-3 bg-white/50 rounded-2xl border border-soft hover:bg-white/60 transition-all duration-300 hover:shadow-soft">
                      <div className="text-2xl font-serif font-light text-azure soft-glow" data-testid="text-total-words">
                        {currentAnalysis.totalWords.toLocaleString()}
                      </div>
                      <div className="text-xs text-steel font-light tracking-wider mt-1 uppercase">Total Words</div>
                    </div>
                    <div className="text-center p-3 bg-white/50 rounded-2xl border border-soft hover:bg-white/60 transition-all duration-300 hover:shadow-soft">
                      <div className="text-2xl font-serif font-light text-azure soft-glow" data-testid="text-unique-words">
                        {currentAnalysis.uniqueWords.toLocaleString()}
                      </div>
                      <div className="text-xs text-steel font-light tracking-wider mt-1 uppercase">Unique Words</div>
                    </div>
                    <div className="text-center p-3 bg-white/50 rounded-2xl border border-soft hover:bg-white/60 transition-all duration-300 hover:shadow-soft">
                      <div className="text-2xl font-serif font-light text-azure soft-glow" data-testid="text-processing-time">
                        {currentAnalysis.processingTime}
                      </div>
                      <div className="text-xs text-steel font-light tracking-wider mt-1 uppercase">Processing Time</div>
                    </div>
                  </div>
                  
                  {currentAnalysis.scriptureNames && currentAnalysis.scriptureNames.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-soft">
                      <div className="text-xs font-light text-steel mb-2 tracking-wide">
                        Scriptures Analyzed ({currentAnalysis.scriptureNames.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {currentAnalysis.scriptureNames.map((scripture, index) => (
                          <span 
                            key={index}
                            className="px-2.5 py-1 bg-azure/10 text-azure rounded-full text-xs font-light"
                            data-testid={`scripture-name-${index}`}
                          >
                            {scripture}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Word Cloud Section */}
            {currentAnalysis && showWordCloud && (
              <Card className="glass-card fade-in transition-all duration-300">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center text-navy font-serif font-light text-lg">
                      <Cloud className="h-4 w-4 text-azure mr-2" />
                      Word Cloud Visualization
                    </CardTitle>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      className="text-steel hover:text-azure"
                      data-testid="button-download-wordcloud"
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <WordCloud 
                    imageData={currentAnalysis.wordCloudData}
                    scriptureTitle="Scripture Files"
                  />
                </CardContent>
              </Card>
            )}

            {/* Top Words Frequency */}
            {currentAnalysis && showFrequency && (
              <Card className="glass-card fade-in transition-all duration-300">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center text-navy font-serif font-light text-lg">
                    <List className="h-4 w-4 text-azure mr-2" />
                    Top 15 Most Frequent Words
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {currentAnalysis.topWords.slice(0, 15).map((item, index) => (
                      <div 
                        key={index} 
                        className="flex items-center justify-between p-3 bg-white/50 rounded-xl cursor-pointer hover:bg-white/70 transition-all duration-300 border border-soft hover:shadow-soft"
                        onClick={() => handleGlossaryClick(item.word)}
                        data-testid={`word-item-${index}`}
                      >
                        <span className="font-light text-navy">{item.word}</span>
                        <span className="text-sm text-azure font-light">{item.count}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Bar Chart Section */}
            {currentAnalysis && showChart && (
              <Card className="glass-card fade-in transition-all duration-300">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center text-navy font-serif font-light text-lg">
                    <BarChart3 className="h-4 w-4 text-azure mr-2" />
                    Top 10 Words Bar Chart
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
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
        <div className="fixed inset-0 bg-white/30 backdrop-blur-md flex items-center justify-center z-50 modal-backdrop" onClick={() => setShowInfo(false)}>
          <Card className="glass-card max-w-2xl mx-4 shadow-soft-lg" onClick={(e) => e.stopPropagation()}>
            <CardHeader>
              <CardTitle className="flex items-center text-navy font-serif font-light text-2xl">
                <HelpCircle className="h-5 w-5 text-azure mr-3" />
                About Scripture Analyzer
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <h3 className="font-serif font-light text-navy mb-2 text-lg">What is Scripture Analyzer?</h3>
                <p className="text-sm text-steel leading-relaxed font-light">
                  Scripture Analyzer is a powerful tool for analyzing sacred texts from cloud storage. The app automatically fetches text files from your storage and provides insights through word frequency analysis and visual word clouds.
                </p>
              </div>
              
              <div>
                <h3 className="font-serif font-light text-navy mb-2 text-lg">How to Use</h3>
                <ul className="text-sm text-steel space-y-2 list-disc list-inside font-light">
                  <li>Make sure your text files are uploaded to your cloud storage</li>
                  <li>Optionally enter a word to search for in the text</li>
                  <li>Click "Run Analysis" to generate insights</li>
                  <li>View word clouds, frequency charts, and search results</li>
                </ul>
              </div>

              <div>
                <h3 className="font-serif font-light text-navy mb-2 text-lg">Search Feature</h3>
                <p className="text-sm text-steel leading-relaxed font-light">
                  When you search for a word, the app will show you where it appears in the text and, if available, display the word's meaning and context from the built-in glossary.
                </p>
              </div>
              
              <div className="flex justify-end pt-4">
                <Button onClick={() => setShowInfo(false)} className="elegant-button bg-gradient-to-r from-blue-400 to-blue-300 hover:from-blue-500 hover:to-blue-400 text-white font-light tracking-wide shadow-soft" data-testid="button-close-info">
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
        <div className="fixed inset-0 bg-white/40 backdrop-blur-md flex items-center justify-center z-50">
          <Card className="glass-card p-10 text-center shadow-soft-lg">
            <div className="relative mb-6">
              <div className="animate-spin rounded-full h-16 w-16 border-2 border-azure/30 border-t-azure mx-auto"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-12 h-12 bg-azure/20 rounded-full breathe"></div>
              </div>
            </div>
            <h3 className="text-xl font-serif font-light text-navy mb-2">Processing Scripture</h3>
            <p className="text-steel font-light text-sm">Analyzing text and generating word cloud...</p>
          </Card>
        </div>
      )}
    </div>
  );
}
