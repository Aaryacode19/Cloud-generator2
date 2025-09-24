interface FrequencyChartProps {
  data: Array<{word: string, count: number}>;
}

export function FrequencyChart({ data }: FrequencyChartProps) {
  const maxCount = Math.max(...data.map(item => item.count));

  return (
    <div className="space-y-3">
      {data.map((item, index) => (
        <div 
          key={index} 
          className="flex items-center space-x-3"
          data-testid={`chart-bar-${index}`}
        >
          <div className="w-16 text-sm font-medium text-muted-foreground">
            {item.word}
          </div>
          <div className="flex-1 bg-muted rounded-full h-8 relative overflow-hidden">
            <div 
              className="h-full bg-primary rounded-full transition-all duration-500 ease-out hover:opacity-80 hover:-translate-y-0.5"
              style={{ width: `${(item.count / maxCount) * 100}%` }}
            />
            <span className="absolute right-3 top-1/2 transform -translate-y-1/2 text-xs font-medium text-foreground">
              {item.count}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
