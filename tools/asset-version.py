# Версия у своих стилей и скриптов в ссылках страниц: css/main.css?v=…, js/main.js?v=…
#
# Зачем: GitHub Pages разрешает браузеру хранить файлы 10 минут (max-age=600).
# После выкладки новая разметка приходила со старыми стилями, и страница
# «плыла», пока кэш не истечёт. Номер версии — первые 8 знаков хэша самого
# файла: файл поменялся — поменялась ссылка, и браузер берёт его заново;
# не поменялся — кэш работает как раньше.
#
# Запуск:
#   python tools/asset-version.py            — по файлам на диске
#   python tools/asset-version.py --staged   — по версии в индексе git; так его
#       зовёт хук .git/hooks/pre-commit, и изменённые страницы сам добавляет
#       в коммит. Хук лежит вне репозитория — на новой машине поставить заново:
#       python tools/asset-version.py --install-hook
import hashlib, pathlib, re, subprocess, sys

sys.stdout.reconfigure(encoding='utf-8')  # консоль Windows иначе падает на кириллице и роняет коммит

ROOT = pathlib.Path(__file__).resolve().parent.parent
ASSETS = ['css/main.css', 'js/main.js']
PAGES = sorted([*ROOT.glob('*.html'), *ROOT.glob('blog/*.html')])
HOOK = '#!/bin/sh\n# версии css/js в ссылках страниц — см. tools/asset-version.py\npython tools/asset-version.py --staged || exit 1\n'


def content(asset, staged):
    if staged:
        return subprocess.run(['git', 'show', ':' + asset], cwd=ROOT, capture_output=True, check=True).stdout
    return (ROOT / asset).read_bytes()


def main():
    if '--install-hook' in sys.argv:
        hook = ROOT / '.git' / 'hooks' / 'pre-commit'
        hook.write_text(HOOK, encoding='utf-8', newline='\n')
        print('хук установлен:', hook)
        return
    staged = '--staged' in sys.argv
    versions = {a: hashlib.sha1(content(a, staged)).hexdigest()[:8] for a in ASSETS}
    changed = []
    for page in PAGES:
        text = page.read_bytes().decode('utf-8')  # байты как есть — переводы строк не трогаем
        new = text
        for asset, v in versions.items():
            new = re.sub(r'((?:href|src)="(?:\.\./)?' + re.escape(asset) + r')(?:\?v=[0-9a-f]*)?"', r'\1?v=' + v + '"', new)
        if new != text:
            page.write_bytes(new.encode('utf-8'))
            changed.append(page)
    if staged and changed:
        subprocess.run(['git', 'add', '--', *map(str, changed)], cwd=ROOT, check=True)
    print('версии:', ', '.join(f'{a}?v={v}' for a, v in versions.items()),
          '| обновлено страниц:', len(changed))


main()
