from flask import Flask, request, jsonify, send_file, render_template
from flask_cors import CORS
import os
import sys
import re
import json
import base64
import uuid
import shutil
import random
import calendar
from datetime import datetime
from werkzeug.utils import secure_filename

# Fix: Import PyMuPDF correctly
try:
    import pymupdf as fitz
except ImportError:
    try:
        import fitz
    except ImportError:
        print("❌ PyMuPDF not installed. Please run: pip install pymupdf")
        sys.exit(1)

# Your original imports - ALL PRESERVED
import pdfplumber
from PIL import Image, ImageDraw, ImageFont
import pytesseract
from pdf2image import convert_from_path
import qrcode
import barcode
from barcode.writer import ImageWriter

# Optional imports with fallbacks
try:
    from ethiopian_date import EthiopianDateConverter
    ETHIOPIAN_DATE_AVAILABLE = True
except ImportError:
    ETHIOPIAN_DATE_AVAILABLE = False
    print("⚠️ ethiopian_date not installed. Ethiopian date conversion will use fallback method.")

try:
    from rembg import remove, new_session
    REMBG_AVAILABLE = True
except ImportError:
    REMBG_AVAILABLE = False
    print("⚠️ rembg not installed. Background removal will be disabled.")

app = Flask(__name__)
CORS(app)

# Configuration
app.config['MAX_CONTENT_LENGTH'] = 50 * 1024 * 1024
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['PROCESSED_FOLDER'] = 'processed'
app.config['TEMPLATE_FOLDER'] = 'templates'

# Create directories
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
os.makedirs(app.config['PROCESSED_FOLDER'], exist_ok=True)
os.makedirs(app.config['TEMPLATE_FOLDER'], exist_ok=True)

ALLOWED_EXTENSIONS = {'pdf', 'png', 'jpg', 'jpeg'}

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

# ==================== BACKGROUND REMOVAL (PRESERVES HAIR) ====================

def remove_background_preserve_hair(input_path, output_path):
    """
    Remove background while preserving human hair.
    Uses rembg with specific settings to keep hair intact.
    """
    try:
        from rembg import remove, new_session
        
        # Create a session with model that better preserves hair
        session = new_session('u2net_human_seg')
        
        with open(input_path, 'rb') as i:
            input_data = i.read()
            
            # Use rembg with parameters that preserve hair
            output_data = remove(
                input_data,
                session=session,
                alpha_matting=True,
                alpha_matting_foreground_threshold=240,
                alpha_matting_background_threshold=10,
                alpha_matting_erode_size=5,
                post_process_mask=True
            )
            
            with open(output_path, 'wb') as o:
                o.write(output_data)
        
        print(f"✅ Background removed (hair preserved) from {os.path.basename(input_path)}")
        return output_path
        
    except Exception as e:
        print(f"⚠️ Background removal failed: {e}")
        # Fallback to simple copy if removal fails
        import shutil
        shutil.copy(input_path, output_path)
        return output_path

def remove_background_from_image_preserve_hair(input_path, output_path):
    """Wrapper function that calls the hair-preserving version."""
    return remove_background_preserve_hair(input_path, output_path)

# ==================== TEXT EXTRACTION FROM PDF ====================

def extract_text_lines(pdf_path):
    """Extract all non‑empty lines from the PDF."""
    lines = []
    with pdfplumber.open(pdf_path) as pdf:
        for page in pdf.pages:
            text = page.extract_text()
            if text:
                lines.extend([line.strip() for line in text.split('\n') if line.strip()])
    
    print("\n=== EXTRACTED TEXT LINES FROM PDF ===")
    for i, line in enumerate(lines):
        print(f"{i:2d}: {line}")
    print("="*50)
    
    return lines

def extract_images_from_pdf(pdf_path, output_dir):
    """Extract all images from PDF for OCR processing."""
    image_paths = []
    try:
        images = convert_from_path(pdf_path)
        
        for i, image in enumerate(images):
            image_path = os.path.join(output_dir, f"page_{i+1}.png")
            image.save(image_path, 'PNG')
            image_paths.append(image_path)
            print(f"📸 Saved page {i+1} as image: {image_path}")
        
        return image_paths
    except Exception as e:
        print(f"Image extraction failed: {e}")
        return []

def extract_photo(pdf_path, save_path, remove_background=False, convert_to_gray=False):
    """Extract the first image from the PDF (the ID photo). Optionally remove background or convert to grayscale."""
    try:
        doc = fitz.open(pdf_path)
        for page in doc:
            images = page.get_images(full=True)
            if images:
                xref = images[0][0]
                pix = fitz.Pixmap(doc, xref)
                
                if pix.n < 5:
                    pix.save(save_path)
                else:
                    pix = fitz.Pixmap(fitz.csRGB, pix)
                    pix.save(save_path)
                
                # If we need both background removal and grayscale, handle in correct order
                if remove_background and convert_to_gray:
                    # First remove background (preserves hair and transparency)
                    processed_path = save_path.replace('.png', '_nobg.png')
                    remove_background_preserve_hair(save_path, processed_path)
                    
                    # Then convert to grayscale while preserving transparency
                    img = Image.open(processed_path)
                    if img.mode == 'RGBA':
                        gray_img = Image.new('L', img.size)
                        alpha = img.split()[-1]
                        rgb_img = img.convert('RGB')
                        gray_rgb = rgb_img.convert('L')
                        gray_img.paste(gray_rgb, mask=alpha)
                        final_img = Image.merge('RGBA', (gray_img, gray_img, gray_img, alpha))
                        final_img.save(processed_path)
                    else:
                        gray_img = img.convert('L')
                        gray_img.save(processed_path)
                    
                    print(f"✅ Background removed (hair preserved) and converted to grayscale")
                    return processed_path
                
                elif remove_background:
                    processed_path = save_path.replace('.png', '_nobg.png')
                    remove_background_preserve_hair(save_path, processed_path)
                    print(f"✅ Background removed (hair preserved) from {os.path.basename(save_path)}")
                    return processed_path
                
                elif convert_to_gray:
                    img = Image.open(save_path)
                    if img.mode == 'RGBA':
                        alpha = img.split()[-1]
                        rgb_img = img.convert('RGB')
                        gray_rgb = rgb_img.convert('L')
                        gray_img = Image.new('L', img.size)
                        gray_img.paste(gray_rgb, mask=alpha)
                        final_img = Image.merge('RGBA', (gray_img, gray_img, gray_img, alpha))
                        final_img.save(save_path)
                    else:
                        gray_img = img.convert('L')
                        gray_img.save(save_path)
                    print(f"✅ Converted photo to grayscale")
                    return save_path
                
                return save_path
    except Exception as e:
        print(f"Photo extraction failed: {e}")
    return None

def extract_qr_from_pdf(pdf_path, output_dir):
    """Extract QR code image from PDF (usually the second image)."""
    try:
        doc = fitz.open(pdf_path)
        qr_images = []
        
        for page_num, page in enumerate(doc):
            images = page.get_images(full=True)
            
            for img_idx, img in enumerate(images):
                if img_idx > 0:
                    xref = img[0]
                    pix = fitz.Pixmap(doc, xref)
                    
                    if pix.n < 5:
                        img_path = os.path.join(output_dir, f"qr_code_page{page_num+1}_{img_idx}.png")
                        pix.save(img_path)
                    else:
                        pix = fitz.Pixmap(fitz.csRGB, pix)
                        img_path = os.path.join(output_dir, f"qr_code_page{page_num+1}_{img_idx}.png")
                        pix.save(img_path)
                    
                    qr_images.append(img_path)
                    print(f"✅ QR Code extracted: {img_path}")
                    
                    if qr_images:
                        return qr_images[0]
        
        return None
    except Exception as e:
        print(f"QR code extraction failed: {e}")
        return None

# ==================== ENHANCED OCR EXTRACTION (FIN, DATES) ====================

def clean_ocr_numeric(text):
    """Fix common OCR misrecognitions in numeric strings."""
    corrections = {
        'O': '0', 'o': '0',
        'I': '1', 'l': '1', 'L': '1',
        'S': '5', 's': '5',
        'B': '8',
        'Z': '2', 'z': '2',
        'A': '4',
        'G': '6',
        'T': '7',
    }
    cleaned = text
    for wrong, correct in corrections.items():
        cleaned = cleaned.replace(wrong, correct)
    return cleaned

def perform_ocr_on_image(image_path, lang='am+en'):
    """Perform OCR on an image to extract text."""
    try:
        image = Image.open(image_path)
        text = pytesseract.image_to_string(image, lang=lang)
        
        print(f"\n🔍 OCR Results from {os.path.basename(image_path)}:")
        print("-" * 40)
        print(text)
        print("-" * 40)
        
        return text
    except Exception as e:
        print(f"OCR failed on {image_path}: {e}")
        return ""

