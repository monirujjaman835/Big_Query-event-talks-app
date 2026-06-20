import os
import time
import requests
import feedparser
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template

app = Flask(__name__)

# Cache configuration
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_DURATION = 300  # 5 minutes
cache = {
    "data": None,
    "last_fetched": 0
}

def parse_feed_entries(feed_entries):
    parsed = []
    for entry in feed_entries:
        date_str = entry.get("title", "Unknown Date")
        link = entry.get("link", "")
        updated = entry.get("updated", "")
        entry_id = entry.get("id", date_str)
        
        summary_html = entry.get("summary", "")
        soup = BeautifulSoup(summary_html, "html.parser")
        
        items = []
        current_item = None
        
        # Split elements by <h3> tags
        for el in soup.contents:
            if hasattr(el, "name") and el.name == "h3":
                if current_item:
                    items.append(current_item)
                current_item = {
                    "type": el.get_text().strip(),
                    "html_parts": [],
                    "text_parts": []
                }
            else:
                if current_item:
                    current_item["html_parts"].append(str(el))
                    current_item["text_parts"].append(el.get_text())
                else:
                    text_content = el.get_text().strip() if hasattr(el, "get_text") else str(el).strip()
                    if text_content:
                        current_item = {
                            "type": "General",
                            "html_parts": [str(el)],
                            "text_parts": [text_content]
                        }
                        
        if current_item:
            items.append(current_item)
            
        # Clean and format the items
        for i, item in enumerate(items):
            html = "".join(item["html_parts"]).strip()
            text = " ".join("".join(item["text_parts"]).split()).strip()
            
            parsed.append({
                "id": f"{entry_id}-{i}",
                "date": date_str,
                "updated": updated,
                "link": link,
                "type": item["type"],
                "html": html,
                "text": text
            })
            
    return parsed

def get_release_notes():
    now = time.time()
    if cache["data"] is not None and (now - cache["last_fetched"]) < CACHE_DURATION:
        return cache["data"], None

    try:
        headers = {"User-Agent": "BigQueryReleaseNotesViewer/1.0"}
        response = requests.get(FEED_URL, headers=headers, timeout=10)
        response.raise_for_status()
        
        feed = feedparser.parse(response.content)
        if feed.bozo:
            print(f"Feed parsing warning/error: {feed.bozo_exception}")
            
        parsed_items = parse_feed_entries(feed.entries)
        
        cache["data"] = parsed_items
        cache["last_fetched"] = now
        return parsed_items, None
    except Exception as e:
        print(f"Error fetching/parsing feed: {e}")
        if cache["data"] is not None:
            return cache["data"], f"Failed to refresh. Showing cached data from {time.ctime(cache['last_fetched'])}."
        return [], str(e)

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/releases")
def api_releases():
    items, error = get_release_notes()
    return jsonify({
        "success": error is None or len(items) > 0,
        "error": error,
        "items": items,
        "last_fetched": time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(cache["last_fetched"]))
    })

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001, debug=True)
