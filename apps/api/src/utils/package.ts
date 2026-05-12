import { readFileSync } from 'fs';

class Package {
  pkg: { version: string; name: string; description: string };

  constructor() {
    this.pkg = JSON.parse(readFileSync('./package.json').toString());
  }

  get() {
    return this.pkg;
  }
}

export default new Package();
