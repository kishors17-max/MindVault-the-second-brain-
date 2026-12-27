
from pathlib import Path

import fitz
from docx import Document
from odf.opendocument import load
from odf.text import P
from odf.teletype import extractText


# Supported document extensions
SUPPORTED_EXTENSIONS = {
    ".pdf",
    ".docx",
    ".odt",
    ".txt",
    ".jpg",
    ".jpeg",
    ".png",
}


def extract_pdf(file_path):
    """
    Extract selectable text from PDF documents.
    Preserves page numbers in extracted output.
    """

    text_parts = []

    with fitz.open(str(file_path)) as pdf:

        if pdf.is_encrypted:
            raise ValueError(
                "Password-protected PDFs are not supported."
            )

        for page_number, page in enumerate(pdf, start=1):

            page_text = page.get_text("text").strip()

            if page_text:
                text_parts.append(
                    f"\n--- Page {page_number} ---\n"
                    f"{page_text}"
                )

    return "\n".join(text_parts).strip()


def extract_docx(file_path):
    """
    Extract text from Word documents.
    Includes paragraphs and tables.
    """

    document = Document(str(file_path))

    text_parts = []

    # Extract paragraphs
    for paragraph in document.paragraphs:

        text = paragraph.text.strip()

        if text:
            text_parts.append(text)

    # Extract tables
    for table_number, table in enumerate(
        document.tables,
        start=1
    ):

        text_parts.append(
            f"\n--- Table {table_number} ---"
        )

        for row in table.rows:

            row_text = " | ".join(
                cell.text.strip()
                for cell in row.cells
            )

            if row_text.strip():
                text_parts.append(row_text)

    return "\n".join(text_parts).strip()


def extract_odt(file_path):
    """
    Extract paragraphs and tables from OpenDocument text files.
    """

    document = load(str(file_path))

    text_parts = []

    # Extract paragraphs
    paragraphs = document.getElementsByType(P)

    for paragraph in paragraphs:

        text = extractText(paragraph).strip()

        if text:
            text_parts.append(text)

    # Extract tables
    from odf.table import Table, TableRow, TableCell

    tables = document.getElementsByType(Table)

    for table_number, table in enumerate(
        tables,
        start=1
    ):

        text_parts.append(
            f"\n--- Table {table_number} ---"
        )

        rows = table.getElementsByType(TableRow)

        for row in rows:

            cells = row.getElementsByType(TableCell)

            row_text = " | ".join(
                extractText(cell).strip()
                for cell in cells
            )

            if row_text.strip():
                text_parts.append(row_text)

    return "\n".join(text_parts).strip()


def extract_txt(file_path):
    """
    Extract text from TXT files.
    Tries multiple common encodings.
    """

    file_path = Path(file_path)

    encodings = [
        "utf-8",
        "utf-8-sig",
        "cp1252",
        "latin-1",
    ]

    for encoding in encodings:

        try:

            return file_path.read_text(
                encoding=encoding
            ).strip()

        except UnicodeDecodeError:
            continue

    raise ValueError(
        "Unable to decode this text file."
    )


def extract_image(file_path):
    """
    Extract text from JPG, JPEG and PNG images using OCR.

    Requires:
    - Pillow
    - pytesseract
    - Tesseract OCR application
    """

    try:

        import pytesseract
        from PIL import Image, ImageOps

    except ImportError as error:

        raise ValueError(
            "Install Pillow and pytesseract."
        ) from error

    try:

        with Image.open(file_path) as image:

            # Convert image into a format suitable for OCR
            image = ImageOps.exif_transpose(image)
            image = image.convert("RGB")

            extracted_text = pytesseract.image_to_string(
                image,
                lang="eng"
            )

            return extracted_text.strip()

    except pytesseract.TesseractNotFoundError as error:

        raise ValueError(
            "Tesseract OCR is not installed or configured."
        ) from error


def extract_text(file_path, extension=None):
    """
    Main extraction function.

    Example:
        extract_text("notes.pdf", ".pdf")
    """

    file_path = Path(file_path)

    if not file_path.exists():
        raise FileNotFoundError(
            f"File not found: {file_path}"
        )

    if not file_path.is_file():
        raise ValueError(
            "The supplied path is not a file."
        )

    if extension is None:
        extension = file_path.suffix

    extension = extension.lower()

    if extension not in SUPPORTED_EXTENSIONS:
        raise ValueError(
            f"Unsupported file format: {extension}"
        )

    extractors = {
        ".pdf": extract_pdf,
        ".docx": extract_docx,
        ".odt": extract_odt,
        ".txt": extract_txt,
        ".jpg": extract_image,
        ".jpeg": extract_image,
        ".png": extract_image,
    }

    extractor = extractors[extension]

    extracted_text = extractor(file_path)

    return extracted_text.strip()


if __name__ == "__main__":

    print("MindVault Document Extractor")
    print("----------------------------")

    file_name = input(
        "Enter document path: "
    ).strip().strip('"')

    try:

        result = extract_text(file_name)

        print("\nExtraction completed!")
        print("----------------------------")
        print(result[:3000])

        print("\n----------------------------")
        print(
            f"Total characters extracted: {len(result)}"
        )

        if not result:
            print(
                "Warning: No text found. "
                "The document may be scanned or image-only."
            )

    except Exception as error:

        print("\nExtraction failed!")
        print(f"Reason: {error}")
