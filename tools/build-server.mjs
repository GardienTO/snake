// Copie server/ dans build/, à la même profondeur : c'est là que Katal lance le serveur
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const build = path.join(root, 'build');
fs.rmSync(build, { recursive: true, force: true });
fs.cpSync(path.join(root, 'server'), build, { recursive: true });
