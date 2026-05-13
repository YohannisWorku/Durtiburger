import json
import re
from PIL import Image
import pytesseract
from deep_translator import GoogleTranslator
from ethiopian_date import EthiopianDateConverter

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

images = ["1.jpg", "2.jpg"]
all_text = ""

for img_path in images:
    img = Image.open(img_path)
    text = pytesseract.image_to_string(img, lang="en")
    all_text += text + "\n"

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

fields = {}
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

# OCR image 4 for phone number and FIN
img4 = Image.open("4.jpg")
text4 = pytesseract.image_to_string(img4, lang="en")
phone_match = re.search(r'(09|07)\d{8}', text4)
if phone_match:
    fields["Phone Number"] = phone_match.group(0)

fin_match = re.search(r'FIN\s*((?:\d\s?){10,})', text4)
if fin_match:
    fin_val = fin_match.group(1).replace(" ", "").strip()
    if len(fin_val) >= 10:
        fields["UIN"] = fin_val

if "FCN" in fields:
    fields["FCN"] = re.sub(r'\D', '', fields["FCN"])

for k in fields:
    fields[k] = re.sub(r'\s+II\s*@?\)?\s*<?\s*$', '', fields[k])
    fields[k] = fields[k].strip()

converter = EthiopianDateConverter()

for date_field in ["Date Of Birth", "Issued Date"]:
    if date_field in fields:
        try:
            parts = fields[date_field].split("/")
            if len(parts) == 3:
                gc_year, gc_month, gc_day = int(parts[0]), int(parts[1]), int(parts[2])
                ec_date = converter.to_ethiopian(gc_year, gc_month, gc_day)
                fields[f"{date_field} (E.C.)"] = str(ec_date)
        except Exception as e:
            fields[f"{date_field} (E.C.)"] = f"error: {e}"

translate_fields = ["Full Name", "Gender", "Nationality", "Region", "Zone", "Woreda"]
translator = GoogleTranslator(source='en', target='am')

translated = {}
for field in translate_fields:
    if field in fields:
        translated[field] = fields[field]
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
            translated[field + " (አማርኛ)"] = tr
        except Exception as e:
            translated[field + " (አማርኛ)"] = f"error: {e}"

for field in fields:
    if field not in translate_fields:
        translated[field] = fields[field]

with open("output.json", "w", encoding="utf-8") as f:
    json.dump(translated, f, indent=2, ensure_ascii=False)

try:
    print(json.dumps(translated, indent=2, ensure_ascii=False))
except:
    print("Output saved to output.json (contains Amharic text - console doesn't support display)")
