import xml.etree.ElementTree as ET
import requests
from bs4 import BeautifulSoup
import json

def fetch_and_parse_feed():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    response = requests.get(url, timeout=10)
    response.raise_for_status()
    
    root = ET.fromstring(response.content)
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
            headers = soup.find_all(['h3', 'h4'])
            
            if not headers:
                entries.append({
                    "id": entry_id,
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
                    
                    sibling_content = []
                    curr = header.next_sibling
                    while curr and curr.name not in ['h3', 'h4']:
                        sibling_content.append(str(curr))
                        curr = curr.next_sibling
                        
                    html_content = "".join(sibling_content).strip()
                    # Clean up links
                    sub_soup = BeautifulSoup(html_content, 'html.parser')
                    for a in sub_soup.find_all('a', href=True):
                        if a['href'].startswith('/'):
                            a['href'] = "https://cloud.google.com" + a['href']
                    
                    html_content = str(sub_soup)
                    text_content = sub_soup.get_text().strip()
                    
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
                "id": entry_id,
                "date": date_str,
                "updated": updated_str,
                "type": "General",
                "html": "",
                "text": "",
                "url": url_str
            })
            
    return entries

if __name__ == "__main__":
    results = fetch_and_parse_feed()
    print(f"Parsed {len(results)} individual updates.")
    print("Sample update:")
    if results:
        print(json.dumps(results[0], indent=2))
