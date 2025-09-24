interface WordCloudProps {
  imageData: string;
  scriptureTitle: string;
}

export function WordCloud({ imageData, scriptureTitle }: WordCloudProps) {
  return (
    <div className="bg-muted rounded-lg p-8 text-center">
      <img
        src={imageData}
        alt={`Word cloud visualization for ${scriptureTitle}`}
        className="w-full max-w-4xl mx-auto rounded-lg"
        data-testid="img-wordcloud"
      />
      <p className="text-sm text-muted-foreground mt-2">
        Word cloud generated from {scriptureTitle} analysis
      </p>
    </div>
  );
}
