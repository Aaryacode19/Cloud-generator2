import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Search, ChevronDown, BookOpen } from "lucide-react";

interface SearchResult {
  text: string;
  reference: string;
  scripture: string;
}

interface WordResult {
  word: string;
  results: SearchResult[];
  count: number;
}

interface SearchResultsProps {
  searchTerm: string;
  wordResults: WordResult[];
}

interface GlossaryData {
  definition: string;
  context: string;
  relatedTerms: string[];
}

function WordResultSection({ wordResult }: { wordResult: WordResult }) {
  const [showAll, setShowAll] = useState(false);
  const displayResults = showAll ? wordResult.results : wordResult.results.slice(0, 3);

  const { data: glossaryData, isLoading: isLoadingGlossary, error: glossaryError } = useQuery<GlossaryData>({
    queryKey: [`/api/glossary/${encodeURIComponent(wordResult.word)}`],
    enabled: !!wordResult.word,
  });

  const highlightTerm = (text: string, term: string) => {
    if (!term) return text;
    
    const regex = new RegExp(`(${term})`, 'gi');
    const parts = text.split(regex);
    
    return parts.map((part, index) => 
      regex.test(part) ? (
        <mark key={index} className="bg-primary/20 text-primary-foreground rounded px-1">
          {part}
        </mark>
      ) : part
    );
  };

  return (
    <div className="space-y-4">
      {/* Word Meaning Section */}
      {glossaryData && (
        <div 
          className="p-4 bg-primary/5 rounded-lg border-2 border-primary/20"
          data-testid={`word-meaning-${wordResult.word}`}
        >
          <div className="flex items-center mb-2">
            <BookOpen className="h-5 w-5 text-primary mr-2" />
            <h3 className="font-semibold text-foreground capitalize">Meaning of "{wordResult.word}"</h3>
          </div>
          <p className="text-sm text-foreground leading-relaxed mb-3">
            {glossaryData.definition}
          </p>
          <div className="pt-2 border-t border-primary/10">
            <p className="text-xs text-muted-foreground font-semibold mb-1">Context in Scripture:</p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {glossaryData.context}
            </p>
          </div>
          {glossaryData.relatedTerms && glossaryData.relatedTerms.length > 0 && (
            <div className="mt-3 pt-2 border-t border-primary/10">
              <p className="text-xs text-muted-foreground font-semibold mb-2">Related Terms:</p>
              <div className="flex flex-wrap gap-2">
                {glossaryData.relatedTerms.map((term) => (
                  <span 
                    key={term}
                    className="px-2 py-1 bg-primary/10 text-primary rounded text-xs"
                    data-testid={`related-term-${wordResult.word}-${term}`}
                  >
                    {term}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      
      {isLoadingGlossary && (
        <div className="p-4 bg-muted/50 rounded-lg text-center" data-testid={`loading-meaning-${wordResult.word}`}>
          <p className="text-sm text-muted-foreground">Loading word meaning...</p>
        </div>
      )}

      {!isLoadingGlossary && !glossaryData && glossaryError && (
        <div className="p-3 bg-muted/30 rounded-lg border border-muted-foreground/20" data-testid={`no-meaning-${wordResult.word}`}>
          <p className="text-xs text-muted-foreground text-center">
            No glossary entry found for "{wordResult.word}"
          </p>
        </div>
      )}

      {/* Search Results */}
      <div className="pt-2">
        <h3 className="font-semibold text-sm text-muted-foreground mb-3">
          Found {wordResult.count} occurrence{wordResult.count !== 1 ? 's' : ''} in scripture:
        </h3>
        {displayResults.map((result, index) => (
          <div 
            key={index} 
            className="p-4 bg-muted rounded-lg border-l-4 border-primary mb-3"
            data-testid={`search-result-${wordResult.word}-${index}`}
          >
            <p className="text-sm text-foreground leading-relaxed">
              {highlightTerm(result.text, wordResult.word)}
            </p>
            <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="font-medium text-primary">{result.scripture}</span>
              <span>•</span>
              <span>{result.reference}</span>
            </div>
          </div>
        ))}
        
        {wordResult.results.length > 3 && !showAll && (
          <Button 
            variant="ghost" 
            onClick={() => setShowAll(true)}
            className="text-primary hover:text-primary/80"
            data-testid={`button-show-more-${wordResult.word}`}
          >
            Show {wordResult.results.length - 3} more results 
            <ChevronDown className="h-4 w-4 ml-1" />
          </Button>
        )}
      </div>
    </div>
  );
}

export function SearchResults({ searchTerm, wordResults }: SearchResultsProps) {
  return (
    <div className="space-y-6">
      {wordResults.map((wordResult, index) => (
        <Card key={wordResult.word} className="glass-card fade-in transition-all duration-300">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center text-navy font-serif font-light text-lg">
              <Search className="h-5 w-5 text-azure mr-2" />
              Search Results for "{wordResult.word}"
              <span className="ml-auto text-sm font-normal text-steel">
                {wordResult.count} {wordResult.count === 1 ? 'result' : 'results'}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <WordResultSection wordResult={wordResult} />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
