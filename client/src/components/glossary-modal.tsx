import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { BookOpen } from "lucide-react";

interface GlossaryData {
  definition: string;
  context: string;
  relatedTerms: string[];
}

interface GlossaryModalProps {
  term: string | null;
  data: GlossaryData | undefined;
  isOpen: boolean;
  onClose: () => void;
  onSearchTerm: (term: string) => void;
}

export function GlossaryModal({ term, data, isOpen, onClose, onSearchTerm }: GlossaryModalProps) {
  if (!term || !data) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <BookOpen className="h-5 w-5 text-primary mr-2" />
            Glossary: <span className="ml-1 capitalize">{term}</span>
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6 pt-4">
          <div>
            <h3 className="font-semibold text-foreground mb-2">Definition</h3>
            <p className="text-muted-foreground leading-relaxed">
              {data.definition}
            </p>
          </div>
          
          <div>
            <h3 className="font-semibold text-foreground mb-2">Context in Scripture</h3>
            <p className="text-muted-foreground leading-relaxed">
              {data.context}
            </p>
          </div>
          
          <div>
            <h3 className="font-semibold text-foreground mb-2">Related Terms</h3>
            <div className="flex flex-wrap gap-2">
              {data.relatedTerms.map((relatedTerm) => (
                <button
                  key={relatedTerm}
                  className="px-2 py-1 bg-primary/10 text-primary rounded-md text-sm cursor-pointer hover:bg-primary/20 transition-colors"
                  onClick={() => onSearchTerm(relatedTerm)}
                  data-testid={`term-${relatedTerm}`}
                >
                  {relatedTerm}
                </button>
              ))}
            </div>
          </div>
          
          <div className="flex justify-end space-x-3">
            <Button variant="outline" onClick={onClose} data-testid="button-close-glossary">
              Close
            </Button>
            <Button 
              onClick={() => onSearchTerm(term)}
              data-testid="button-search-term"
            >
              Search in Text
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
