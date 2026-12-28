"""Compare release payloads without extracting untrusted tar paths or following links."""

from hashlib import sha256
from pathlib import PurePosixPath
import sys
import tarfile


def inventory(path):
    entries = {}
    remaining = 192 * 1024 * 1024
    with tarfile.open(path, 'r|gz') as archive:
        for member in archive:
            name = PurePosixPath(member.name)
            remaining -= member.size
            if (name.is_absolute() or '..' in name.parts or name in entries or
                    remaining < 0 or len(entries) >= 5000 or member.size < 0):
                raise ValueError('Unsafe archive member or size')
            if member.isdir() and member.size == 0:
                digest = None
            elif member.isfile():
                digest = sha256(archive.extractfile(member).read()).digest()
            else:
                raise ValueError('Expected only files and directories')
            entries[name] = (member.mode, digest)
    return entries


if __name__ == '__main__':
    expected, downloaded = sys.argv[1:]
    if inventory(expected) != inventory(downloaded):
        raise SystemExit('Release archive differs from the clean local build')
