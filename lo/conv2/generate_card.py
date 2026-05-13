import json
import re
import os
import random
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import pytesseract
from deep_translator import GoogleTranslator
from ethiopian_date import EthiopianDateConverter
import barcode
from barcode.writer import ImageWriter

if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))

# ==================== UTILITY FUNCTIONS ====================

def generate_random_seven_number():
    return f"{random.randint(1000000, 9999999)}"

def format_date_with_month_abbr(date_str):
    try:
        if date_str and re.match(r'\d{2}/\d{2}/\d{4}', date_str):
            day, month, year = map(int, date_str.split('/'))
            month_names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                          'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
            month_abbr = month_names[month - 1]
            return f"{year}/{month_abbr}/{day:02d}"
    except:
        pass
    return date_str

def format_fin_with_spaces(fin_number):
    if fin_number and len(fin_number) >= 4:
        return ' '.join([fin_number[i:i+4] for i in range(0, len(fin_number), 4)])
    return fin_number

def generate_barcode(data, output_path, preferred_key='fcn', label='FCN'):
    try:
        barcode_data = data.get(preferred_key)
        if not barcode_data:
            return None, None, None
        barcode_data = str(barcode_data).replace(' ', '')
        code128 = barcode.get('code128', barcode_data, writer=ImageWriter())
        saved_path = code128.save(output_path.replace('.png', ''),
                                  options={"module_height": 10, "font_size": 0})
        return saved_path, label, barcode_data
    except Exception as e:
        print(f"Barcode generation failed: {e}")
        return None, None, None

def remove_background_from_photo(input_path, output_path):
    try:
        from rembg import remove, new_session
        session = new_session('u2net_human_seg')
        with open(input_path, 'rb') as f:
            data = remove(
                f.read(),
                session=session,
                alpha_matting=True,
                alpha_matting_foreground_threshold=240,
                alpha_matting_background_threshold=10,
                alpha_matting_erode_size=5,
                post_process_mask=True
            )
        with open(output_path, 'wb') as f:
            f.write(data)
        print(f"Background removed: {output_path}")
        return output_path
    except Exception as e:
        print(f"Background removal failed: {e}, using original")
        import shutil
        shutil.copy(input_path, output_path)
        return output_path

def wrap_text(draw, text, font, max_width):
    lines = []
    for word in text.split():
        if not lines:
            lines.append(word)
        else:
            candidate = lines[-1] + " " + word
            w = draw.textbbox((0, 0), candidate, font=font)[2]
            if w <= max_width:
                lines[-1] = candidate
            else:
                lines.append(word)
    return lines

# ==================== EXTRACTOR 1: TEXT FIELDS ====================

LATIN_TO_ETHIOPIC = {
    "a": "አ", "u": "ኡ", "i": "ኢ", "e": "ኤ", "o": "ኦ",
    "ba": "በ", "be": "ቤ", "bi": "ቢ", "bo": "ቦ", "bu": "ቡ",
    "da": "ዳ", "de": "ዴ", "di": "ዲ", "do": "ዶ", "du": "ዱ",
    "fa": "ፋ", "fe": "ፌ", "fi": "ፊ", "fo": "ፎ", "fu": "ፉ",
    "ga": "ጋ", "ge": "ጌ", "gi": "ጊ", "go": "ጎ", "gu": "ጉ",
    "ha": "ሀ", "he": "ሄ", "hi": "ሂ", "ho": "ሆ", "hu": "ሁ",
    "ja": "ጃ", "je": "ጄ", "ji": "ጂ", "jo": "ጆ", "ju": "ጁ",
    "ka": "ካ", "ke": "ኬ", "ki": "ኪ", "ko": "ኮ", "ku": "ኩ",
    "la": "ላ", "le": "ሌ", "li": "ሊ", "lo": "ሎ", "lu": "ሉ",
    "ma": "ማ", "me": "ሜ", "mi": "ሚ", "mo": "ሞ", "mu": "ሙ",
    "na": "ና", "ne": "ኔ", "ni": "ኒ", "no": "ኖ", "nu": "ኑ",
    "ra": "ራ", "re": "ሬ", "ri": "ሪ", "ro": "ሮ", "ru": "ሩ",
    "sa": "ሳ", "se": "ሴ", "si": "ሲ", "so": "ሶ", "su": "ሱ",
    "sha": "ሻ", "she": "ሼ", "shi": "ሺ", "sho": "ሾ", "shu": "ሹ",
    "ta": "ታ", "te": "ቴ", "ti": "ቲ", "to": "ቶ", "tu": "ቱ",
    "cha": "ቻ", "che": "ቼ", "chi": "ቺ", "cho": "ቾ", "chu": "ቹ",
    "wa": "ዋ", "we": "ዌ", "wi": "ዊ", "wo": "ወ",
    "ya": "ያ", "ye": "የ", "yi": "ዪ", "yo": "ዮ", "yu": "ዩ",
    "za": "ዛ", "ze": "ዜ", "zi": "ዚ", "zo": "ዞ", "zu": "ዙ",
    "qa": "ቃ", "qe": "ቄ", "qi": "ቂ", "qo": "ቆ", "qu": "ቁ",
    "tsa": "ጻ", "tse": "ጼ", "tsi": "ጺ", "tso": "ጾ", "tsu": "ጹ",
    "r": "ር", "n": "ን", "m": "ም", "l": "ል", "t": "ት",
    "s": "ስ", "k": "ክ", "b": "ብ", "h": "ህ", "z": "ዝ",
    "f": "ፍ", "w": "ው", "y": "ይ",
}

