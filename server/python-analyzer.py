import sys
import json
import os
import zipfile
import nltk
from nltk.corpus import stopwords
from nltk.tokenize import word_tokenize
from collections import Counter
from wordcloud import WordCloud
import matplotlib
matplotlib.use('Agg')  # Use non-interactive backend
import matplotlib.pyplot as plt
import re
import base64
from io import BytesIO

# Download required NLTK data
try:
    nltk.download('punkt', quiet=True)
    nltk.download('punkt_tab', quiet=True)
    nltk.download('stopwords', quiet=True)
except:
    pass

def analyze_text_file(file_path, search_word=""):
    # Read and preprocess text
    with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
        raw = f.read()
    
    # Remove Gutenberg boilerplate if present
    if "*** START" in raw:
        raw = raw.split("*** START")[-1]
    if "*** END" in raw:
        raw = raw.split("*** END")[0]
    
    text = raw.lower()
    text = re.sub(r'[^a-z\s]', ' ', text)
    tokens = word_tokenize(text)
    
    # Remove stop words
    stop_words = set(stopwords.words('english'))
    custom_stop = {"thy", "thou", "unto", "thus", "shall", "thee", "said", "one", "would", "also", "may", "even"}
    stop_words.update(custom_stop)
    tokens = [tok for tok in tokens if tok not in stop_words and len(tok) > 2]
    
    # Calculate frequency
    freq = Counter(tokens)
    top_words = [{"word": word, "count": count} for word, count in freq.most_common(50)]
    
    # Generate word cloud
    wc = WordCloud(width=800, height=400, background_color="white", max_words=100)
    wc.generate_from_frequencies(freq)
    
    # Convert word cloud to base64
    img_buffer = BytesIO()
    wc.to_image().save(img_buffer, format='PNG')
    img_buffer.seek(0)
    word_cloud_data = base64.b64encode(img_buffer.read()).decode('utf-8')
    
    # Search for specific word if provided
    search_results = []
    if search_word:
        lines = raw.splitlines()
        for i, line in enumerate(lines):
            if search_word.lower() in line.lower():
                # Clean up the line
                clean_line = re.sub(r'\s+', ' ', line.strip())
                if clean_line and len(clean_line) > 10:  # Skip very short lines
                    search_results.append({
                        "text": clean_line,
                        "reference": f"Line {i+1}"
                    })
                if len(search_results) >= 10:  # Limit to 10 results
                    break
    
    return {
        "topWords": top_words,
        "totalWords": len(word_tokenize(raw)),
        "uniqueWords": len(set(tokens)),
        "wordCloudData": f"data:image/png;base64,{word_cloud_data}",
        "searchResults": search_results
    }

def main():
    if len(sys.argv) < 3:
        print(json.dumps({"error": "Missing required arguments"}))
        sys.exit(1)
    
    file_path = sys.argv[1]
    output_dir = sys.argv[2]
    search_word = sys.argv[3] if len(sys.argv) > 3 else ""
    
    try:
        result = analyze_text_file(file_path, search_word)
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    main()
