from flask import Flask, jsonify, render_template, request
import xml.etree.ElementTree as ET
import requests
from bs4 import BeautifulSoup
import time
import os
import uuid

app = Flask(__name__)

# Simple in-memory cache
# Key: 'data' -> parsed release notes list, 'last_updated' -> timestamp
CACHE_DURATION = 300  # 5 minutes
cache = {
    "data": None,
    "last_updated": 0
}

def fetch_and_parse_feed():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    response = requests.get(url, timeout=15)
    response.raise_for_status()
    
    root = ET.fromstring(response.content)
    # Atom feeds use this XML namespace
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    
    for entry in root.findall('atom:entry', ns):
        title_elem = entry.find('atom:title', ns)
        id_elem = entry.find('atom:id', ns)
        updated_elem = entry.find('atom:updated', ns)
        link_elem = entry.find('atom:link[@rel="alternate"]', ns)
        if link_elem is None:
            link_elem = entry.find('atom:link', ns)
            
        content_elem = entry.find('atom:content', ns)
        
        date_str = title_elem.text if title_elem is not None else ""
        entry_id = id_elem.text if id_elem is not None else ""
        updated_str = updated_elem.text if updated_elem is not None else ""
        url_str = link_elem.get('href') if link_elem is not None else ""
        
        raw_html = content_elem.text if content_elem is not None else ""
        
        if raw_html:
            soup = BeautifulSoup(raw_html, 'html.parser')
            # BigQuery release notes partition sections using h3 elements (e.g. Feature, Issue)
            headers = soup.find_all(['h3', 'h4'])
            
            if not headers:
                # Fallback: if no headings inside content, capture it as a single general update
                entries.append({
                    "id": entry_id or str(uuid.uuid4()),
                    "date": date_str,
                    "updated": updated_str,
                    "type": "General",
                    "html": raw_html,
                    "text": soup.get_text().strip(),
                    "url": url_str
                })
            else:
                for i, header in enumerate(headers):
                    update_type = header.get_text().strip()
                    
                    # Gather siblings until we encounter the next h3/h4 header
                    sibling_content = []
                    curr = header.next_sibling
                    while curr and curr.name not in ['h3', 'h4']:
                        sibling_content.append(str(curr))
                        curr = curr.next_sibling
                        
                    html_content = "".join(sibling_content).strip()
                    
                    # Clean up links, converting relative GCP links to absolute URLs
                    sub_soup = BeautifulSoup(html_content, 'html.parser')
                    for a in sub_soup.find_all('a', href=True):
                        if a['href'].startswith('/'):
                            a['href'] = "https://cloud.google.com" + a['href']
                            
                    html_content = str(sub_soup)
                    text_content = sub_soup.get_text().strip()
                    
                    # Generate a unique sub-ID for this granular update
                    sub_id = f"{entry_id}#{update_type}-{i}" if entry_id else f"{date_str}-{update_type}-{i}"
                    
                    entries.append({
                        "id": sub_id,
                        "date": date_str,
                        "updated": updated_str,
                        "type": update_type,
                        "html": html_content,
                        "text": text_content,
                        "url": url_str
                    })
        else:
            entries.append({
                "id": entry_id or str(uuid.uuid4()),
                "date": date_str,
                "updated": updated_str,
                "type": "General",
                "html": "",
                "text": "",
                "url": url_str
            })
            
    return entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    now = time.time()
    
    if force_refresh or cache["data"] is None or (now - cache["last_updated"] > CACHE_DURATION):
        try:
            data = fetch_and_parse_feed()
            cache["data"] = data
            cache["last_updated"] = now
            return jsonify({
                "success": True,
                "source": "network",
                "last_updated": time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(cache["last_updated"])),
                "data": data
            })
        except Exception as e:
            # Graceful degradation: if network fails and cache is populated, return cache with warning
            if cache["data"] is not None:
                return jsonify({
                    "success": True,
                    "source": "cache (network failure)",
                    "last_updated": time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(cache["last_updated"])),
                    "warning": f"Network error, serving cached data: {str(e)}",
                    "data": cache["data"]
                })
            return jsonify({
                "success": False,
                "error": str(e)
            }), 500
            
    return jsonify({
        "success": True,
        "source": "cache",
        "last_updated": time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(cache["last_updated"])),
        "data": cache["data"]
    })

if __name__ == '__main__':
    # Listen on localhost, port 5000
    app.run(debug=True, host='127.0.0.1', port=5000)
