#!/usr/bin/env python3
"""
Puts a built APK where the server hands it out, backend/public/download/NovaPlay.apk, and writes its version, read from
the APK itself, to backend/src/config/apkRelease.json. The server tells the apps that version is the latest
(GET /popups/app-version), so older installs are reminded to update after every release with nothing to set in the
admin panel, and the version it names is always the one it serves.

    python3 mobile/scripts/publish-apk.py mobile/android/app/build/outputs/apk/release/app-release.apk

Refused, with nothing changed, when the APK is not signed with the app's own key (it would not install over the
players' app) or is older than the APK it would replace. Commit both files together.
"""
import json
import os
import shutil
import subprocess
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TARGET = os.path.join(ROOT, 'backend', 'public', 'download', 'NovaPlay.apk')
RELEASE_JSON = os.path.join(ROOT, 'backend', 'src', 'config', 'apkRelease.json')
# The certificate every NovaPlay APK so far is signed with (mobile/android/app/debug.keystore).
CERT_SHA256 = 'fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c'


def apksigner():
    sdk = os.environ.get('ANDROID_HOME') or os.environ.get('ANDROID_SDK_ROOT') or os.path.expanduser('~/android-sdk')
    tools = os.path.join(sdk, 'build-tools')
    for version in sorted(os.listdir(tools) if os.path.isdir(tools) else [], reverse=True):
        path = os.path.join(tools, version, 'apksigner')
        if os.path.exists(path):
            return path
    return shutil.which('apksigner') or sys.exit('apksigner not found (Android SDK build-tools).')


def version_of(apk):
    with zipfile.ZipFile(apk) as z:
        config = json.loads(z.read('assets/app.config'))
    return config['version'], int(config['android']['versionCode'])


def parts(version):
    return [int(n) for n in version.split('.')]


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    apk = sys.argv[1]
    certs = subprocess.run([apksigner(), 'verify', '--print-certs', apk], capture_output=True, text=True)
    if certs.returncode != 0 or CERT_SHA256 not in certs.stdout.lower():
        sys.exit(f'{apk} is not signed with the app key (SHA-256 {CERT_SHA256}):\n{certs.stdout}{certs.stderr}')
    version, code = version_of(apk)
    if os.path.exists(TARGET):
        old_version, old_code = version_of(TARGET)
        if (parts(version), code) < (parts(old_version), old_code):
            sys.exit(f'{apk} is {version} ({code}), older than the APK it would replace: {old_version} ({old_code}).')
    shutil.copyfile(apk, TARGET)
    with open(RELEASE_JSON, 'w') as f:
        json.dump({'version': version, 'versionCode': code}, f, indent=2)
        f.write('\n')
    print(f'==> {os.path.relpath(TARGET, ROOT)} is now {version} ({code}); {os.path.relpath(RELEASE_JSON, ROOT)} says so.')


if __name__ == '__main__':
    main()