def find_fin_and_dates_in_ocr(ocr_text):
    """
    Enhanced extraction of FIN (10-digit), FAN (16-digit), Issue Date, and Expiry Date from OCR text.
    Uses multiple patterns, cleans OCR errors, and includes aggressive fallback for 16-digit numbers.
    """
    data = {}
    lines = ocr_text.split('\n')
    
    print("\n=== PARSING OCR TEXT FOR FIN, FAN, ISSUE DATE & EXPIRY DATE ===")
    
    # Combine all lines for multi-line context
    full_text = ' '.join(lines)
    # Also keep a version with all spaces removed for pattern matching
    compact_text = re.sub(r'\s+', '', full_text)
    
    # ----- FIN EXTRACTION (10-digit) -----
    fin_patterns = [
        r'[ፊፌ][ን]\s*[:#]?\s*([\dOIlSBZ\s]{8,16})',
        r'\bFIN\s*[:#]?\s*([\dOIlSBZ\s]{8,16})',
        r'\bF\.?I\.?N\.?\s*[:#]?\s*([\dOIlSBZ\s]{8,16})',
    ]
    
    fin_found = False
    for pattern in fin_patterns:
        match = re.search(pattern, full_text, re.IGNORECASE)
        if match:
            raw_fin = match.group(1)
            cleaned = re.sub(r'[^\w]', '', raw_fin)
            cleaned = clean_ocr_numeric(cleaned)
            digits_only = re.sub(r'\D', '', cleaned)
            if 8 <= len(digits_only) <= 16:
                data['fin'] = digits_only
                print(f"✅ Found FIN from OCR: {data['fin']}")
                fin_found = True
                break
    
    if not fin_found:
        for line in lines:
            if 'ፊን' in line or 'FIN' in line.upper():
                numbers = re.findall(r'\d{8,16}', line)
                if numbers:
                    data['fin'] = numbers[0]
                    fin_found = True
                    break
                else:
                    cleaned_line = clean_ocr_numeric(line)
                    numbers = re.findall(r'\d{8,16}', cleaned_line)
                    if numbers:
                        data['fin'] = numbers[0]
                        fin_found = True
                        break
    
    if not fin_found:
        print("⚠️ FIN not found in OCR text")
    
    # ----- FAN EXTRACTION (16-digit) -----
    fan_patterns = [
        r'[ፋ][ን]\s*[:#]?\s*([\dOIlSBZ\s]{14,18})',      # Amharic FAN
        r'\bFAN\s*[:#]?\s*([\dOIlSBZ\s]{14,18})',        # English FAN
        r'\bF\.?A\.?N\.?\s*[:#]?\s*([\dOIlSBZ\s]{14,18})', # F.A.N.
        r'\bID\s*No\.?\s*[:#]?\s*([\dOIlSBZ\s]{14,18})',  # ID No.
        r'\bID\s*Number\s*[:#]?\s*([\dOIlSBZ\s]{14,18})', # ID Number
        r'የመታወቂያ\s*ቁጥር\s*[:#]?\s*([\dOIlSBZ\s]{14,18})',  # Amharic "ID Number"
        r'(\d{4}\s*\d{4}\s*\d{4}\s*\d{4})',              # 4-4-4-4 grouped
        r'(\d{16})',                                      # 16 consecutive digits
    ]
    
    fan_found = False
    for pattern in fan_patterns:
        match = re.search(pattern, full_text, re.IGNORECASE)
        if not match:
            # Also try on compact text
            match = re.search(pattern, compact_text, re.IGNORECASE)
        if match:
            raw_fan = match.group(1)
            cleaned = re.sub(r'[^\w]', '', raw_fan)
            cleaned = clean_ocr_numeric(cleaned)
            digits_only = re.sub(r'\D', '', cleaned)
            if 14 <= len(digits_only) <= 18:
                data['fan'] = digits_only
                print(f"✅ Found FAN from OCR: {data['fan']}")
                fan_found = True
                break
    
    # Fallback 1: Look near keywords
    if not fan_found:
        for line in lines:
            if any(kw in line for kw in ['ፋን', 'FAN', 'ID No', 'ID Number', 'የመታወቂያ']):
                numbers = re.findall(r'\d{14,18}', line)
                if numbers:
                    data['fan'] = numbers[0]
                    fan_found = True
                    print(f"✅ Found FAN (fallback keyword): {data['fan']}")
                    break
                else:
                    cleaned_line = clean_ocr_numeric(line)
                    numbers = re.findall(r'\d{14,18}', cleaned_line)
                    if numbers:
                        data['fan'] = numbers[0]
                        fan_found = True
                        print(f"✅ Found FAN (fallback cleaned): {data['fan']}")
                        break
    
    # Fallback 2: Any 16-digit number in entire text
    if not fan_found:
        # Search in full text with spaces removed
        all_digits = re.findall(r'\d{14,18}', compact_text)
        if all_digits:
            # Prefer exactly 16 digits
            for num in all_digits:
                if len(num) == 16:
                    data['fan'] = num
                    fan_found = True
                    print(f"✅ Found FAN (generic 16-digit): {data['fan']}")
                    break
            if not fan_found:
                data['fan'] = all_digits[0]
                fan_found = True
                print(f"✅ Found FAN (generic {len(all_digits[0])}-digit): {data['fan']}")
    
    if not fan_found:
        print("⚠️ FAN not found in OCR text")
        # Print a snippet of the OCR text to help debug
        print("   First 200 chars of OCR text:")
        print("   " + compact_text[:200])
    
    # ----- DATE EXTRACTION (Gregorian & Ethiopian) -----
    # ... (unchanged from previous)
    date_patterns_gc = [
        r'(\d{1,2}[/.-]\d{1,2}[/.-]\d{4})',
        r'(\d{4}[/.-]\d{1,2}[/.-]\d{1,2})',
    ]
    
    issue_keywords = [
        'የተሰጠበት', 'Date of Issue', 'Issue Date', 'Issued',
        'የወጣበት', 'ቀን'
    ]
    expiry_keywords = [
        'ጊዜው', 'የሚያበቃበት', 'Expiry', 'Expiration', 'የሚያበቃ',
        'Valid Until', 'ጊዜው የሚያበቃበት'
    ]
    
    for line in lines:
        if any(kw in line for kw in issue_keywords):
            print(f"Found issue date line: {line}")
            for pattern in date_patterns_gc:
                match = re.search(pattern, line)
                if match:
                    date_str = match.group(1).replace('-', '/').replace('.', '/')
                    if re.match(r'\d{2}/\d{2}/\d{4}', date_str):
                        data['issue_date'] = date_str
                        print(f"✅ Found Issue Date from OCR: {data['issue_date']}")
                        break
                    elif re.match(r'\d{4}/\d{2}/\d{2}', date_str):
                        data['issue_date'] = date_str
                        print(f"✅ Found Issue Date (EC) from OCR: {data['issue_date']}")
                        break
        
        if any(kw in line for kw in expiry_keywords):
            print(f"Found expiry date line: {line}")
            for pattern in date_patterns_gc:
                match = re.search(pattern, line)
                if match:
                    date_str = match.group(1).replace('-', '/').replace('.', '/')
                    if re.match(r'\d{2}/\d{2}/\d{4}', date_str):
                        data['expiry_date'] = date_str
                        print(f"✅ Found Expiry Date from OCR: {data['expiry_date']}")
                        break
                    elif re.match(r'\d{4}/\d{2}/\d{2}', date_str):
                        data['expiry_date'] = date_str
                        print(f"✅ Found Expiry Date (EC) from OCR: {data['expiry_date']}")
                        break

    # If no dates found, proximity search near FIN
    if 'issue_date' not in data:
        fin_pos = -1
        for i, line in enumerate(lines):
            if 'ፊን' in line or 'FIN' in line.upper():
                fin_pos = i
                break
        if fin_pos >= 0:
            for i in range(fin_pos, min(len(lines), fin_pos+5)):
                for pattern in date_patterns_gc:
                    match = re.search(pattern, lines[i])
                    if match:
                        data['issue_date'] = match.group(1).replace('-', '/').replace('.', '/')
                        print(f"✅ Found Issue Date near FIN: {data['issue_date']}")
                        break
                if 'issue_date' in data:
                    break

    return data
# ==================== PARSING ID DATA FROM TEXT LINES ====================

def find_data_section(lines):
    """Find where the actual data starts (look for ID number pattern)."""
    for i, line in enumerate(lines):
        if re.search(r'\d{4}\s*\d{4}\s*\d{4}\s*\d{4}', line):
            start_idx = max(0, i - 2)
            end_idx = min(len(lines), i + 15)
            return lines[start_idx:end_idx], i
    return lines, -1

def extract_amharic_name(lines, id_idx):
    """Extract Amharic name (appears before the ID line)."""
    if id_idx > 0:
        prev_line = lines[id_idx - 1]
        if re.search(r'[\u1200-\u137F]', prev_line) and not re.search(r'\d', prev_line):
            return prev_line.strip()
    return None

def extract_english_name(id_line):
    """Extract English name from the ID line."""
    without_id = re.sub(r'\d{4}\s*\d{4}\s*\d{4}\s*\d{4}\s*', '', id_line)
    if without_id and without_id.strip():
        return without_id.strip()
    return None