def transliterate_latin_to_ethiopic(word):
    if not word:
        return word
    word_lower = word.lower()
    result = []
    i = 0
    while i < len(word_lower):
        matched = False
        for length in (3, 2, 1):
            if i + length <= len(word_lower):
                chunk = word_lower[i:i+length]
                if chunk in LATIN_TO_ETHIOPIC:
                    result.append(LATIN_TO_ETHIOPIC[chunk])
                    i += length
                    matched = True
                    break
        if not matched:
            result.append(word[i])
            i += 1
    return "".join(result)

def extract_text_fields(image_path, show_raw=False):
    fields = {}
    img = Image.open(image_path)
    all_text = pytesseract.image_to_string(img, lang="en")
    if show_raw:
        print(f"\n=== RAW OCR TEXT from {os.path.basename(image_path)} ===")
        print(all_text)
        print("=== END RAW OCR TEXT ===\n")
    all_text = re.sub(r'\(Fh', '', all_text)
    all_text = re.sub(r'\(5', '', all_text)
    all_text = re.sub(r'715@OM- MEA all al', '', all_text)
    all_text = re.sub(r'7:15 DOR e MEAs all al', '', all_text)
    all_text = re.sub(r'[€]', '', all_text)
    all_text = re.sub(r'\n{3,}', '\n\n', all_text)

    lines = [l.strip() for l in all_text.split('\n') if l.strip()]
    known_fields = [
        "Full Name", "Gender", "Email", "Date Of Birth",
        "Nationality", "Region", "Zone", "Woreda",
        "UIN", "FCN", "FIN", "Issued Date"
    ]
    i = 0
    while i < len(lines):
        for field in known_fields:
            if lines[i] == field and i + 1 < len(lines):
                val = lines[i + 1]
                j = i + 2
                while j < len(lines) and lines[j] not in known_fields:
                    val += " " + lines[j]
                    j += 1
                fields[field] = val
                break
        i += 1
    fields.pop("Email", None)

    for k in fields:
        fields[k] = re.sub(r'\s+II\s*@?\)?\s*<?\s*$', '', fields[k])
        fields[k] = re.sub(r'\s*[\(\[].*?[\)\]]', '', fields[k])
        fields[k] = fields[k].strip()
    if "FCN" in fields:
        fields["FCN"] = re.sub(r'\D', '', fields["FCN"])

    converter = EthiopianDateConverter()
    for date_field in ["Date Of Birth", "Issued Date"]:
        if date_field in fields:
            try:
                parts = fields[date_field].split("/")
                if len(parts) == 3:
                    gc_year, gc_month, gc_day = int(parts[0]), int(parts[1]), int(parts[2])
                    ec_date = converter.to_ethiopian(gc_year, gc_month, gc_day)
                    fields[f"{date_field} (E.C.)"] = str(ec_date)
            except:
                fields[f"{date_field} (E.C.)"] = "error"

    if "Woreda" in fields:
        fields["Woreda"] = re.sub(r'[II<>O]', '', fields["Woreda"]).strip()

    translator = GoogleTranslator(source='en', target='am')
    translate_fields = ["Full Name", "Gender", "Nationality", "Region", "Zone", "Woreda"]
    for field in translate_fields:
        if field in fields:
            try:
                if field == "Full Name":
                    parts = fields[field].split()
                    am_parts = []
                    for p in parts:
                        t = translator.translate(p)
                        if t == p:
                            t = transliterate_latin_to_ethiopic(p)
                        am_parts.append(t)
                    tr = " ".join(am_parts)
                else:
                    val = fields[field]
                    if field == "Woreda":
                        val = val.replace(" Woreda", "").replace("Woreda", "").strip()
                    tr = translator.translate(val)
                fields[field + " (አማርኛ)"] = tr
            except:
                pass

    print(f"Extracted {len(fields)} text fields")
    return fields

