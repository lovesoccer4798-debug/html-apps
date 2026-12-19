"""Run with Unihan.zip from https://www.unicode.org/Public/17.0.0/ucd/ ."""
import json
import re
import sys
import zipfile
from pathlib import Path

readings = {}
with zipfile.ZipFile(sys.argv[1]) as archive:
    for line in archive.read('Unihan_Readings.txt').decode().splitlines():
        if '\tkJapanese\t' not in line:
            continue
        code, _, text = line.split('\t')
        char = chr(int(code[2:], 16))
        try:
            char.encode('cp932')
        except UnicodeEncodeError:
            continue
        kana = ''.join(chr(ord(c)-96) if 'ァ' <= c <= 'ヶ' else c for c in text)
        values = dict.fromkeys(re.findall('[ぁ-ゖー]+', kana))
        if values:
            readings[char] = ' '.join(values)

target = Path(__file__).resolve().parents[1] / 'vendor' / 'readings.js'
target.write_text('// Unicode 17.0 Unihan kJapanese, see UNICODE-LICENSE.txt and tests/build-readings.py\n'
                  + 'const KANJI_READINGS = ' + json.dumps(readings, ensure_ascii=False, indent=1) + ';\n')
