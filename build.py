# 群英戰記：把 dev.html 與它引用的 CSS、資料、美術、引擎 JS 內嵌成單一 index.html
# 缺少的美術檔（js/art/*.js）會被略過，引擎會以程式繪製替代。
# 美術檔若是「/*DATA*/{json}/*END*/」格式（JSON 放在敘述位置，直接執行會語法錯誤），
# 內嵌時改寫成 ART.add({json}, 'hint', true)，避免主控台出現 SyntaxError。
import io, re, os, json
os.chdir(os.path.dirname(os.path.abspath(__file__)))
src = io.open('dev.html', encoding='utf-8').read()
missing = []

def read(p):
    return io.open(p, encoding='utf-8').read()

def css(m):
    return '<style>\n' + read(m.group(1)) + '\n</style>'

def art_data(code, hint):
    """回傳把所有 /*DATA*/ 區塊轉成 ART.add(...) 的程式碼；沒有 DATA 區塊則回傳 None。"""
    parts, i = [], 0
    while True:
        a = code.find('/*DATA*/', i)
        if a < 0: break
        b = code.find('/*END*/', a)
        if b < 0: break
        raw = code[a + 8:b].strip().rstrip(';').strip()
        i = b + 7
        if not raw.startswith('{'): continue
        try:
            obj = json.loads(raw)
        except Exception as e:
            print('警告：%s 的 DATA 區塊無法解析（%s），略過' % (hint, e))
            continue
        parts.append('window.ART.add(%s,%s,true);' % (json.dumps(obj, ensure_ascii=False, separators=(',', ':')), json.dumps(hint)))
    return '\n'.join(parts) if parts else None

def js(m):
    attrs = m.group(0)
    path = re.search(r'src="([^"]+)"', attrs).group(1)
    art = re.search(r'data-art="([^"]+)"', attrs)
    if not os.path.exists(path):
        if art:
            missing.append(path)
            return ''
        raise SystemExit('找不到檔案：' + path)
    code = read(path)
    if art:
        conv = art_data(code, art.group(1))
        if conv is not None:
            code = conv
    code = code.replace('</script', '<\\/script')
    tag = '<script data-art="%s" data-inline="1">' % art.group(1) if art else '<script>'
    return tag + '/* ' + path + ' */\n' + code + '\n</script>'

out = re.sub(r'<link rel="stylesheet" href="([^"]+)">', css, src)
out = re.sub(r'<script[^>]*\ssrc="[^"]+"[^>]*></script>', js, out)
out = re.sub(r'\n{3,}', '\n\n', out)
io.open('index.html', 'w', encoding='utf-8', newline='\n').write(out)
print('index.html', round(len(out.encode('utf-8')) / 1024), 'KB')
if missing:
    print('略過缺少的美術檔（使用程式繪製替代）：', ', '.join(missing))