# ==================== EXTRACTOR 2: PHOTO ====================

def extract_photo(image_path, output_path):
    img_cv = cv2.imread(image_path)
    if img_cv is None:
        print(f"Cannot read image: {image_path}")
        return False
    h, w = img_cv.shape[:2]

    qr_top = None
    try:
        from PIL import Image as PILImage
        from pyzbar.pyzbar import decode
        pil_img = PILImage.open(image_path)
        qrs = decode(pil_img)
        if qrs:
            qr_top = qrs[0].rect.top
            print(f"QR anchor for photo crop: top={qr_top}")
    except:
        pass

    search_y2 = max(0, qr_top - 20) if qr_top is not None else int(h * 0.4)
    search_y1 = 0

    face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    gray = cv2.cvtColor(img_cv, cv2.COLOR_BGR2GRAY)
    faces = face_cascade.detectMultiScale(gray, 1.1, 4)
    min_face_h = int(h * 0.05)
    valid_faces = [
        (x, y, fw, fh) for (x, y, fw, fh) in faces
        if fh >= min_face_h and search_y1 <= y + fh // 2 <= search_y2
    ]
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
            print(f"Photo cropped: {crop.shape[1]}x{crop.shape[0]}")
            return True

    if qr_top is not None:
        x1, x2 = 0, int(w * 0.55)
        y1, y2 = 0, max_y2
    else:
        x1, x2 = 0, int(w * 0.5)
        y1, y2 = 0, int(h * 0.35)
    if y2 > y1 and x2 > x1:
        crop = img_cv[y1:y2, x1:x2]
        cv2.imwrite(output_path, crop)
        print(f"Photo cropped (fallback): {crop.shape[1]}x{crop.shape[0]}")
        return True
    return False

# ==================== EXTRACTOR 3: QR CODE ====================

def extract_qr(image_path, output_path):
    img_cv = cv2.imread(image_path)
    if img_cv is None:
        return False
    try:
        detector = cv2.QRCodeDetector()
        retval, pts, _ = detector.detect(img_cv)
        if retval and pts is not None:
            pts = pts.astype(int)
            x, y = pts[0][0]
            x2, y2 = pts[0][2]
            x = max(0, x - 20)
            y = max(0, y - 20)
            x2 = min(img_cv.shape[1], x2 + 20)
            y2 = min(img_cv.shape[0], y2 + 20)
            crop = img_cv[y:y2, x:x2]
            cv2.imwrite(output_path, crop)
            print(f"QR extracted")
            return True
    except:
        pass
    try:
        from pyzbar.pyzbar import decode
        pil_img = Image.open(image_path)
        qrs = decode(pil_img)
        if qrs:
            rect = qrs[0].rect
            x = max(0, rect.left - 20)
            y = max(0, rect.top - 20)
            x2 = min(img_cv.shape[1], rect.left + rect.width + 20)
            y2 = min(img_cv.shape[0], rect.top + rect.height + 20)
            crop = img_cv[y:y2, x:x2]
            cv2.imwrite(output_path, crop)
            print(f"QR extracted via pyzbar")
            return True
    except:
        pass
    h, w = img_cv.shape[:2]
    crop = img_cv[int(h*0.6):h, int(w*0.5):w]
    cv2.imwrite(output_path, crop)
    print(f"QR cropped (fallback)")
    return True

# ==================== EXTRACTOR 4: FIN & DATES ====================

def clean_ocr_numeric(text):
    corrections = {
        'O': '0', 'o': '0', 'I': '1', 'l': '1', 'L': '1',
        'S': '5', 's': '5', 'B': '8', 'Z': '2', 'z': '2',
        'A': '4', 'G': '6', 'T': '7',
    }
    for wrong, correct in corrections.items():
        text = text.replace(wrong, correct)
    return text

