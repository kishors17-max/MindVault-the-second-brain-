
from flask import (
    Flask,
    request,
    jsonify,
    send_from_directory,
    abort
)

from werkzeug.utils import secure_filename
from pathlib import Path
import sqlite3
import uuid

from extractor import extract_text


# ==========================================
# 1. PROJECT CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BASE_DIR.parent

UPLOAD_DIR = BASE_DIR / "uploads"
DATABASE_DIR = BASE_DIR / "database"

DATABASE_PATH = DATABASE_DIR / "mindvault.db"

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
DATABASE_DIR.mkdir(parents=True, exist_ok=True)


ALLOWED_EXTENSIONS = {
    ".pdf",
    ".docx",
    ".odt",
    ".txt",
    ".jpg",
    ".jpeg",
    ".png"
}

MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 MB


# ==========================================
# 2. FLASK APPLICATION
# ==========================================

app = Flask(__name__)

app.config["MAX_CONTENT_LENGTH"] = MAX_FILE_SIZE


# ==========================================
# 3. DATABASE CONNECTION
# ==========================================

def get_connection():

    connection = sqlite3.connect(DATABASE_PATH)

    connection.row_factory = sqlite3.Row

    return connection


def initialize_database():

    with get_connection() as connection:

        connection.execute("""
            CREATE TABLE IF NOT EXISTS documents (

                id TEXT PRIMARY KEY,

                original_name TEXT NOT NULL,

                stored_name TEXT NOT NULL,

                extension TEXT NOT NULL,

                extracted_text TEXT,

                uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

            )
        """)

    print("MindVault database initialized.")


# ==========================================
# 4. FILE VALIDATION
# ==========================================

def allowed_file(filename):

    extension = Path(filename).suffix.lower()

    return extension in ALLOWED_EXTENSIONS


# ==========================================
# 5. HOMEPAGE
# ==========================================

@app.route("/", methods=["GET"])
def home():

    return send_from_directory(
        PROJECT_DIR,
        "index.html"
    )


# ==========================================
# 6. FRONTEND FILE SERVING
# ==========================================

@app.route("/<path:filename>", methods=["GET"])
def frontend_files(filename):

    # Only allow frontend asset folders.
    # Never expose the backend, database or uploads.

    allowed_folders = {
        "css",
        "js",
        "assets"
    }

    parts = Path(filename).parts

    if not parts or parts[0] not in allowed_folders:
        abort(404)

    return send_from_directory(
        PROJECT_DIR,
        filename
    )


# ==========================================
# 7. HEALTH CHECK
# ==========================================

@app.route("/api/health", methods=["GET"])
def health():

    return jsonify({

        "application": "MindVault",

        "status": "online",

        "version": "2.0"

    })


# ==========================================
# 8. DOCUMENT UPLOAD
# ==========================================

@app.route("/api/upload", methods=["POST"])
def upload_document():

    if "file" not in request.files:

        return jsonify({
            "error": "No file was provided."
        }), 400

    uploaded_file = request.files["file"]

    if not uploaded_file.filename:

        return jsonify({
            "error": "Please select a file."
        }), 400

    original_name = secure_filename(
        uploaded_file.filename
    )

    if not original_name:

        return jsonify({
            "error": "Invalid filename."
        }), 400

    if not allowed_file(original_name):

        return jsonify({
            "error": "Unsupported file format."
        }), 400

    extension = Path(original_name).suffix.lower()

    document_id = str(uuid.uuid4())

    stored_name = document_id + extension

    file_path = UPLOAD_DIR / stored_name

    try:

        # Save uploaded file

        uploaded_file.save(file_path)

        if file_path.stat().st_size == 0:

            file_path.unlink(missing_ok=True)

            return jsonify({
                "error": "Uploaded file is empty."
            }), 400

        # Extract document content

        extracted_content = extract_text(
            file_path,
            extension
        )

        # Store document information

        with get_connection() as connection:

            connection.execute("""

                INSERT INTO documents (

                    id,

                    original_name,

                    stored_name,

                    extension,

                    extracted_text

                )

                VALUES (?, ?, ?, ?, ?)

            """, (

                document_id,

                original_name,

                stored_name,

                extension,

                extracted_content

            ))

        return jsonify({

            "message": "Document uploaded successfully.",

            "document": {

                "id": document_id,

                "name": original_name,

                "extension": extension,

                "characters_extracted": len(
                    extracted_content
                ),

                "preview": extracted_content[:500]

            }

        }), 201

    except Exception as error:

        file_path.unlink(missing_ok=True)

        print("Document processing error:", error)

        return jsonify({

            "error": "Document processing failed: " + str(error)

        }), 422


# ==========================================
# 9. LIST ALL DOCUMENTS
# ==========================================

@app.route("/api/documents", methods=["GET"])
def list_documents():

    with get_connection() as connection:

        rows = connection.execute("""

            SELECT

                id,

                original_name,

                extension,

                uploaded_at,

                LENGTH(extracted_text) AS characters_extracted

            FROM documents

            ORDER BY uploaded_at DESC

        """).fetchall()

    return jsonify([

        dict(row) for row in rows

    ])


# ==========================================
# 10. GET INDIVIDUAL DOCUMENT
# ==========================================

@app.route(
    "/api/documents/<document_id>",
    methods=["GET"]
)
def get_document(document_id):

    with get_connection() as connection:

        row = connection.execute("""

            SELECT

                id,

                original_name,

                extension,

                uploaded_at,

                extracted_text

            FROM documents

            WHERE id = ?

        """, (document_id,)).fetchone()

    if row is None:

        return jsonify({

            "error": "Document not found."

        }), 404

    return jsonify(dict(row))


# ==========================================
# 11. FILE SIZE ERROR
# ==========================================

@app.errorhandler(413)
def file_too_large(error):

    return jsonify({

        "error": "File exceeds the 20 MB upload limit."

    }), 413


# ==========================================
# 12. NOT FOUND ERROR
# ==========================================

@app.errorhandler(404)
def not_found(error):

    if request.path.startswith("/api/"):

        return jsonify({

            "error": "API endpoint not found."

        }), 404

    return "Page not found.", 404


# ==========================================
# 13. INITIALIZE AND START
# ==========================================

initialize_database()


if __name__ == "__main__":

    print("-----------------------------------")
    print("       MINDVAULT BACKEND")
    print("-----------------------------------")

    print("Homepage: http://127.0.0.1:5000/")
    print("API:      http://127.0.0.1:5000/api/health")

    print("-----------------------------------")

    app.run(

        host="127.0.0.1",

        port=5000,

        debug=False

    )