def extract_id_number(id_line):
    """Extract ID number from the ID line."""
    match = re.search(r'(\d{4})\s*(\d{4})\s*(\d{4})\s*(\d{4})', id_line)
    if match:
        return match.group(1) + match.group(2) + match.group(3) + match.group(4)
    return None

def parse_id_data(lines, ocr_data=None):
    """Parse Ethiopian digital ID data dynamically."""
    data = {}
    
    print("\n=== PARSING TEXT DATA ===")
    
    data_section, id_idx = find_data_section(lines)
    if id_idx == -1:
        print("❌ Could not find ID number in PDF")
        return data
    
    print(f"Data section starts around line {id_idx}")
    
    start_idx = max(0, id_idx - 3)
    end_idx = min(len(lines), id_idx + 20)
    relevant_lines = lines[start_idx:end_idx]
    
    print("\n--- Relevant lines ---")
    for i, line in enumerate(relevant_lines):
        print(f"{start_idx + i}: {line}")
    print("----------------------")
    
    id_line = lines[id_idx]
    data['id_number'] = extract_id_number(id_line)
    if data['id_number']:
        print(f"Found ID: {data['id_number']}")
    
    data['english_name'] = extract_english_name(id_line)
    if data.get('english_name'):
        print(f"Found English Name: {data['english_name']}")
    
    amharic_name = extract_amharic_name(lines, id_idx)
    if amharic_name:
        data['amharic_name'] = amharic_name
        print(f"Found Amharic Name: {data['amharic_name']}")
    else:
        if id_idx > 1:
            amharic_name = extract_amharic_name(lines, id_idx - 1)
            if amharic_name:
                data['amharic_name'] = amharic_name
                print(f"Found Amharic Name: {data['amharic_name']}")
    
    for i in range(id_idx + 1, min(id_idx + 15, len(lines))):
        line = lines[i]
        
        gc_match = re.search(r'(\d{2}/\d{2}/\d{4})', line)
        if gc_match:
            if 'ጊዜው' in line or 'የሚያበቃበት' in line or 'expir' in line.lower() or 'የሚያበቃ' in line:
                data['expiry_date'] = gc_match.group(1)
                print(f"Found Expiry Date (GC): {data['expiry_date']}")
            elif 'date_of_birth_gc' not in data:
                data['date_of_birth_gc'] = gc_match.group(1)
                print(f"Found Date of Birth (GC): {data['date_of_birth_gc']}")
        
        ec_match = re.search(r'(\d{4}/\d{2}/\d{2})', line)
        if ec_match:
            if 'ጊዜው' in line or 'የሚያበቃበት' in line or 'expir' in line.lower() or 'የሚያበቃ' in line:
                data['expiry_date_ec'] = ec_match.group(1)
                print(f"Found Expiry Date (EC): {data['expiry_date_ec']}")
            elif 'date_of_birth_ec' not in data:
                data['date_of_birth_ec'] = ec_match.group(1)
                print(f"Found Date of Birth (EC): {data['date_of_birth_ec']}")
    
    for i in range(id_idx + 1, min(id_idx + 15, len(lines))):
        line = lines[i]
        
        if 'ወንድ' in line or 'ሴት' in line:
            parts = line.split()
            if parts:
                data['sex_am'] = parts[0]
                data['sex'] = 'Male' if parts[0] == 'ወንድ' else 'Female'
                print(f"Found Sex: {data['sex']} ({parts[0]})")
                
                if len(parts) > 1:
                    data['subcity_am'] = ' '.join(parts[1:])
                    print(f"Found Subcity (Amharic): {data['subcity_am']}")
        
        if 'Male' in line or 'Female' in line:
            parts = line.split()
            if parts and parts[0] in ['Male', 'Female']:
                data['sex'] = parts[0]
                if len(parts) > 1:
                    data['subcity_en'] = ' '.join(parts[1:])
                    print(f"Found Subcity (English): {data['subcity_en']}")
    
    for i in range(id_idx + 1, min(id_idx + 15, len(lines))):
        line = lines[i]
        
        if 'ኢትዮጵያዊ' in line:
            parts = line.split()
            if parts:
                data['nationality_am'] = parts[0]
                print(f"Found Nationality (Amharic): {data['nationality_am']}")
                if len(parts) > 1:
                    data['woreda_am'] = ' '.join(parts[1:])
                    print(f"Found Woreda (Amharic): {data['woreda_am']}")
        
        if 'Ethiopian' in line:
            parts = line.split()
            if parts and parts[0] == 'Ethiopian':
                data['nationality_en'] = parts[0]
                print(f"Found Nationality (English): {data['nationality_en']}")
                if len(parts) > 1:
                    remaining = ' '.join(parts[1:])
                    if remaining and not re.search(r'Digital|ID|Card', remaining, re.IGNORECASE):
                        data['woreda_en'] = remaining
                        print(f"Found Woreda (English): {data['woreda_en']}")
    
    region_keywords_am = ['ክልል', 'ክልል', 'አዲስ', 'አበባ', 'ኦሮሚያ', 'አማራ', 'ትግራይ', 'ደቡብ']
    region_keywords_en = ['Region', 'Addis', 'Ababa', 'Oromia', 'Amhara', 'Tigray', 'SNNPR', 'Dire', 'Dawa']
    
    for i in range(max(0, id_idx - 5), min(len(lines), id_idx + 20)):
        line = lines[i]
        
        if any(keyword in line for keyword in region_keywords_am):
            if 'region_am' not in data:
                cleaned = re.sub(r'\d{2}/\d{2}/\d{4}', '', line)
                cleaned = re.sub(r'\d{4}/\d{2}/\d{2}', '', cleaned)
                cleaned = cleaned.strip()
                if cleaned and len(cleaned) > 2:
                    data['region_am'] = cleaned
                    print(f"Found Region (Amharic): {data['region_am']}")
        
        if any(keyword in line for keyword in region_keywords_en):
            if 'region_en' not in data:
                cleaned = re.sub(r'\d{2}/\d{2}/\d{4}', '', line)
                cleaned = re.sub(r'\d{4}/\d{2}/\d{2}', '', cleaned)
                cleaned = cleaned.strip()
                if cleaned and len(cleaned) > 2:
                    data['region_en'] = cleaned
                    print(f"Found Region (English): {data['region_en']}")
    
    # Phone extraction
    for i, line in enumerate(lines):
        phone_match = re.match(r'^(\d{10})$', line.strip())
        if phone_match:
            phone = phone_match.group(1)
            if phone.startswith('09'):
                data['phone'] = phone
                print(f"Found Phone (Ethiopian format) at line {i}: {data['phone']}")
                break
        else:
            ethiopian_phone_match = re.search(r'(09\d{8})', line)
            if ethiopian_phone_match:
                potential_phone = ethiopian_phone_match.group(1)
                if len(potential_phone) == 10 and potential_phone not in data.get('id_number', ''):
                    data['phone'] = potential_phone
                    print(f"Found Phone (Ethiopian format) at line {i}: {data['phone']}")
                    break
    
    # Incorporate OCR data (FIN and dates)
    if ocr_data:
        if 'fin' in ocr_data:
            data['fin'] = ocr_data['fin']
        if 'issue_date' in ocr_data:
            data['issue_date'] = ocr_data['issue_date']
        if 'expiry_date' in ocr_data:
            data['expiry_date'] = ocr_data['expiry_date']
    
    return data

def print_extracted_data(data):
    """Pretty print the extracted data."""
    print("\n" + "="*70)
    print("EXTRACTED ID DATA - FINAL RESULTS")
    print("="*70)
    
    fields = [
        ('id_number', 'ID Number'),
        ('fin', 'FIN (ፊን)'),
        ('amharic_name', 'Name (Amharic)'),
        ('english_name', 'Name (English)'),
        ('sex', 'Sex'),
        ('sex_am', 'Sex (Amharic)'),
        ('date_of_birth_gc', 'Date of Birth (GC)'),
        ('date_of_birth_ec', 'Date of Birth (EC)'),
        ('issue_date', 'Date of Issue'),
        ('expiry_date', 'Expiry Date (GC)'),
        ('expiry_date_ec', 'Expiry Date (EC)'),
        ('region_am', 'Region (Amharic)'),
        ('region_en', 'Region (English)'),
        ('subcity_am', 'Subcity (Amharic)'),
        ('subcity_en', 'Subcity (English)'),
        ('woreda_am', 'Woreda (Amharic)'),
        ('woreda_en', 'Woreda (English)'),
        ('nationality_am', 'Nationality (Amharic)'),
        ('nationality_en', 'Nationality (English)'),
        ('phone', 'Phone'),
        ('photo_path', 'Photo Path'),
        ('qr_path', 'QR Code Path')
    ]
    
    for key, label in fields:
        if key in data and data[key]:
            print(f"{label:30}: {data[key]}")
    
    print("="*70)

def save_data_to_json(data, json_path):
    """Save data to JSON file."""
    clean_data = {}
    for key, value in data.items():
        clean_data[key] = value
    
    with open(json_path, 'w', encoding='utf-8') as f:
        json.dump(clean_data, f, ensure_ascii=False, indent=4)
    print(f"\n✅ Data saved to {json_path}")