def extract_fin_and_dates(image_path):
    data = {}
    img = Image.open(image_path)
    ocr_text = pytesseract.image_to_string(img, lang="am+en")
    lines = ocr_text.split('\n')
    full_text = ' '.join(lines)
    compact_text = re.sub(r'\s+', '', full_text)

    fin_patterns = [
        r'[ፊፌ][ን]\s*[:#]?\s*([\dOIlSBZ\s]{8,16})',
        r'\bFIN\s*[:#]?\s*([\dOIlSBZ\s]{8,16})',
        r'\bF\.?I\.?N\.?\s*[:#]?\s*([\dOIlSBZ\s]{8,16})',
    ]
    for pattern in fin_patterns:
        match = re.search(pattern, full_text, re.IGNORECASE)
        if match:
            cleaned = clean_ocr_numeric(re.sub(r'[^\w]', '', match.group(1)))
            digits_only = re.sub(r'\D', '', cleaned)
            if 8 <= len(digits_only) <= 16:
                data['fin'] = digits_only
                print(f"FIN: {digits_only}")
                break

    fan_patterns = [
        r'[ፋ][ን]\s*[:#]?\s*([\dOIlSBZ\s]{14,18})',
        r'\bFAN\s*[:#]?\s*([\dOIlSBZ\s]{14,18})',
        r'\bF\.?A\.?N\.?\s*[:#]?\s*([\dOIlSBZ\s]{14,18})',
        r'\bID\s*No\.?\s*[:#]?\s*([\dOIlSBZ\s]{14,18})',
        r'(\d{4}\s*\d{4}\s*\d{4}\s*\d{4})',
        r'(\d{16})',
    ]
    for pattern in fan_patterns:
        match = re.search(pattern, full_text, re.IGNORECASE) or re.search(pattern, compact_text, re.IGNORECASE)
        if match:
            cleaned = clean_ocr_numeric(re.sub(r'[^\w]', '', match.group(1)))
            digits_only = re.sub(r'\D', '', cleaned)
            if 14 <= len(digits_only) <= 18:
                data['fan'] = digits_only
                print(f"FAN: {digits_only}")
                break

    date_patterns_gc = [
        r'(\d{1,2}[/.-]\d{1,2}[/.-]\d{4})',
        r'(\d{4}[/.-]\d{1,2}[/.-]\d{1,2})',
    ]
    issue_keywords = ['የተሰጠበት', 'Date of Issue', 'Issue Date', 'Issued', 'የወጣበት', 'ቀን']
    expiry_keywords = ['ጊዜው', 'የሚያበቃበት', 'Expiry', 'Expiration', 'የሚያበቃ', 'Valid Until']

    for line in lines:
        if any(kw in line for kw in issue_keywords):
            for pattern in date_patterns_gc:
                match = re.search(pattern, line)
                if match:
                    date_str = match.group(1).replace('-', '/').replace('.', '/')
                    data['issue_date'] = date_str
                    print(f"Issue Date: {date_str}")
                    break
        if any(kw in line for kw in expiry_keywords):
            for pattern in date_patterns_gc:
                match = re.search(pattern, line)
                if match:
                    date_str = match.group(1).replace('-', '/').replace('.', '/')
                    data['expiry_date'] = date_str
                    print(f"Expiry Date: {date_str}")
                    break

    phone_match = re.search(r'(09|07)\d{8}', full_text)
    if phone_match:
        data['phone'] = phone_match.group(0)
        print(f"Phone: {data['phone']}")

    for line in lines:
        if 'ኢትዮጵያዊ' in line:
            parts = line.split()
            if parts:
                data['nationality_am'] = parts[0]
                print(f"Nationality (Amharic): {data['nationality_am']}")
                if len(parts) > 1 and 'woreda_am' not in data:
                    w = ' '.join(parts[1:]).strip()
                    if w and len(w) > 2:
                        data['woreda_am'] = w
                        print(f"Woreda (Amharic, from nationality line): {data['woreda_am']}")
                break

    for line in lines:
        woreda_match = re.search(r'ወረዳ\s*[:#]?\s*([\u1200-\u137F\w\s]+)', line)
        if woreda_match:
            w = woreda_match.group(1).strip()
            if w and len(w) > 1:
                data['woreda_am'] = w
                print(f"Woreda (Amharic, from ወረዳ label): {data['woreda_am']}")
                break

    for line in lines:
        woreda_en_match = re.search(r'\bWoreda\s*[:#]?\s*([A-Za-z0-9\s]+)', line, re.IGNORECASE)
        if woreda_en_match:
            w = woreda_en_match.group(1).strip()
            if w and len(w) > 1 and 'woreda_en' not in data:
                data['woreda_en'] = w
                print(f"Woreda (English, from label): {data['woreda_en']}")
                break

    for line in lines:
        if 'ወንድ' in line or 'ሴት' in line:
            parts = line.split()
            if parts:
                data['sex_am'] = parts[0]
                data['sex'] = 'Male' if parts[0] == 'ወንድ' else 'Female'
                print(f"Sex: {data['sex']} ({parts[0]})")
                if len(parts) > 1 and 'subcity_am' not in data:
                    data['subcity_am'] = ' '.join(parts[1:])
                    print(f"Subcity (Amharic): {data['subcity_am']}")
                break

    if 'woreda_am' not in data:
        sex_line_idx = next((i for i, l in enumerate(lines) if 'ወንድ' in l or 'ሴት' in l), -1)
        if sex_line_idx >= 0:
            subcity_line_idx = sex_line_idx + 1
            if 'subcity_am' not in data and subcity_line_idx < len(lines):
                sub_candidate = lines[subcity_line_idx].strip()
                if re.search(r'[\u1200-\u137F]', sub_candidate) and not re.search(r'\d{4}', sub_candidate):
                    sub_clean = re.sub(r'[^\w\s]', '', sub_candidate).strip()
                    if sub_clean and len(sub_clean) > 1:
                        data['subcity_am'] = sub_clean
                        print(f"Subcity (Amharic, below sex line): {data['subcity_am']}")
            woreda_line_idx = subcity_line_idx + 1
            if woreda_line_idx < len(lines):
                wor_candidate = lines[woreda_line_idx].strip()
                if re.search(r'[\u1200-\u137F]', wor_candidate) and not re.search(r'\d{4}', wor_candidate):
                    wor_clean = re.sub(r'[^\w\s]', '', wor_candidate).strip()
                    if wor_clean and len(wor_clean) > 1 and wor_clean not in data.get('subcity_am', ''):
                        data['woreda_am'] = wor_clean
                        print(f"Woreda (Amharic, below sex line): {data['woreda_am']}")

    for line in lines:
        if 'Ethiopian' in line:
            parts = line.split()
            if parts and parts[0] == 'Ethiopian':
                data['nationality_en'] = parts[0]
                print(f"Nationality (English): {data['nationality_en']}")
                if len(parts) > 1 and 'woreda_en' not in data:
                    remaining = ' '.join(parts[1:])
                    if remaining and not re.search(r'Digital|ID|Card', remaining, re.IGNORECASE):
                        data['woreda_en'] = remaining
                        print(f"Woreda (English, from Ethiopian line): {data['woreda_en']}")
                break

    region_keywords_am = ['ክልል', 'አዲስ', 'አበባ', 'ኦሮሚያ', 'አማራ', 'ትግራይ', 'ደቡብ']
    for line in lines:
        if any(kw in line for kw in region_keywords_am):
            cleaned = re.sub(r'\d{2}/\d{2}/\d{4}', '', line)
            cleaned = re.sub(r'\d{4}/\d{2}/\d{2}', '', cleaned)
            cleaned = cleaned.strip()
            if cleaned and len(cleaned) > 2:
                data['region_am'] = cleaned
                print(f"Region (Amharic): {data['region_am']}")
                break

    strip_symbols = re.compile(r'[|]')
    for key in ('woreda_am', 'woreda_en', 'nationality_am', 'nationality_en',
                'region_am', 'subcity_am', 'sex_am', 'sex'):
        if key in data and data[key]:
            data[key] = strip_symbols.sub('', data[key]).strip()

    return data

