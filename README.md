# BigQuery Release Pulse

An elegant, modern web dashboard built with **Python Flask** and **Vanilla HTML/CSS/JavaScript** that fetches, parses, and styles the official BigQuery Release Notes. It converts dense daily updates into clean, scrollable chronological cards, allowing users to search, filter by update type, and dynamically compose/share summaries to X (formerly Twitter) using smart URL-safe character counts.

---

## 🚀 Key Features

*   **Granular Timeline Feed**: Splits GCP's composite daily updates (which aggregate multiple items under one date) into individual cards for scanability.
*   **Color-Coded Badges**: Automatically detects and categorizes updates into `Feature`, `Issue`, `Announcement`, `Changed`, or `Deprecated`.
*   **Dual Mode Theme**: Beautiful dark theme (default) and light theme, responsive on desktop and mobile.
*   **Efficient RAM Cache**: Caches feed responses on the server for 5 minutes. Bypasses cache instantly when the user clicks the **Refresh** button.
*   **Smart Tweet Drafting**: 
    *   Pre-populates a tweet containing the date, update type, body text, and direct GCP documentation link.
    *   Performs Twitter-standard character count math (counting URLs as 23 characters) and truncates text to fit within the 280-character limit.
    *   Displays an interactive circular SVG progress ring changing color (Blue ➡️ Orange ➡️ Red) as you type.
*   **Direct X/Twitter Sharing**: Connects via Web Intent to share drafts in a secure pop-up.

---

## 🛠️ Technology Stack

*   **Backend Server**: Python 3, Flask (v3.0.3), Requests, BeautifulSoup4 (v4.12.3)
*   **Frontend Interface**: Vanilla HTML5, Vanilla CSS3 (CSS Custom Variables), Vanilla ES6 JavaScript
*   **Icons & Graphics**: Pure inline SVGs (zero external package overhead, offline capability)
*   **Typography**: Google Fonts (Outfit & Inter)

---

## 📂 Project Structure

```text
├── .gitignore             # Git ignored files configuration
├── README.md              # Project documentation (this file)
├── app.py                 # Flask app, Atom XML parser, and memory caching
├── requirements.txt       # Python dependencies list
├── test_parser.py         # Standalone parser test script
├── templates/
│   └── index.html         # Main dashboard layout
└── static/
    ├── css/
    │   └── style.css      # Custom stylesheet (theme variables & layout)
    └── js/
        └── app.js         # JavaScript application controller
```

---

## ⚙️ Installation & Setup

1.  **Clone the Repository**:
    ```bash
    git clone https://github.com/himanigupta2902/event-talks-app.git
    cd event-talks-app
    ```

2.  **Create and Activate Virtual Environment**:
    *   **macOS / Linux**:
        ```bash
        python3 -m venv venv
        source venv/bin/activate
        ```
    *   **Windows**:
        ```cmd
        python -m venv venv
        venv\Scripts\activate
        ```

3.  **Install Dependencies**:
    ```bash
    pip install -r requirements.txt
    ```

---

## 🖥️ Running the Application

1.  **Start the Flask Server**:
    ```bash
    python app.py
    ```
    *(The server runs in debug mode by default, listening on port `5000`)*

2.  **Open in Browser**:
    Go to [http://127.0.0.1:5000](http://127.0.0.1:5000)

---

## 📝 Developer Notes
*   **relative GCP links**: The backend converts relative links like `/bigquery/docs/table-explorer` found in the RSS feed XML content to absolute GCP URLs (`https://cloud.google.com/bigquery/docs/table-explorer`) to keep all documentation anchors functional when loaded in the timeline cards.
*   **Failure Resilience**: If the application cannot connect to Google Cloud's RSS feed (offline or down), it serves the last cached results with a warning header rather than failing or returning blank screens.