# ==================== MANUAL DATA ENTRY (CLI FALLBACK) ====================

def validate_date(date_str):
    """Validate date format (dd/mm/yyyy)."""
    pattern = r'^\d{1,2}/\d{1,2}/\d{4}$'
    if not re.match(pattern, date_str):
        return False
    
    try:
        day, month, year = map(int, date_str.split('/'))
        datetime(year, month, day)
        return True
    except ValueError:
        return False

def gregorian_to_ethiopian(year, month, day):
    """Convert Gregorian date to Ethiopian date."""
    day_of_year_gregorian = sum(calendar.monthrange(year, m)[1] for m in range(1, month)) + day
    
    if calendar.isleap(year):
        ethiopian_new_year_day = 255
    else:
        ethiopian_new_year_day = 254
    
    if day_of_year_gregorian >= ethiopian_new_year_day:
        days_since_new_year = day_of_year_gregorian - ethiopian_new_year_day
        ethiopian_year = year - 8
    else:
        prev_year = year - 1
        if calendar.isleap(prev_year):
            prev_ethiopian_new_year_day = 255
        else:
            prev_ethiopian_new_year_day = 254
        
        days_since_new_year = (366 if calendar.isleap(prev_year) else 365) - prev_ethiopian_new_year_day + day_of_year_gregorian
        ethiopian_year = year - 8
    
    ethiopian_month = days_since_new_year // 30 + 1
    ethiopian_day = days_since_new_year % 30 + 1
    
    if ethiopian_month > 12:
        is_ethiopian_leap = (ethiopian_year % 4 == 3)
        if ethiopian_month == 13 and ethiopian_day <= (6 if is_ethiopian_leap else 5):
            pass
        else:
            ethiopian_month = 12
            ethiopian_day = 30
    
    return ethiopian_year, ethiopian_month, ethiopian_day

def format_ethiopian_date(year, month, day):
    """Format Ethiopian date as yyyy/mm/dd."""
    return f"{year:04d}/{month:02d}/{day:02d}"

def convert_gc_to_ec(gc_date_str):
    """Convert Gregorian date string (dd/mm/yyyy) to Ethiopian date string (yyyy/mm/dd)."""
    if not validate_date(gc_date_str):
        return None
    
    day, month, year = map(int, gc_date_str.split('/'))
    eth_year, eth_month, eth_day = gregorian_to_ethiopian(year, month, day)
    return format_ethiopian_date(eth_year, eth_month, eth_day)

def prompt_for_manual_data():
    """Prompt user for manual data (FIN, Issue Date, Expiry Date)."""
    print("\n" + "="*60)
    print("MANUAL DATA ENTRY (Optional - Press Enter to skip)")
    print("="*60)
    
    manual_data = {}
    
    fin_input = input("\nEnter FIN Number (or press Enter to skip): ").strip()
    if fin_input:
        manual_data['fin_manual'] = fin_input
        print(f"✓ FIN recorded: {fin_input}")
    
    while True:
        issue_input = input("\nEnter Date of Issue (dd/mm/yyyy) or press Enter to skip: ").strip()
        if not issue_input:
            print("ℹ️  Date of Issue skipped")
            break
        
        if validate_date(issue_input):
            manual_data['issue_date_gc_manual'] = issue_input
            day, month, year = map(int, issue_input.split('/'))
            eth_year, eth_month, eth_day = gregorian_to_ethiopian(year, month, day)
            manual_data['issue_date_ec_manual'] = format_ethiopian_date(eth_year, eth_month, eth_day)
            print(f"✓ Issue Date recorded: {issue_input} | EC: {manual_data['issue_date_ec_manual']}")
            break
        else:
            print("❌ Invalid format. Use dd/mm/yyyy (e.g., 15/01/2023)")
    
    while True:
        expiry_input = input("\nEnter Date of Expiry (dd/mm/yyyy) or press Enter to skip: ").strip()
        if not expiry_input:
            print("ℹ️  Date of Expiry skipped")
            break
        
        if validate_date(expiry_input):
            manual_data['expiry_date_gc_manual'] = expiry_input
            day, month, year = map(int, expiry_input.split('/'))
            eth_year, eth_month, eth_day = gregorian_to_ethiopian(year, month, day)
            manual_data['expiry_date_ec_manual'] = format_ethiopian_date(eth_year, eth_month, eth_day)
            print(f"✓ Expiry Date recorded: {expiry_input} | EC: {manual_data['expiry_date_ec_manual']}")
            break
        else:
            print("❌ Invalid format. Use dd/mm/yyyy (e.g., 15/01/2033)")
    
    return manual_data

# ==================== BARCODE AND UTILITY FUNCTIONS ====================

def calculate_ethiopian_date(gc_date_str):
    """Convert Gregorian date to Ethiopian date."""
    try:
        if gc_date_str and re.match(r'\d{2}/\d{2}/\d{4}', gc_date_str):
            d, m, y = map(int, gc_date_str.split('/'))
            ec_date = EthiopianDateConverter.to_ethiopian(y, m, d)
            return f"{ec_date[0]}/{ec_date[1]:02}/{ec_date[2]:02}"
    except Exception as e:
        print(f"Date conversion error: {e}")
    return None

def generate_barcode(data, output_path):
    """Generate barcode from FIN number (preferred) or ID number."""
    try:
        barcode_data = None
        barcode_type = ""
        
        if data.get('fin'):
            barcode_data = data['fin'].replace(' ', '')
            barcode_type = "FIN"
        elif data.get('id_number'):
            barcode_data = data['id_number'].replace(' ', '')
            barcode_type = "ID"
        else:
            print("⚠️ No FIN or ID number found for barcode")
            return None, None, None
        
        code128 = barcode.get('code128', barcode_data, writer=ImageWriter())
        saved_path = code128.save(output_path.replace('.png', ''), 
                                  options={"module_height": 10, "font_size": 0})
        
        print(f"✅ Barcode generated from {barcode_type}: {barcode_data}")
        return saved_path, barcode_type, barcode_data
    except Exception as e:
        print(f"Barcode generation failed: {e}")
        return None, None, None

def generate_random_seven_number():
    """Generate a random 7-digit number."""
    return f"{random.randint(1000000, 9999999)}"

def format_date_with_month_abbr(date_str):
    """Convert date from dd/mm/yyyy to yyyy/Mon/dd format."""
    try:
        if date_str and re.match(r'\d{2}/\d{2}/\d{4}', date_str):
            day, month, year = map(int, date_str.split('/'))
            month_names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                          'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
            month_abbr = month_names[month - 1]
            return f"{year}/{month_abbr}/{day:02d}"
    except Exception as e:
        print(f"Date format error: {e}")
    return date_str

def format_fin_with_spaces(fin_number):
    """Format FIN number with spaces every 4 digits."""
    if fin_number and len(fin_number) >= 4:
        return ' '.join([fin_number[i:i+4] for i in range(0, len(fin_number), 4)])
    return fin_number

# ==================== TEMPLATE PASTING ====================

