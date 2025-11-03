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

def analyze_text_file(file_path, search_words=""):
    # Read and preprocess text
    with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
        raw = f.read()
    
    # Extract scripture names from markers
    scripture_names = []
    scripture_marker_pattern = r'={3,}\s*SCRIPTURE:\s*(.+?)\s*={3,}'
    for match in re.finditer(scripture_marker_pattern, raw):
        scripture_name = match.group(1).strip()
        if scripture_name not in scripture_names:
            scripture_names.append(scripture_name)
    
    # Remove Gutenberg boilerplate if present
    if "*** START" in raw:
        raw = raw.split("*** START")[-1]
    if "*** END" in raw:
        raw = raw.split("*** END")[0]
    
    text = raw.lower()
    text = re.sub(r'[^a-z\s]', ' ', text)
    tokens = word_tokenize(text)
    
    # Calculate total words before filtering
    total_words = len(tokens)
    
    # Remove stop words
    stop_words = set(stopwords.words('english'))
    custom_stop = {"thy", "thou", "unto", "thus", "shall", "thee", "said", "one", "would", "also", "may", "even"}
    stop_words.update(custom_stop)
    tokens = [tok for tok in tokens if tok not in stop_words and len(tok) > 2]
    
    # Calculate frequency
    freq = Counter(tokens)
    top_words = [{"word": word, "count": count} for word, count in freq.most_common(50)]
    
    # Generate word cloud (reduced size for faster processing)
    wc = WordCloud(width=600, height=300, background_color="white", max_words=80)
    wc.generate_from_frequencies(freq)
    
    # Convert word cloud to base64
    img_buffer = BytesIO()
    wc.to_image().save(img_buffer, format='PNG')
    img_buffer.seek(0)
    word_cloud_data = base64.b64encode(img_buffer.read()).decode('utf-8')
    
    # Search for multiple words if provided
    word_results = []
    if search_words:
        # Split search terms by spaces to get individual words
        search_word_list = [word.strip().lower() for word in search_words.split() if word.strip()]
        
        for search_word in search_word_list:
            search_results = []
            lines = raw.splitlines()
            current_scripture = scripture_names[0] if scripture_names else "Unknown"
            
            for i, line in enumerate(lines):
                # Check if this line is a scripture marker
                marker_match = re.match(scripture_marker_pattern, line)
                if marker_match:
                    current_scripture = marker_match.group(1).strip()
                    continue
                
                if search_word in line.lower():
                    # Clean up the line
                    clean_line = re.sub(r'\s+', ' ', line.strip())
                    if clean_line and len(clean_line) > 10:  # Skip very short lines
                        search_results.append({
                            "text": clean_line,
                            "reference": f"Line {i+1}",
                            "scripture": current_scripture
                        })
                    if len(search_results) >= 10:  # Limit to 10 results per word
                        break
            
            # Add results for this word
            word_results.append({
                "word": search_word,
                "results": search_results,
                "count": len(search_results)
            })
    
    return {
        "scriptureNames": scripture_names if scripture_names else ["Combined Scriptures"],
        "topWords": top_words,
        "totalWords": total_words,
        "uniqueWords": len(set(tokens)),
        "wordCloudData": f"data:image/png;base64,{word_cloud_data}",
        "wordResults": word_results
    }

def main():
    if len(sys.argv) < 3:
        print(json.dumps({"error": "Missing required arguments"}))
        sys.exit(1)
    
    file_path = sys.argv[1]
    output_dir = sys.argv[2]
    search_words = sys.argv[3].strip() if len(sys.argv) > 3 else ""
    
    try:
        result = analyze_text_file(file_path, search_words)
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    main()
