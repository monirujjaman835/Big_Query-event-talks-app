# BigQuery Release Notes Hub 🚀

A sleek, modern Python Flask web application that fetches, parses, and styles the latest Google Cloud BigQuery release notes. It parses compound updates from the RSS feed, lists them as interactive cards, and lets you compose and publish customized tweets directly to X/Twitter with built-in character limit validation.

## 🌟 Features

- **Smart Release Parsing**: Parses the BigQuery XML feed and splits single-day compound updates (using `<h3>` tags) into distinct, categorizable release items (*Features, Deprecations, Issues & Fixes, Announcements*).
- **Interactive Search & Filtering**: Fast, client-side search and filtering by update type or date.
- **Premium Dark Mode UI**: Built with a responsive split-pane layout (feed on the left, full release content and composer on the right) matching modern Google Cloud aesthetics.
- **Twitter/X Integration**: Selecting an update pre-drafts a tweet containing the release details and a link. Includes a live character counter that matches Twitter's 23-character link constraint and validation warnings.

---

## 📁 Project Structure

```
bq-releases-notes/
├── app.py                # Flask server, RSS feed fetcher, parser & cached endpoints
├── requirements.txt      # Python dependencies
├── .gitignore            # Git exclusion rules
├── templates/
│   └── index.html        # Main dashboard page layout
└── static/
    ├── css/
    │   └── style.css     # CSS variable-driven modern layout and design tokens
    └── js/
        └── app.js        # Client-side state manager, filter controllers, and tweet composer
```

---

## 🛠️ Setup & Local Execution

### Prerequisites
- Python 3.10+ installed.

### Installation & Run

1. Clone or navigate to the directory:
   ```bash
   cd /Users/mdmonirujjaman/agy-cli-projects/bq-releases-notes
   ```

2. Create a virtual environment and activate it:
   ```bash
   python3 -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. Install the dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Start the Flask application:
   ```bash
   python3 app.py
   ```

5. Open your browser and navigate to:
   👉 **[http://127.0.0.1:5001](http://127.0.0.1:5001)**

---

## ⚙️ Technologies Used

- **Backend**: Python, Flask, `feedparser`, `beautifulsoup4`, `requests`
- **Frontend**: HTML5, Vanilla ES6 JavaScript, Vanilla CSS Grid & Flexbox
- **APIs**: BigQuery Release Notes RSS Feed (`https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`)