def paste_onto_template_enhanced(data, template_path, output_path='id_card_with_data.png', remove_bg=True):
    """
    Enhanced version with extracted QR code from PDF, barcode with FIN, Ethiopian date conversion.
    Uses dynamically extracted data - NO HARDCODED VALUES!
    """
    
    if not os.path.exists(template_path):
        print(f"❌ Template not found: {template_path}")
        return None
    
    template = Image.open(template_path)
    draw = ImageDraw.Draw(template)
    
    try:
        font_name = ImageFont.truetype("arialbd.ttf", 32)
        font_normal = ImageFont.truetype("arialbd.ttf", 32)
        font_small = ImageFont.truetype("arialbd.ttf", 26)
        font_very_small = ImageFont.truetype("arialbd.ttf", 18)
        font_barcode_label = ImageFont.truetype("arialbd.ttf", 21)
        font_smaller = ImageFont.truetype("arialbd.ttf", 22)
        
        try:
            font_amharic = ImageFont.truetype("fonts/AbyssinicaSIL-Bold.ttf", 32)
        except:
            try:
                font_amharic = ImageFont.truetype("NotoSansEthiopic-Bold.ttf", 30)
            except:
                try:
                    font_amharic = ImageFont.truetype("fonts/AbyssinicaSIL-Regular.ttf", 32)
                    print("⚠️ Bold Amharic font not found, using regular")
                except:
                    try:
                        font_amharic = ImageFont.truetype("NotoSansEthiopic-Regular.ttf", 30)
                    except:
                        font_amharic = ImageFont.load_default()
                        print("⚠️ Amharic font not found, using default")
    except Exception as e:
        print(f"⚠️ Font loading error: {e}, using defaults")
        font_name = ImageFont.load_default()
        font_normal = ImageFont.load_default()
        font_small = ImageFont.load_default()
        font_very_small = ImageFont.load_default()
        font_barcode_label = ImageFont.load_default()
        font_smaller = ImageFont.load_default()
        font_amharic = ImageFont.load_default()
    
    # Process photo with background removal and duplication
    if 'photo_path' in data and os.path.exists(data['photo_path']):
        try:
            photo_path = data['photo_path']
            
            # Load the photo
            if remove_bg and '_nobg' not in photo_path:
                nobg_path = photo_path.replace('.png', '_nobg.png')
                if os.path.exists(nobg_path):
                    photo = Image.open(nobg_path)
                    print("✅ Using pre-processed photo without background")
                else:
                    # Remove background using hair-preserving function
                    remove_background_preserve_hair(photo_path, nobg_path)
                    photo = Image.open(nobg_path)
                    print("✅ Background removed from photo (hair preserved)")
            else:
                photo = Image.open(photo_path)
            
            # Convert to grayscale if requested - preserve transparency
            if data.get('convert_photo_to_gray', False):
                if photo.mode == 'RGBA':
                    # Keep alpha channel when converting to grayscale
                    r, g, b, a = photo.split()
                    rgb_img = Image.merge('RGB', (r, g, b))
                    gray_img = rgb_img.convert('L')
                    photo = Image.merge('RGBA', (gray_img, gray_img, gray_img, a))
                    print("✅ Photo converted to grayscale (transparency preserved)")
                else:
                    # Simple conversion for RGB images
                    photo = photo.convert('L').convert('RGB')
                    print("✅ Photo converted to grayscale")
            
            # Ensure photo is in correct mode for pasting
            if template.mode == 'RGB' and photo.mode == 'RGBA':
                # Create white background for transparent areas
                background = Image.new('RGB', photo.size, (255, 255, 255))
                background.paste(photo, mask=photo.split()[3])
                photo = background
            
            # MAIN PHOTO
            main_photo = photo.resize((400, 423))
            template.paste(main_photo, (200, 187), mask=main_photo if main_photo.mode == 'RGBA' else None)
            print("✅ Main photo placed on template")
            
            # MINI PHOTO
            mini_photo = photo.resize((53, 80))
            template.paste(mini_photo, (898, 500), mask=mini_photo if mini_photo.mode == 'RGBA' else None)
            print("✅ Mini photo placed on template")
            
        except Exception as e:
            print(f"⚠️ Could not place photo: {e}")
 
    if 'qr_path' in data and os.path.exists(data['qr_path']):
        try:
            qr_image = Image.open(data['qr_path'])
            qr_image = qr_image.resize((550, 550))
            template.paste(qr_image, (1632, 50))
            print(f"✅ QR Code from PDF placed on template")
        except Exception as e:
            print(f"⚠️ Could not place QR code: {e}")
    else:
        print("⚠️ No QR code found in PDF")
    
    barcode_result = generate_barcode(data, os.path.join(os.path.dirname(output_path), 'temp_barcode.png'))
    if barcode_result and barcode_result[0]:
        barcode_file, barcode_type, barcode_value = barcode_result
        try:
            barcode_img = Image.open(barcode_file)
            barcode_img = barcode_img.resize((252, 40))
            template.paste(barcode_img, (488, 540))
            
            if barcode_type == "FIN":
                if len(barcode_value) > 8:
                    fin_display = ' '.join([barcode_value[i:i+4] for i in range(0, len(barcode_value), 4)])
                else:
                    fin_display = barcode_value
                draw.text((504, 520), f"FIN: {fin_display}", fill=(255, 0, 0), font=font_barcode_label)
                print(f"✅ FIN barcode placed")
            else:
                id_display = ' '.join([barcode_value[i:i+4] for i in range(0, len(barcode_value), 4)])
                draw.text((504, 520), f" {id_display}", fill=(0, 0, 0), font=font_barcode_label)
                print(f"✅ ID barcode placed")
        except Exception as e:
            print(f"⚠️ Could not place barcode: {e}")
    
    if data.get('date_of_birth_gc') and 'date_of_birth_ec' not in data:
        ec_dob = calculate_ethiopian_date(data['date_of_birth_gc'])
        if ec_dob:
            data['date_of_birth_ec_calculated'] = ec_dob
    
    if data.get('expiry_date') and 'expiry_date_ec' not in data:
        ec_expiry = calculate_ethiopian_date(data['expiry_date'])
        if ec_expiry:
            data['expiry_date_ec_calculated'] = ec_expiry
    
    if data.get('fin_manual'):
        formatted_fin = format_fin_with_spaces(data['fin_manual'])
        draw.text((1330, 565), f"{formatted_fin}", fill=(0, 0, 0), font=font_smaller)
        print(f"✅ Manual FIN placed")
    
    # Vertical Issue Date (GC & EC from regular extraction)
    if data.get('issue_date') and not data.get('issue_date_gc_manual'):
        issue_raw = data['issue_date']
        is_gc_format = re.match(r'\d{2}/\d{2}/\d{4}', issue_raw)
        is_ec_format = re.match(r'\d{4}/\d{2}/\d{2}', issue_raw)
        if is_gc_format:
            day, month, year = issue_raw.split('/')
            month_names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                          'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
            month_abbr = month_names[int(month) - 1]
            issue_gc_fmt = f"{year}/{month_abbr}/{int(day):02d}"
            
            temp_gc_img = Image.new('RGBA', (200, 100), (0, 0, 0, 0))
            temp_gc_draw = ImageDraw.Draw(temp_gc_img)
            temp_gc_draw.text((10, 40), issue_gc_fmt, fill=(0, 0, 0), font=font_barcode_label)
            gc_rotated = temp_gc_img.rotate(90, expand=True)
            template.paste(gc_rotated, (-5, 85), gc_rotated)
            print(f"✅ Issue Date (GC) placed vertically")
            
            issue_ec_converted = calculate_ethiopian_date(issue_raw)
            if issue_ec_converted:
                issue_ec_fmt = issue_ec_converted.replace('-', '/')
                temp_ec_img = Image.new('RGBA', (200, 100), (0, 0, 0, 0))
                temp_ec_draw = ImageDraw.Draw(temp_ec_img)
                temp_ec_draw.text((10, 40), issue_ec_fmt, fill=(0, 0, 0), font=font_barcode_label)
                ec_rotated = temp_ec_img.rotate(90, expand=True)
                template.paste(ec_rotated, (-5, 320), ec_rotated)
                print(f"✅ Issue Date (EC) placed vertically")
        elif is_ec_format:
            temp_ec_img = Image.new('RGBA', (200, 100), (0, 0, 0, 0))
            temp_ec_draw = ImageDraw.Draw(temp_ec_img)
            temp_ec_draw.text((10, 40), issue_raw, fill=(0, 0, 0), font=font_barcode_label)
            ec_rotated = temp_ec_img.rotate(90, expand=True)
            template.paste(ec_rotated, (-5, 85), ec_rotated)
            print(f"✅ Issue Date (EC) placed vertically")
    
    if data.get('issue_date_gc_manual'):
        issue_gc = data['issue_date_gc_manual']
        if re.match(r'\d{2}/\d{2}/\d{4}', issue_gc):
            day, month, year = map(int, issue_gc.split('/'))
            month_names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                          'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
            month_abbr = month_names[month - 1]
            issue_gc_formatted = f"{year}/{month_abbr}/{day:02d}"
        else:
            issue_gc_formatted = issue_gc
        
        issue_ec = data.get('issue_date_ec_manual', '')
        
        temp_gc_img = Image.new('RGBA', (200, 100), (0, 0, 0, 0))
        temp_gc_draw = ImageDraw.Draw(temp_gc_img)
        temp_gc_draw.text((10, 40), issue_gc_formatted, fill=(0, 0, 0), font=font_barcode_label)
        gc_rotated = temp_gc_img.rotate(90, expand=True)
        template.paste(gc_rotated, (-5, 85), gc_rotated)
        print(f"✅ Manual Issue Date (GC) placed rotated 90°")
        
        if issue_ec:
            temp_ec_img = Image.new('RGBA', (200, 100), (0, 0, 0, 0))
            temp_ec_draw = ImageDraw.Draw(temp_ec_img)
            temp_ec_draw.text((10, 40), issue_ec, fill=(0, 0, 0), font=font_barcode_label)
            ec_rotated = temp_ec_img.rotate(90, expand=True)
            template.paste(ec_rotated, (-5, 320), ec_rotated)
            print(f"✅ Manual Issue Date (EC) placed rotated 90°")
    
    if data.get('expiry_date_gc_manual'):
        expiry_gc = data['expiry_date_gc_manual']
        expiry_ec = data.get('expiry_date_ec_manual', '')
        if expiry_ec:
            draw.text((440, 450), f"{expiry_ec} | {expiry_gc}", fill=(0, 0, 0), font=font_normal)
        else:
            draw.text((515, 445), f"{expiry_gc}", fill=(0, 0, 0), font=font_normal)
        print(f"✅ Manual Expiry Date placed")
    
    random_number = generate_random_seven_number()
    draw.text((2020, 622), f"{random_number}", fill=(0, 0, 0), font=font_small)
    print(f"✅ Random 7-number generated and placed: {random_number}")
    
    text_positions = {
        'english_name': (440, 250, font_name, (0, 0, 0)),
        'amharic_name': (440, 205, font_amharic, (0, 0, 0)),
        'date_of_birth_gc': (440, 330, font_normal, (0, 0, 0)),
        'date_of_birth_ec': (590, 330, font_normal, (0, 0, 0)),
        'date_of_birth_ec_calculated': (560, 360, font_normal, (0, 0, 255)),
        'sex_am': (440, 385, font_amharic, (0, 0, 0)),
        'sex': (510, 390, font_normal, (0, 0, 0)),
        'fin': (500, 390, font_normal, (255, 0, 0)),
        'expiry_date': (300, 470, font_normal, (255, 0, 0)),
        'expiry_date_ec': (1000, 300, font_normal, (255, 0, 0)),
        'expiry_date_ec_calculated': (1000, 300, font_normal, (0, 0, 255)),
        'region_en': (1210, 300, font_normal, (0, 0, 0)),
        'region_am': (1210, 260, font_amharic, (0, 0, 0)),
        'subcity_en': (1210, 390, font_normal, (0, 0, 0)),
        'subcity_am': (1210, 350, font_amharic, (0, 0, 0)),
        'woreda_en': (1210, 500, font_normal, (0, 0, 0)),
        'woreda_am': (1210, 450, font_amharic, (0, 0, 0)),
        'nationality_am': (1210, 190, font_amharic, (0, 0, 0)),
        'nationality_en': (1345, 210, font_normal, (0, 0, 0)),
        'phone': (1210, 100, font_normal, (0, 0, 0)),
    }
    
    for field, (x, y, font, color) in text_positions.items():
        if field in data and data[field]:
            if field == 'date_of_birth_gc':
                dob_gc = data.get('date_of_birth_gc', '')
                dob_ec = data.get('date_of_birth_ec') or data.get('date_of_birth_ec_calculated', '')
                if dob_ec:
                    dob_ec_formatted = format_date_with_month_abbr(dob_ec)
                    draw.text((x, y), f"{dob_gc} | {dob_ec_formatted}", fill=color, font=font)
                else:
                    draw.text((x, y), f"DOB: {dob_gc}", fill=color, font=font)
            elif field == 'date_of_birth_ec' or field == 'date_of_birth_ec_calculated':
                continue
            elif field == 'sex_am' and data.get('sex'):
                sex_am = data.get('sex_am', '')
                sex_en = data.get('sex', '')
                if sex_am and sex_en:
                    draw.text((x, y), sex_am, fill=color, font=font_amharic)
                    bbox = draw.textbbox((x, y), sex_am, font=font_amharic)
                    amharic_width = bbox[2] - bbox[0]
                    draw.text((x + amharic_width + 10, y), f"|  {sex_en}", fill=color, font=font_normal)
                elif sex_am:
                    draw.text((x, y), sex_am, fill=color, font=font_amharic)
                elif sex_en:
                    draw.text((x, y), sex_en, fill=color, font=font_normal)
            elif field == 'sex':
                continue
            elif field == 'nationality_am' and data.get('nationality_en'):
                nationality_am = data.get('nationality_am', '')
                nationality_en = data.get('nationality_en', '')
                if nationality_am and nationality_en:
                    draw.text((x, y), nationality_am, fill=color, font=font_amharic)
                    bbox = draw.textbbox((x, y), nationality_am, font=font_amharic)
                    amharic_width = bbox[2] - bbox[0]
                    draw.text((x + amharic_width + 10, y), f"|  {nationality_en}", fill=color, font=font_normal)
                elif nationality_am:
                    draw.text((x, y), nationality_am, fill=color, font=font_amharic)
                elif nationality_en:
                    draw.text((x, y), nationality_en, fill=color, font=font_normal)
            elif field == 'nationality_en':
                continue
            elif field == 'fin':
                draw.text((x, y), f"FIN: {data[field]}", fill=color, font=font_normal)
            elif field == 'expiry_date':
                draw.text((x, y), f"Expires: {data[field]}", fill=color, font=font_normal)
            elif field == 'expiry_date_ec' or field == 'expiry_date_ec_calculated':
                # Skip individual EC expiry field if combined with GC
                if 'expiry_date' in data:
                    expiry_gc = data.get('expiry_date', '')
                    expiry_ec = data.get('expiry_date_ec') or data.get('expiry_date_ec_calculated', '')
                    if expiry_ec:
                        # This will be handled separately
                        pass
                else:
                    draw.text((x, y), f"Expires EC: {data[field]}", fill=color, font=font_normal)
            elif field in ('region_en', 'subcity_en', 'woreda_en'):
                max_w = 1632 - x - 10
                lines_text = wrap_text(draw, str(data[field]), font_normal, max_w)
                for i, line in enumerate(lines_text):
                    draw.text((x, y + i * 20), line, fill=color, font=font_normal)
            elif field in ('region_am', 'subcity_am', 'woreda_am'):
                max_w = 1632 - x - 10
                lines_text = wrap_text(draw, str(data[field]), font_amharic, max_w)
                for i, line in enumerate(lines_text):
                    draw.text((x, y + i * 20), line, fill=color, font=font_amharic)
            else:
                draw.text((x, y), str(data[field]), fill=color, font=font)
            
            print(f"✅ Placed {field} at ({x}, {y})")
    
    if data.get('expiry_date') and (data.get('expiry_date_ec') or data.get('expiry_date_ec_calculated')):
        expiry_gc = data.get('expiry_date', '')
        expiry_ec = data.get('expiry_date_ec') or data.get('expiry_date_ec_calculated', '')
        x, y, font, color = text_positions.get('expiry_date', (300, 470, font_normal, (255, 0, 0)))
        draw.text((x, y), f"Expires: {expiry_gc}  |  EC: {expiry_ec}", fill=color, font=font_normal)
        print(f"✅ Placed combined expiry date at ({x}, {y})")
    
    # Save with English name in filename
    english_name = data.get('english_name', 'id_card')
    safe_name = re.sub(r'[^\w\s-]', '', english_name).strip().replace(' ', '_')
    if safe_name:
        output_dir = os.path.dirname(output_path)
        extension = os.path.splitext(output_path)[1]
        new_output_path = os.path.join(output_dir, f"{safe_name}_ID_Card{extension}")
        output_path = new_output_path
    
    template.save(output_path, 'PNG', dpi=(300, 300))
    print(f"\n✅ Final ID Card saved to: {output_path}")
    
    for temp_file in ['temp_barcode.png']:
        temp_path = os.path.join(os.path.dirname(output_path), temp_file)
        if os.path.exists(temp_path):
            os.remove(temp_path)
    
    return output_path