# ==================== TEMPLATE PASTING ====================

def paste_onto_template(data, template_path, output_path='output.png'):
    if not os.path.exists(template_path):
        print(f"Template not found: {template_path}")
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
            font_amharic = ImageFont.truetype("AbyssinicaSIL-Regular.ttf", 32)
        except:
            font_amharic = ImageFont.load_default()
    except:
        font_name = font_normal = font_small = font_very_small = ImageFont.load_default()
        font_barcode_label = font_smaller = font_amharic = ImageFont.load_default()

    if 'photo_path' in data and os.path.exists(data['photo_path']):
        try:
            photo = Image.open(data['photo_path'])
            print(f"Photo mode={photo.mode}, grayscale={data.get('photo_grayscale')}")
            if data.get('photo_grayscale') and photo.mode == 'RGBA':
                r, g, b, a = photo.split()
                gray = Image.merge('RGB', (r, g, b)).convert('L')
                photo = Image.merge('RGBA', (gray, gray, gray, a))
                print("Photo converted to grayscale with alpha preserved")
            if template.mode == 'RGB' and photo.mode == 'RGBA':
                bg = Image.new('RGB', photo.size, (255, 255, 255))
                bg.paste(photo, mask=photo.split()[3])
                photo = bg
                print("Photo composited onto white bg")
            main_img = photo.copy()
            main_photo = main_img.resize((415, 460))
            template.paste(main_photo, (55, 155), mask=main_photo if main_photo.mode == 'RGBA' else None)
            mini_img = photo.copy()
            mini_photo = mini_img.resize((140, 160))
            template.paste(mini_photo, (855, 470), mask=mini_photo if mini_photo.mode == 'RGBA' else None)
            print("Photos placed on template")
        except Exception as e:
            print(f"Could not place photo: {e}")

    if 'qr_path' in data and os.path.exists(data['qr_path']):
        try:
            qr_image = Image.open(data['qr_path'])
            qr_image = qr_image.resize((550, 550))
            template.paste(qr_image, (1632, 50))
        except Exception as e:
            print(f"Could not place QR: {e}")

    barcode_result = generate_barcode(data, os.path.join(os.path.dirname(output_path), 'temp_barcode.png'))
    if barcode_result and barcode_result[0]:
        try:
            barcode_img = Image.open(barcode_result[0])
            barcode_img = barcode_img.resize((252, 40))
            template.paste(barcode_img, (488, 540))
            fcn_display = format_fin_with_spaces(barcode_result[2])
            draw.text((504, 520), f" {fcn_display}", fill=(0, 0, 0), font=font_barcode_label)
        except Exception as e:
            print(f"Could not place barcode: {e}")

    if data.get('fin'):
        uin_display = format_fin_with_spaces(data['fin'])
        draw.text((1325, 567), f" {uin_display}", fill=(0, 0, 0), font=font_smaller)

    random_number = generate_random_seven_number()
    draw.text((2020, 622), f"{random_number}", fill=(0, 0, 0), font=font_small)

    text_positions = {
        'english_name': (440, 250, font_name, (0, 0, 0)),
        'amharic_name': (440, 205, font_amharic, (0, 0, 0)),
        'date_of_birth_gc': (440, 330, font_normal, (0, 0, 0)),
        'date_of_birth_ec': (590, 330, font_normal, (0, 0, 0)),
        'sex_am': (440, 385, font_amharic, (0, 0, 0)),
        'sex': (510, 390, font_normal, (0, 0, 0)),
        'expired_date': (445, 460, font_normal, (0, 0, 0)),
        'expired_date_ec': (445, 460, font_normal, (0, 0, 0)),
        'region_en': (1210, 300, font_normal, (0, 0, 0)),
        'region_am': (1210, 255, font_amharic, (0, 0, 0)),
        'subcity_en': (1210, 390, font_normal, (0, 0, 0)),
        'subcity_am': (1210, 345, font_amharic, (0, 0, 0)),
        'woreda_en': (1210, 505, font_normal, (0, 0, 0)),
        'woreda_am': (1210, 465, font_amharic, (0, 0, 0)),
        'nationality_am': (1210, 190, font_amharic, (0, 0, 0)),
        'nationality_en': (1345, 220, font_normal, (0, 0, 0)),
        'phone': (1210, 100, font_normal, (0, 0, 0)),
    }

    for field, (x, y, font, color) in text_positions.items():
        if field not in data or not data[field]:
            continue
        if field == 'date_of_birth_gc':
            dob_gc = data.get('date_of_birth_gc', '')
            dob_ec = data.get('date_of_birth_ec', '')
            if dob_ec:
                dob_ec_fmt = format_date_with_month_abbr(dob_ec)
                draw.text((x, y), f"{dob_gc} | {dob_ec_fmt}", fill=color, font=font)
            else:
                draw.text((x, y), f"DOB: {dob_gc}", fill=color, font=font)
        elif field == 'date_of_birth_ec':
            continue
        elif field == 'sex_am' and data.get('sex'):
            sex_am = data.get('sex_am', '')
            sex_en = data.get('sex', '')
            if sex_am and sex_en:
                draw.text((x, y), sex_am, fill=color, font=font_amharic)
                bbox = draw.textbbox((x, y), sex_am, font=font_amharic)
                aw = bbox[2] - bbox[0]
                draw.text((x + aw + 10, y), f"|  {sex_en}", fill=color, font=font_normal)
            elif sex_am:
                draw.text((x, y), sex_am, fill=color, font=font_amharic)
            elif sex_en:
                draw.text((x, y), sex_en, fill=color, font=font_normal)
        elif field == 'sex':
            continue
        elif field == 'nationality_am' and data.get('nationality_en'):
            nat_am = data.get('nationality_am', '')
            nat_en = data.get('nationality_en', '')
            if nat_am and nat_en:
                draw.text((x, y), nat_am, fill=color, font=font_amharic)
                bbox = draw.textbbox((x, y), nat_am, font=font_amharic)
                aw = bbox[2] - bbox[0]
                draw.text((x + aw + 10, y), f"|  {nat_en}", fill=color, font=font_normal)
            elif nat_am:
                draw.text((x, y), nat_am, fill=color, font=font_amharic)
            elif nat_en:
                draw.text((x, y), nat_en, fill=color, font=font_normal)
        elif field == 'nationality_en':
            continue
        elif field == 'expired_date':
            exp_gc = data.get('expired_date', '')
            exp_ec = data.get('expired_date_ec', '')
            if exp_ec:
                exp_ec_fmt = format_date_with_month_abbr(exp_ec)
                draw.text((x, y), f"{exp_gc} | {exp_ec_fmt}", fill=color, font=font_normal)
            else:
                draw.text((x, y), f"Expired: {exp_gc}", fill=color, font=font_normal)
        elif field == 'expired_date_ec':
            continue
        elif field == 'region_en':
            max_w = 1632 - x - 10
            lines_text = wrap_text(draw, str(data[field]), font_normal, max_w)
            for i, line in enumerate(lines_text):
                draw.text((x, y + i * 20), line, fill=color, font=font_normal)
        elif field == 'region_am':
            max_w = 1632 - x - 10
            lines_text = wrap_text(draw, str(data[field]), font_amharic, max_w)
            for i, line in enumerate(lines_text):
                draw.text((x, y + i * 20), line, fill=color, font=font_amharic)
        elif field == 'subcity_en':
            max_w = 1632 - x - 10
            lines_text = wrap_text(draw, str(data[field]), font_normal, max_w)
            for i, line in enumerate(lines_text):
                draw.text((x, y + i * 33), line, fill=color, font=font_normal)
        elif field == 'subcity_am':
            max_w = 1632 - x - 10
            lines_text = wrap_text(draw, str(data[field]), font_amharic, max_w)
            for i, line in enumerate(lines_text):
                draw.text((x, y + i * 20), line, fill=color, font=font_amharic)
        elif field == 'woreda_en':
            max_w = 1632 - x - 10
            lines_text = wrap_text(draw, str(data[field]), font_normal, max_w)
            for i, line in enumerate(lines_text):
                draw.text((x, y + i * 20), line, fill=color, font=font_normal)
        elif field == 'woreda_am':
            max_w = 1632 - x - 10
            lines_text = wrap_text(draw, str(data[field]), font_amharic, max_w)
            for i, line in enumerate(lines_text):
                draw.text((x, y + i * 20), line, fill=color, font=font_amharic)
        else:
            draw.text((x, y), str(data[field]), fill=color, font=font)

    if data.get('issue_date'):
        issue_raw = data['issue_date']
        if re.match(r'\d{2}/\d{2}/\d{4}', issue_raw):
            day, month, year = issue_raw.split('/')
            month_names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                          'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
            month_abbr = month_names[int(month) - 1]
            issue_gc_fmt = f"{year}/{month_abbr}/{int(day):02d}"
        elif re.match(r'\d{4}/\d{2}/\d{2}', issue_raw):
            year, month, day = issue_raw.split('/')
            month_names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                          'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
            month_abbr = month_names[int(month) - 1]
            issue_gc_fmt = f"{year}/{month_abbr}/{int(day):02d}"
        else:
            issue_gc_fmt = issue_raw
        temp_gc = Image.new('RGBA', (200, 100), (0, 0, 0, 0))
        temp_gc_draw = ImageDraw.Draw(temp_gc)
        temp_gc_draw.text((10, 40), issue_gc_fmt, fill=(0, 0, 0), font=font_barcode_label)
        gc_rotated = temp_gc.rotate(90, expand=True)
        template.paste(gc_rotated, (-5, 85), gc_rotated)
        print("Issue Date (GC) placed vertically")

    if data.get('issue_date_ec'):
        issue_ec_fmt = data['issue_date_ec'].replace('-', '/')
        temp_ec = Image.new('RGBA', (200, 100), (0, 0, 0, 0))
        temp_ec_draw = ImageDraw.Draw(temp_ec)
        temp_ec_draw.text((10, 40), issue_ec_fmt, fill=(0, 0, 0), font=font_barcode_label)
        ec_rotated = temp_ec.rotate(90, expand=True)
        template.paste(ec_rotated, (-5, 320), ec_rotated)
        print("Issue Date (EC) placed vertically")

    template.save(output_path, 'PNG', dpi=(300, 300))
    print(f"Final card saved to: {output_path}")

    for temp_file in ['temp_barcode.png']:
        temp_path = os.path.join(os.path.dirname(output_path), temp_file)
        if os.path.exists(temp_path):
            os.remove(temp_path)

    return output_path

