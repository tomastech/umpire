"""Validate release payloads and stage regular marketplace files in a fresh directory."""

from hashlib import sha256
from pathlib import Path, PurePosixPath
import sys
import tarfile


def inventory(path, destination=None):
    entries = {}
    remaining = 192 * 1024 * 1024
    with tarfile.open(path, 'r|gz') as archive:
        for member in archive:
            name = PurePosixPath(member.name)
            remaining -= member.size
            if (name.is_absolute() or '..' in name.parts or name in entries or
                    any(part.lower() == '.git' or '\\' in part or ':' in part for part in name.parts) or
                    remaining < 0 or len(entries) >= 5000 or member.size < 0):
                raise ValueError('Unsafe archive member or size')
            if member.isdir() and member.size == 0:
                digest = None
            elif member.isfile() and name.parts:
                data = archive.extractfile(member).read()
                digest = sha256(data).digest()
                if destination:
                    if member.mode not in (0o644, 0o755):
                        raise ValueError('Unexpected marketplace permissions')
                    target = destination / name
                    target.parent.mkdir(parents=True, exist_ok=True)
                    with target.open('xb') as output:
                        output.write(data)
                    target.chmod(member.mode)
            else:
                raise ValueError('Expected only files and directories')
            entries[name] = (member.mode, digest)
    return entries


if __name__ == '__main__' and sys.argv[1] == '--stage':
    _, marketplace, cli, directory = sys.argv[1:]
    root = Path(directory)
    target = root / 'marketplace'
    target.mkdir()
    files = inventory(marketplace, target)
    package = inventory(cli, root)
    (root / 'package').rename(root / 'plugin')
    expected = {PurePosixPath('package') / path.relative_to('dist/plugin'): entry
                for path, entry in files.items() if path.parts[:2] == ('dist', 'plugin')}
    if package != expected:
        raise SystemExit('CLI and marketplace inventories differ')
elif __name__ == '__main__':
    expected, downloaded = sys.argv[1:]
    if inventory(expected) != inventory(downloaded):
        raise SystemExit('Release archive differs from the clean local build')