# ==================== MAIN PROCESSING FUNCTION ====================

def process_pdf_enhanced(pdf_path, output_dir=None, template_path=None, 
                         remove_background=True, skip_manual=False, 
                         convert_photo_to_gray=False):
    """Main function with enhanced features including manual data entry."""
    print(f"\n📄 Processing PDF: {pdf_path}")
    print("-" * 50)
    
    lines = extract_text_lines(pdf_path)
    
    ocr_data = {}
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
        
        image_paths = extract_images_from_pdf(pdf_path, output_dir)
        
        for image_path in image_paths:
            ocr_text = perform_ocr_on_image(image_path, lang='am+en')
            if ocr_text:
                ocr_data.update(find_fin_and_dates_in_ocr(ocr_text))
    
    data = parse_id_data(lines, ocr_data)
    
    if not data:
        print("❌ No data extracted.")
        return
    
    if not skip_manual:
        manual_data = prompt_for_manual_data()
        
        if manual_data.get('fin_manual'):
            data['fin_manual'] = manual_data['fin_manual']
        if manual_data.get('issue_date_gc_manual'):
            data['issue_date_gc_manual'] = manual_data['issue_date_gc_manual']
        if manual_data.get('issue_date_ec_manual'):
            data['issue_date_ec_manual'] = manual_data['issue_date_ec_manual']
        if manual_data.get('expiry_date_gc_manual'):
            data['expiry_date_gc_manual'] = manual_data['expiry_date_gc_manual']
        if manual_data.get('expiry_date_ec_manual'):
            data['expiry_date_ec_manual'] = manual_data['expiry_date_ec_manual']
    
    if output_dir:
        photo_path = os.path.join(output_dir, f"photo.png")
        extracted_photo = extract_photo(pdf_path, photo_path, 
                                        remove_background=remove_background,
                                        convert_to_gray=convert_photo_to_gray)
        if extracted_photo:
            data['photo_path'] = extracted_photo
            data['convert_photo_to_gray'] = convert_photo_to_gray
            print(f"\n📸 Photo saved to {extracted_photo}")
        
        qr_path = extract_qr_from_pdf(pdf_path, output_dir)
        if qr_path:
            data['qr_path'] = qr_path
            print(f"\n📱 QR Code saved to {qr_path}")
    
    print_extracted_data(data)
    
    if output_dir:
        base = os.path.splitext(os.path.basename(pdf_path))[0]
        json_path = os.path.join(output_dir, f"{base}_data.json")
        save_data_to_json(data, json_path)
        
        if template_path and os.path.exists(template_path):
            card_path = os.path.join(output_dir, f"{base}_id_card_enhanced.png")
            paste_onto_template_enhanced(data, template_path, card_path, remove_bg=remove_background)
        else:
            print(f"\n⚠️ Template not found or not specified.")
            print(f"   Template path: {template_path}")
        
        print(f"\n✨ All files saved to: {output_dir}")
        print(f"   📄 JSON data: {json_path}")
        if 'photo_path' in data:
            print(f"   📸 Photo: {data['photo_path']}")
        if 'qr_path' in data:
            print(f"   📱 QR Code: {data['qr_path']}")

