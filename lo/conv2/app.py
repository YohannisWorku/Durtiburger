import os
import json
import uuid
import base64
from flask import Flask, request, jsonify, send_file, render_template
from flask_cors import CORS
from werkzeug.utils import secure_filename
from generate_card import (
    extract_text_fields,
    extract_photo,
    extract_qr,
    extract_fin_and_dates,
    map_fields,
    paste_onto_template,
    remove_background_from_photo,
)

app = Flask(__name__)
CORS(app)
app.secret_key = os.urandom(24)

app.config['MAX_CONTENT_LENGTH'] = 200 * 1024 * 1024
app.config['PROCESSED_FOLDER'] = 'processed'
app.config['TEMPLATE_FOLDER'] = 'templates'

os.makedirs(app.config['PROCESSED_FOLDER'], exist_ok=True)

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg'}

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/process', methods=['POST'])
def process_cards():
    text1_file = request.files.get('text1')
    text2_file = request.files.get('text2')
    fin_file = request.files.get('fin_phone')
    photo_file = request.files.get('photo_qr')

    slots = {'text1': text1_file, 'text2': text2_file, 'fin_phone': fin_file, 'photo_qr': photo_file}
    missing = [k for k, v in slots.items() if not v or not v.filename]
    if missing:
        return jsonify({'error': f'Missing images: {", ".join(missing)}'}), 400

    invalid = [k for k, v in slots.items() if not allowed_file(v.filename)]
    if invalid:
        return jsonify({'error': f'Invalid file types for: {", ".join(invalid)}'}), 400

    session_id = str(uuid.uuid4())
    work_dir = os.path.join(app.config['PROCESSED_FOLDER'], session_id)
    os.makedirs(work_dir, exist_ok=True)

    template_path = os.path.join(app.config['TEMPLATE_FOLDER'], 'id_template.png')
    if not os.path.exists(template_path):
        template_path = 'template.png'

    try:
        # Step 1: OCR text1
        ext1 = text1_file.filename.rsplit('.', 1)[1].lower()
        text1_path = os.path.join(work_dir, f'text1.{ext1}')
        text1_file.save(text1_path)
        fields = extract_text_fields(text1_path, show_raw=True)

        # Step 2: OCR text2 - supplement missing fields
        ext2 = text2_file.filename.rsplit('.', 1)[1].lower()
        text2_path = os.path.join(work_dir, f'text2.{ext2}')
        text2_file.save(text2_path)
        fields2 = extract_text_fields(text2_path)
        for k, v in fields2.items():
            if k not in fields or not fields[k]:
                fields[k] = v

        # Step 3: Extract FIN + phone from fin_phone image
        ext_fin = fin_file.filename.rsplit('.', 1)[1].lower()
        fin_path = os.path.join(work_dir, f'fin_phone.{ext_fin}')
        fin_file.save(fin_path)
        fin_data = extract_fin_and_dates(fin_path)
        fields3 = extract_text_fields(fin_path, show_raw=True)

        fin_extracted = fin_data.get('fin')
        uin_from_card = fields.get('UIN')

        fin_mismatch = False
        if fin_extracted and uin_from_card and fin_extracted != uin_from_card:
            fin_mismatch = True

        if fin_extracted and not uin_from_card:
            fields['UIN'] = fin_extracted
        if fin_data.get('phone') and not fields.get('Phone Number'):
            fields['Phone Number'] = fin_data['phone']
        if fin_data.get('issue_date') and not fields.get('Issued Date'):
            fields['Issued Date'] = fin_data['issue_date']
        if fin_data.get('expiry_date') and not fields.get('Expiry Date'):
            fields['Expiry Date'] = fin_data['expiry_date']
        if fin_data.get('fan') and not fields.get('FCN'):
            fields['FCN'] = fin_data['fan']

        # Woreda comparison: text1+text2 vs text3 (English OCR) vs fin_phone (Amharic OCR)
        woreda_from_card_am = fields.get('Woreda (አማርኛ)')
        woreda_from_card_en = fields.get('Woreda')
        woreda_from_text3_am = fields3.get('Woreda (አማርኛ)')
        woreda_from_text3_en = fields3.get('Woreda')
        woreda_from_fin_am = fin_data.get('woreda_am')
        woreda_from_fin_en = fin_data.get('woreda_en')

        woreda_mismatch = False
        all_woreda_am = [v for v in [woreda_from_card_am, woreda_from_text3_am, woreda_from_fin_am] if v]
        if len(set(all_woreda_am)) > 1:
            woreda_mismatch = True

        best_am = max(all_woreda_am, key=len) if all_woreda_am else None
        if best_am:
            fields['Woreda (አማርኛ)'] = best_am

        all_woreda_en = [v for v in [woreda_from_card_en, woreda_from_text3_en, woreda_from_fin_en] if v]
        best_en = max(all_woreda_en, key=len) if all_woreda_en else None
        if best_en:
            fields['Woreda'] = best_en
        if fin_data.get('nationality_am') and not fields.get('Nationality (አማርኛ)'):
            fields['Nationality (አማርኛ)'] = fin_data['nationality_am']
        if fin_data.get('nationality_en') and not fields.get('Nationality'):
            fields['Nationality'] = fin_data['nationality_en']
        if fin_data.get('region_am') and not fields.get('Region (አማርኛ)'):
            fields['Region (አማርኛ)'] = fin_data['region_am']
        if fin_data.get('subcity_am') and not fields.get('Zone (አማርኛ)'):
            fields['Zone (አማርኛ)'] = fin_data['subcity_am']
        if fin_data.get('sex_am') and not fields.get('Gender (አማርኛ)'):
            fields['Gender (አማርኛ)'] = fin_data['sex_am']
        if fin_data.get('sex') and not fields.get('Gender'):
            fields['Gender'] = fin_data['sex']

        # Step 4: Extract photo + QR from photo_qr image
        ext_photo = photo_file.filename.rsplit('.', 1)[1].lower()
        photo_path = os.path.join(work_dir, f'photo_qr.{ext_photo}')
        photo_file.save(photo_path)

        photo_grayscale = request.form.get('photo_grayscale', '0') == '1'
        print(f"photo_grayscale from form: '{request.form.get('photo_grayscale', '0')}' -> {photo_grayscale}")

        extract_photo(photo_path, os.path.join(work_dir, 'photo_raw.png'))
        remove_background_from_photo(os.path.join(work_dir, 'photo_raw.png'), os.path.join(work_dir, 'photo.png'))
        extract_qr(photo_path, os.path.join(work_dir, 'qr.png'))

        # Step 5: Map and render
        mapped = map_fields(fields)

        if 'Issued Date' in fields:
            parts = fields['Issued Date'].split('/')
            if len(parts) == 3:
                gc_year, gc_month, gc_day = int(parts[0]), int(parts[1]), int(parts[2])
                mapped['expired_date'] = f'{gc_year + 5}/{gc_month:02d}/{gc_day:02d}'
        if 'Issued Date (E.C.)' in fields:
            parts = fields['Issued Date (E.C.)'].split('-')
            if len(parts) == 3:
                ec_year, ec_month, ec_day = int(parts[0]), int(parts[1]), int(parts[2])
                ec_date = f'{ec_year + 5}-{ec_month:02d}-{ec_day:02d}'
                mapped['expired_date_ec'] = ec_date

        mapped['photo_path'] = os.path.join(work_dir, 'photo.png')
        mapped['qr_path'] = os.path.join(work_dir, 'qr.png')
        mapped['photo_grayscale'] = photo_grayscale

        output_card_path = os.path.join(work_dir, 'output.png')
        paste_onto_template(mapped, template_path, output_card_path)

        with open(output_card_path, 'rb') as f:
            card_b64 = base64.b64encode(f.read()).decode()

        clean_data = {}
        for key in ['english_name', 'amharic_name', 'sex', 'sex_am', 'nationality_en', 'nationality_am',
                     'region_en', 'region_am', 'subcity_en', 'subcity_am', 'woreda_en', 'woreda_am',
                     'date_of_birth_gc', 'date_of_birth_ec', 'issue_date', 'issue_date_ec',
                     'expired_date', 'expired_date_ec', 'fin', 'fcn', 'phone']:
            if key in mapped and mapped[key]:
                clean_data[key] = str(mapped[key])

        return jsonify({
            'session_id': session_id,
            'data': clean_data,
            'data_raw': {k: str(v) for k, v in fields.items()},
            'final_card_base64': card_b64,
            'fin_mismatch': fin_mismatch,
            'fin_extracted': fin_extracted,
            'uin_extracted': uin_from_card,
            'woreda_mismatch': woreda_mismatch,
            'woreda_from_fin_am': woreda_from_fin_am,
            'woreda_from_card_am': woreda_from_card_am,
            'woreda_from_text3_am': woreda_from_text3_am,
        })

    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/download/<session_id>')
def download_file(session_id):
    work_dir = os.path.join(app.config['PROCESSED_FOLDER'], session_id)
    path = os.path.join(work_dir, 'output.png')
    if not os.path.exists(path):
        return jsonify({'error': 'File not found'}), 404
    return send_file(path, as_attachment=True, download_name='id_card.png')

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
