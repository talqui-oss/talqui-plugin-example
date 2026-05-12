import { uuidv7 } from 'uuidv7';

export class ID extends String {
  constructor() {
    super(uuidv7());
  }

  static validate(id: string): boolean {
    if (!id || typeof id !== 'string') return false;
    return id.length === 36 && /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
  }
}