# ==================== IMAGE PROCESSING (for screenshots) ====================

def extract_photo_from_image_screenshot(source_path, output_path):
    """Extract photo region from a screenshot of an ID card using QR position as anchor."""
    import cv2
    import numpy as np
    img_cv = cv2.imread(source_path)
    if img_cv is None:
        return False
    h, w = img_cv.shape[:2]
    qr_top = None
    try:
        from PIL import Image as PILImage
        from pyzbar.pyzbar import decode
        pil_img = PILImage.open(source_path)
        qrs = decode(pil_img)
        if qrs:
            rect = qrs[0].rect
            qr_top = rect.top
    except:
        pass
    if qr_top is not None:
        search_y2 = max(0, qr_top - 20)
    else:
        search_y2 = int(h * 0.4)
    search_y1 = 0
    face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    gray = cv2.cvtColor(img_cv, cv2.COLOR_BGR2GRAY)
    faces = face_cascade.detectMultiScale(gray, 1.1, 4)
    min_face_h = int(h * 0.05)
    valid_faces = [(x, y, fw, fh) for (x, y, fw, fh) in faces if fh >= min_face_h and search_y1 <= y + fh // 2 <= search_y2]
    if valid_faces:
        x, y, fw, fh = valid_faces[0]
        cx, cy = x + fw // 2, y + fh // 2
        crop_w = int(fw * 2.0)
        top_ratio = 0.40
        max_y2 = search_y2
        if qr_top is not None:
            y1 = int((cy - top_ratio * max_y2) / (1 - top_ratio))
            y2 = max_y2
        else:
            crop_h = int(fh * 2.4)
            y1 = cy - int(crop_h * top_ratio)
            y2 = y1 + crop_h
        y1 = max(0, y1)
        x1 = cx - crop_w // 2
        x2 = x1 + crop_w
        if x1 < 0: x1, x2 = 0, crop_w
        if x2 > w: x2, x1 = w, w - crop_w
        if y2 > h: y2, y1 = h, h - (y2 - y1)
        x1, y1 = max(0, x1), max(0, y1)
        x2, y2 = min(w, x2), min(h, y2)
        crop = img_cv[y1:y2, x1:x2]
        if crop.size > 0:
            cv2.imwrite(output_path, crop)
            print(f"Photo extracted from screenshot: {crop.shape[1]}x{crop.shape[0]}")
            return True
    fallback_x1, fallback_x2 = 0, int(w * 0.55)
    fallback_y1, fallback_y2 = 0, (qr_top if qr_top else int(h * 0.35))
    if fallback_y2 > fallback_y1 and fallback_x2 > fallback_x1:
        crop = img_cv[fallback_y1:fallback_y2, fallback_x1:fallback_x2]
        cv2.imwrite(output_path, crop)
        print(f"Photo extracted via fallback: {crop.shape[1]}x{crop.shape[0]}")
        return True
    return False

def extract_qr_from_image_screenshot(source_path, output_path):
    """Extract QR code from a screenshot of an ID card."""
    import cv2
    img_cv = cv2.imread(source_path)
    if img_cv is None:
        return False
    try:
        detector = cv2.QRCodeDetector()
        retval, pts, _ = detector.detect(img_cv)
        if retval and pts is not None:
            pts = pts.astype(int)
            x, y = pts[0][0]
            x2, y2 = pts[0][2]
            x, y = max(0, x - 20), max(0, y - 20)
            x2 = min(img_cv.shape[1], x2 + 20)
            y2 = min(img_cv.shape[0], y2 + 20)
            crop = img_cv[y:y2, x:x2]
            cv2.imwrite(output_path, crop)
            print(f"QR extracted from screenshot")
            return True
    except:
        pass
    try:
        from pyzbar.pyzbar import decode
        from PIL import Image as PILImage
        pil_img = PILImage.open(source_path)
        qrs = decode(pil_img)
        if qrs:
            rect = qrs[0].rect
            x = max(0, rect.left - 20)
            y = max(0, rect.top - 20)
            x2 = min(img_cv.shape[1], rect.left + rect.width + 20)
            y2 = min(img_cv.shape[0], rect.top + rect.height + 20)
            crop = img_cv[y:y2, x:x2]
            cv2.imwrite(output_path, crop)
            print(f"QR extracted from screenshot via pyzbar")
            return True
    except:
        pass
    h, w = img_cv.shape[:2]
    crop = img_cv[int(h*0.6):h, int(w*0.5):w]
    cv2.imwrite(output_path, crop)
    return True

def process_screenshot(image_path, session_dir, remove_bg=True, grayscale=False):
    """Process an uploaded screenshot using the 4 extractors from generate_card.py."""
    from generate_card import extract_text_fields, extract_fin_and_dates, extract_photo, extract_qr, map_fields, remove_background_from_photo

    data = {}

    # Extractor 1: Full text fields
    print("[1/4] Extracting text fields...")
    fields = extract_text_fields(image_path)

    # Extractor 4: FIN & dates (supplements)
    print("[FIN/Dates] Extracting FIN and dates...")
    fin_data = extract_fin_and_dates(image_path)
    if fin_data.get('fin') and not fields.get('UIN'):
        fields['UIN'] = fin_data['fin']
    if fin_data.get('phone') and not fields.get('Phone Number'):
        fields['Phone Number'] = fin_data['phone']
    if fin_data.get('issue_date') and not fields.get('Issued Date'):
        fields['Issued Date'] = fin_data['issue_date']
    if fin_data.get('expiry_date') and not fields.get('Expiry Date'):
        fields['Expiry Date'] = fin_data['expiry_date']
    if fin_data.get('fan'):
        fields['FCN'] = fin_data['fan']

    # Map fields to card data
    mapped = map_fields(fields)
    data.update(mapped)

    # Compute expired dates
    if "Issued Date" in fields:
        parts = fields["Issued Date"].split("/")
        if len(parts) == 3:
            gc_year, gc_month, gc_day = int(parts[0]), int(parts[1]), int(parts[2])
            data["expired_date"] = f"{gc_year + 5}/{gc_month:02d}/{gc_day:02d}"
    if "Issued Date (E.C.)" in fields:
        parts = fields["Issued Date (E.C.)"].split("-")
        if len(parts) == 3:
            ec_year, ec_month, ec_day = int(parts[0]), int(parts[1]), int(parts[2])
            data["expired_date_ec"] = f"{ec_year + 5}-{ec_month:02d}-{ec_day:02d}"

    # Extractor 2: Photo
    print("\n[2/4] Extracting photo...")
    raw_photo = os.path.join(session_dir, 'photo_raw.png')
    extract_photo(image_path, raw_photo)
    if os.path.exists(raw_photo):
        if remove_bg:
            photo_out = os.path.join(session_dir, 'photo.png')
            remove_background_from_photo(raw_photo, photo_out)
        else:
            photo_out = raw_photo
        data['photo_path'] = photo_out
        data['convert_photo_to_gray'] = grayscale
        print(f"Photo saved: {photo_out}")

    # Extractor 3: QR
    print("\n[3/4] Extracting QR...")
    qr_out = os.path.join(session_dir, 'qr_code.png')
    extract_qr(image_path, qr_out)
    if os.path.exists(qr_out):
        data['qr_path'] = qr_out
        print(f"QR saved: {qr_out}")

    return data

# ==================== FLASK API ENDPOINTS ====================

@app.route('/')
def index():
    """Serve the main page"""
    return render_template('index.html')

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy', 
        'timestamp': datetime.now().isoformat(),
        'features': {
            'background_removal': REMBG_AVAILABLE,
            'ethiopian_date': ETHIOPIAN_DATE_AVAILABLE
        }
    })