# ==================== DATA MAPPING ====================

def map_fields(fields):
    m = {
        "english_name": fields.get("Full Name"),
        "amharic_name": fields.get("Full Name (አማርኛ)"),
        "sex": fields.get("Gender"),
        "sex_am": fields.get("Gender (አማርኛ)"),
        "nationality_en": fields.get("Nationality"),
        "nationality_am": fields.get("Nationality (አማርኛ)"),
        "region_en": fields.get("Region"),
        "region_am": fields.get("Region (አማርኛ)"),
        "subcity_en": fields.get("Zone"),
        "subcity_am": fields.get("Zone (አማርኛ)"),
        "woreda_en": fields.get("Woreda"),
        "woreda_am": fields.get("Woreda (አማርኛ)"),
        "date_of_birth_gc": fields.get("Date Of Birth"),
        "date_of_birth_ec": fields.get("Date Of Birth (E.C.)"),
        "issue_date": fields.get("Issued Date"),
        "issue_date_ec": fields.get("Issued Date (E.C.)"),
        "fin": fields.get("UIN"),
        "fcn": fields.get("FCN"),
        "phone": fields.get("Phone Number"),
    }
    return {k: v for k, v in m.items() if v}

# ==================== MAIN ====================

def main():
    import argparse
    parser = argparse.ArgumentParser(description="Generate ID card from a screenshot image")
    parser.add_argument("image", nargs="?", default="screenshot.png",
                        help="Path to the ID card screenshot image (default: screenshot.png)")
    parser.add_argument("--output", "-o", default="output.png",
                        help="Output card path (default: output.png)")
    parser.add_argument("--no-bg-remove", action="store_true",
                        help="Skip background removal from photo")
    args = parser.parse_args()

    if not os.path.exists(args.image):
        print(f"Error: Image not found: {args.image}")
        print("Usage: python generate_card.py <image_path>")
        return

    print("=" * 60)
    print("ETHIOPIAN ID CARD GENERATOR")
    print("=" * 60)
    print(f"Input: {args.image}")

    # Extractor 1: Text fields
    print("\n[1/4] Extracting text fields via OCR...")
    fields = extract_text_fields(args.image)

    # Extractor 4: FIN & Dates (supplements Extractor 1)
    print("\n[FIN/Dates] Extracting FIN and dates...")
    fin_data = extract_fin_and_dates(args.image)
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

    with open("output.json", "w", encoding="utf-8") as f:
        json.dump(fields, f, indent=2, ensure_ascii=False)
    print("Fields saved to output.json")

    # Extractor 2: Photo
    print("\n[2/4] Extracting photo...")
    extract_photo(args.image, "photo_raw.png")

    print("[Photo] Removing background...")
    if not args.no_bg_remove:
        remove_background_from_photo("photo_raw.png", "photo.png")
    else:
        import shutil
        shutil.copy("photo_raw.png", "photo.png")

    # Extractor 3: QR
    print("\n[3/4] Extracting QR code...")
    extract_qr(args.image, "qr.png")

    # Render
    print("\n[4/4] Rendering onto template...")
    mapped = map_fields(fields)

    if "Issued Date" in fields:
        parts = fields["Issued Date"].split("/")
        if len(parts) == 3:
            gc_year, gc_month, gc_day = int(parts[0]), int(parts[1]), int(parts[2])
            mapped["expired_date"] = f"{gc_year + 5}/{gc_month:02d}/{gc_day:02d}"
    if "Issued Date (E.C.)" in fields:
        parts = fields["Issued Date (E.C.)"].split("-")
        if len(parts) == 3:
            ec_year, ec_month, ec_day = int(parts[0]), int(parts[1]), int(parts[2])
            ec_date = f"{ec_year + 5}-{ec_month:02d}-{ec_day:02d}"
            mapped["expired_date_ec"] = ec_date

    mapped["photo_path"] = "photo.png"
    mapped["qr_path"] = "qr.png"

    paste_onto_template(mapped, "template.png", args.output)

    print("\n" + "=" * 60)
    print(f"DONE! {args.output} and output.json created")
    print("=" * 60)

if __name__ == "__main__":
    main()
