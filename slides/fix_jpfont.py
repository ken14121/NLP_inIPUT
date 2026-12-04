"""pptx の日本語フォントを直す：テーマの東アジア用フォントを設定し、文字の言語を日本語にする。
使い方: python fix_jpfont.py in.pptx out.pptx "BIZ UDPゴシック"
"""
import re, sys, zipfile
src, dst, font = sys.argv[1], sys.argv[2], sys.argv[3]
zin = zipfile.ZipFile(src)
zout = zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED)
for item in zin.infolist():
    data = zin.read(item.filename)
    if item.filename.startswith("ppt/theme/") and item.filename.endswith(".xml"):
        t = data.decode("utf-8")
        t = t.replace('<a:ea typeface=""/>', f'<a:ea typeface="{font}"/>')
        t = re.sub(r'<a:font script="Jpan" typeface="[^"]*"/>', f'<a:font script="Jpan" typeface="{font}"/>', t)
        data = t.encode("utf-8")
    elif re.match(r"ppt/(slides|slideLayouts|slideMasters|notesSlides)/[^/]+\.xml$", item.filename):
        t = data.decode("utf-8")
        t = t.replace('lang="en-US"', 'lang="ja-JP" altLang="en-US"')
        data = t.encode("utf-8")
    zout.writestr(item, data)
zout.close()
print("wrote", dst)