@app.route('/api/process', methods=['POST'])
def process_id_card():
    """Main processing endpoint - uses your existing logic with hair-preserving background removal"""
    try:
        # Check if file was uploaded
        if 'file' not in request.files:
            return jsonify({'error': 'No file uploaded'}), 400
        
        file = request.files['file']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        if not allowed_file(file.filename):
            return jsonify({'error': 'Only PDF and image files (PNG, JPG) are accepted'}), 400
        
        ext = file.filename.rsplit('.', 1)[1].lower()
        is_image = ext in {'png', 'jpg', 'jpeg'}
        
        # Get processing options
        remove_bg = request.form.get('remove_bg', 'false').lower() == 'true'
        grayscale = request.form.get('grayscale', 'false').lower() == 'true'
        photo_mode = request.form.get('photo_mode', 'color')
        skip_manual = request.form.get('skip_manual', 'false').lower() == 'true'
        
        # Get manual data
        manual_data = {}
        if request.form.get('manual_fin'):
            manual_data['fin_manual'] = request.form.get('manual_fin')
        
        if request.form.get('manual_issue_date'):
            issue_date_gc = request.form.get('manual_issue_date')
            if validate_date(issue_date_gc):
                manual_data['issue_date_gc_manual'] = issue_date_gc
                ec_date = convert_gc_to_ec(issue_date_gc)
                if ec_date:
                    manual_data['issue_date_ec_manual'] = ec_date
                    print(f"✓ Issue Date converted: {issue_date_gc} -> EC: {ec_date}")

        if request.form.get('manual_expiry_date'):
            expiry_date_gc = request.form.get('manual_expiry_date')
            if validate_date(expiry_date_gc):
                manual_data['expiry_date_gc_manual'] = expiry_date_gc
                ec_date = convert_gc_to_ec(expiry_date_gc)
                if ec_date:
                    manual_data['expiry_date_ec_manual'] = ec_date
                    print(f"✓ Expiry Date converted: {expiry_date_gc} -> EC: {ec_date}")
        
        # Generate unique session ID
        session_id = str(uuid.uuid4())
        session_dir = os.path.join(app.config['PROCESSED_FOLDER'], session_id)
        os.makedirs(session_dir, exist_ok=True)
        
        # Save uploaded file
        filename = secure_filename(file.filename)
        file_path = os.path.join(session_dir, filename)
        file.save(file_path)

        if is_image:
            print(f"\n🖼 Processing screenshot: {file_path}")
            extracted_data = process_screenshot(file_path, session_dir, remove_bg, grayscale or photo_mode == 'gray')
            extracted_data.update(manual_data)
            # Base64 encode photo and QR for preview
            photo_path = extracted_data.get('photo_path')
            if photo_path and os.path.exists(photo_path):
                with open(photo_path, 'rb') as f:
                    extracted_data['photo_base64'] = base64.b64encode(f.read()).decode('utf-8')
            qr_path = extracted_data.get('qr_path')
            if qr_path and os.path.exists(qr_path):
                with open(qr_path, 'rb') as f:
                    extracted_data['qr_base64'] = base64.b64encode(f.read()).decode('utf-8')
        else:
            print(f"\n📄 Processing PDF: {file_path}")
            lines = extract_text_lines(file_path)
            ocr_data = {}
            image_paths = extract_images_from_pdf(file_path, session_dir)
            for image_path in image_paths:
                ocr_text = perform_ocr_on_image(image_path, lang='am+en')
                if ocr_text:
                    ocr_data.update(find_fin_and_dates_in_ocr(ocr_text))
            extracted_data = parse_id_data(lines, ocr_data)
            extracted_data.update(manual_data)
            
            photo_path = os.path.join(session_dir, 'photo.png')
            processed_photo = extract_photo(
                file_path, photo_path,
                remove_background=remove_bg,
                convert_to_gray=(grayscale or photo_mode == 'gray')
            )
            if processed_photo and os.path.exists(processed_photo):
                extracted_data['photo_path'] = processed_photo
                extracted_data['convert_photo_to_gray'] = (grayscale or photo_mode == 'gray')
                with open(processed_photo, 'rb') as f:
                    extracted_data['photo_base64'] = base64.b64encode(f.read()).decode('utf-8')
            
            qr_path = extract_qr_from_pdf(file_path, session_dir)
            if qr_path and os.path.exists(qr_path):
                extracted_data['qr_path'] = qr_path
                with open(qr_path, 'rb') as f:
                    extracted_data['qr_base64'] = base64.b64encode(f.read()).decode('utf-8')
        
        # Generate barcode using your existing function
        barcode_path = os.path.join(session_dir, 'barcode.png')
        barcode_file, barcode_type, barcode_value = generate_barcode(extracted_data, barcode_path)
        if barcode_file and os.path.exists(barcode_file):
            extracted_data['barcode_path'] = barcode_file
            with open(barcode_file, 'rb') as f:
                extracted_data['barcode_base64'] = base64.b64encode(f.read()).decode('utf-8')
        
        # Generate final ID card using your existing function
        template_path = os.path.join(app.config['TEMPLATE_FOLDER'], 'id_template.png')
        if os.path.exists(template_path):
            final_card_path = os.path.join(session_dir, 'final_id_card.png')
            final_card = paste_onto_template_enhanced(extracted_data, template_path, final_card_path, remove_bg)
            if final_card and os.path.exists(final_card):
                extracted_data['final_card_path'] = final_card
                with open(final_card, 'rb') as f:
                    extracted_data['final_card_base64'] = base64.b64encode(f.read()).decode('utf-8')
                # Also store the final filename with English name
                extracted_data['final_card_filename'] = os.path.basename(final_card)
        
        # If photo mode is 'both', generate grayscale version
        if photo_mode == 'both' and not grayscale:
            grayscale_photo = extract_photo(
                pdf_path,
                os.path.join(session_dir, 'photo_grayscale.png'),
                remove_background=remove_bg,
                convert_to_gray=True
            )
            if grayscale_photo and os.path.exists(grayscale_photo):
                with open(grayscale_photo, 'rb') as f:
                    extracted_data['grayscale_photo_base64'] = base64.b64encode(f.read()).decode('utf-8')
        
        # Print extracted data (for server logs)
        print_extracted_data(extracted_data)
        
        result = {
            'session_id': session_id,
            'status': 'completed',
            'data': extracted_data
        }
        
        # Remove file paths from response (keep base64)
        for key in list(result['data'].keys()):
            if key.endswith('_path'):
                del result['data'][key]
        
        return jsonify(result)
        
    except Exception as e:
        print(f"Error processing file: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@app.route('/api/download/<session_id>/<file_type>', methods=['GET'])
def download_file(session_id, file_type):
    """Download processed files"""
    session_dir = os.path.join(app.config['PROCESSED_FOLDER'], session_id)
    
    # Check if session directory exists
    if not os.path.exists(session_dir):
        return jsonify({'error': f'Session {session_id} not found'}), 404
    
    file_map = {
        'photo': 'photo.png',
        'qr': 'qr_code.png', 
        'barcode': 'barcode.png',
        'final': 'final_id_card.png',
        'grayscale': 'photo_grayscale.png'
    }
    
    filename = file_map.get(file_type)
    if not filename:
        return jsonify({'error': f'Invalid file type: {file_type}. Valid types: photo, qr, barcode, final, grayscale'}), 400
    
    # Look for the file (might have been renamed with English name)
    file_path = os.path.join(session_dir, filename)
    
    # If final card not found with default name, look for ID_Card files
    if file_type == 'final' and not os.path.exists(file_path):
        # Search for any file ending with _ID_Card.png in the session directory
        for f in os.listdir(session_dir):
            if f.endswith('_ID_Card.png'):
                file_path = os.path.join(session_dir, f)
                break
    
    if not os.path.exists(file_path):
        # List available files for debugging
        available_files = os.listdir(session_dir) if os.path.exists(session_dir) else []
        return jsonify({
            'error': f'File not found: {filename}',
            'session_id': session_id,
            'available_files': available_files
        }), 404
    
    # Send file with proper name
    download_name = f"{file_type}_{session_id}.png"
    return send_file(file_path, as_attachment=True, download_name=download_name)

@app.route('/api/session/<session_id>/files', methods=['GET'])
def list_session_files(session_id):
    """List all files in a session (for debugging)"""
    session_dir = os.path.join(app.config['PROCESSED_FOLDER'], session_id)
    
    if not os.path.exists(session_dir):
        return jsonify({'error': 'Session not found'}), 404
    
    files = os.listdir(session_dir)
    return jsonify({
        'session_id': session_id,
        'files': files,
        'file_count': len(files)
    })

@app.route('/api/cleanup/<session_id>', methods=['DELETE'])
def cleanup(session_id):
    """Clean up session files"""
    session_dir = os.path.join(app.config['PROCESSED_FOLDER'], session_id)
    try:
        if os.path.exists(session_dir):
            shutil.rmtree(session_dir)
        return jsonify({'status': 'cleaned'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    print("\n" + "="*70)
    print("🇪🇹 ETHIOPIAN ID CARD PROCESSOR API")
    print("="*70)
    print(f"📁 Upload folder: {os.path.abspath(app.config['UPLOAD_FOLDER'])}")
    print(f"📁 Processed folder: {os.path.abspath(app.config['PROCESSED_FOLDER'])}")
    print(f"📁 Template folder: {os.path.abspath(app.config['TEMPLATE_FOLDER'])}")
    print(f"\n✨ Features:")
    print(f"   - Background Removal: {'✅ Available (hair preserved)' if REMBG_AVAILABLE else '❌ Not installed'}")
    print(f"   - Ethiopian Date Conversion: {'✅ Available' if ETHIOPIAN_DATE_AVAILABLE else '⚠️ Using fallback'}")
    print(f"   - Enhanced OCR FIN Extraction: ✅ Robust with OCR error correction")
    print(f"\n🌐 Server running at: http://localhost:5000")
    print("="*70 + "\n")
    
    app.run(debug=True, host='0.0.0.0', port=5000)