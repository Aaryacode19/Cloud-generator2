import streamlit as st
import nltk
from nltk.corpus import stopwords
from nltk.tokenize import word_tokenize
from collections import Counter
from wordcloud import WordCloud
import matplotlib.pyplot as plt
import re
import zipfile
import os

# -----------------------------
# Downloads for NLTK
# -----------------------------
nltk.download('punkt')
nltk.download('punkt_tab')
nltk.download('stopwords')

# -----------------------------
# 1. Extract scriptures from ZIP
# -----------------------------
zip_path = "project data.zip"  # Update this if needed
extract_dir = "scriptures"

if not os.path.exists(extract_dir):
    os.makedirs(extract_dir)
    with zipfile.ZipFile(zip_path, 'r') as zip_ref:
        zip_ref.extractall(extract_dir)

# Find all txt files (recursive)
files = []
for root, _, filenames in os.walk(extract_dir):
    for f in filenames:
        if f.endswith(".txt"):
            files.append(os.path.relpath(os.path.join(root, f), extract_dir))

if not files:
    st.error("No .txt files found in the zip!")
    st.stop()

# -----------------------------
# 2. Streamlit UI
# -----------------------------
st.title("📜 Scripture Analyzer")

scripture_choice = st.selectbox("Choose a scripture:", [os.path.splitext(os.path.basename(f))[0] for f in files])
search_word = st.text_input("Enter a word to search (optional):")

# -----------------------------
# 3. Match file
# -----------------------------
matched_file = None
for f in files:
    name_only = os.path.splitext(os.path.basename(f))[0].lower()
    if scripture_choice.lower() == name_only:
        matched_file = f
        break

if not matched_file:
    st.error("Selected scripture not found.")
    st.stop()

file_path = os.path.join(extract_dir, matched_file)

# -----------------------------
# 4. Read and preprocess
# -----------------------------
with open(file_path, 'r', encoding='utf-8') as f:
    raw = f.read()

# Remove Gutenberg boilerplate
if "*** START" in raw:
    raw = raw.split("*** START")[-1]
if "*** END" in raw:
    raw = raw.split("*** END")[0]

text = raw.lower()
text = re.sub(r'[^a-z\s]', ' ', text)
tokens = word_tokenize(text)

stop_words = set(stopwords.words('english'))
custom_stop = {"thy", "thou", "unto", "thus", "shall", "thee"}
stop_words.update(custom_stop)
tokens = [tok for tok in tokens if tok not in stop_words and len(tok) > 1]

# -----------------------------
# 5. Frequency + WordCloud
# -----------------------------
freq = Counter(tokens)
top_n = freq.most_common(50)
st.subheader("🔥 Top 15 words")
st.write(top_n[:15])

# WordCloud
wc = WordCloud(width=800, height=400, background_color="white")
wc.generate_from_frequencies(freq)
st.image(wc.to_array(), caption=f"Word Cloud: {matched_file}")

# Top 10 bar chart
words, counts = zip(*top_n[:10])
st.bar_chart(dict(zip(words, counts)))

# -----------------------------
# 6. Word occurrences
# -----------------------------
if search_word:
    st.subheader(f"🔍 Occurrences of '{search_word}' in {matched_file}")
    lines = [line.strip() for line in raw.splitlines() if search_word.lower() in line.lower()]
    if lines:
        for line in lines[:10]:
            st.write(line)
        if len(lines) > 10:
            st.write(f"...and {len(lines)-10} more occurrences")
    else:
        st.write("No occurrences found.")

# -----------------------------
# 7. Built-in glossary
# -----------------------------
glossary = {
    "om": "Om is the primordial sound and sacred syllable in Hinduism, symbolizing the ultimate reality, Brahman. In the Bhagavad Gita, Krishna declares 'Among words, I am Om,' signifying it as the essence of creation and divine presence.",
    "dharma": "Dharma means duty, righteousness, and moral order. In the Bhagavad Gita, it represents one’s sacred responsibility in life.",
    "karma": "Karma refers to action and its consequences. The Gita emphasises selfless action (karma yoga) as a path to liberation."
}

if search_word.lower() in glossary and scripture_choice.lower() == "bhagwatgita":
    st.subheader(f"📖 Significance of '{search_word}' in Bhagavad Gita")
    st.write(glossary[search_word.lower()])
