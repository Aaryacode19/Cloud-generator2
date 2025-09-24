import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Search, ChevronDown } from "lucide-react";

interface SearchResult {
  text: string;
  reference: string;
}

interface SearchResultsProps {
  searchTerm: string;
  results: SearchResult[];
}

export function SearchResults({ searchTerm, results }: SearchResultsProps) {
  const [showAll, setShowAll] = useState(false);
  const displayResults = showAll ? results : results.slice(0, 3);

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
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <Search className="h-5 w-5 text-primary mr-2" />
          Search Results for "{searchTerm}"
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {displayResults.map((result, index) => (
            <div 
              key={index} 
              className="p-4 bg-muted rounded-lg border-l-4 border-primary"
              data-testid={`search-result-${index}`}
            >
              <p className="text-sm text-foreground leading-relaxed">
                {highlightTerm(result.text, searchTerm)}
              </p>
              <div className="mt-2 text-xs text-muted-foreground">
                {result.reference}
              </div>
            </div>
          ))}
          
          {results.length > 3 && !showAll && (
            <Button 
              variant="ghost" 
              onClick={() => setShowAll(true)}
              className="text-primary hover:text-primary/80"
              data-testid="button-show-more"
            >
              Show {results.length - 3} more results 
              <ChevronDown className="h-4 w-4 ml-1" />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
