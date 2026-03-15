export interface PatchOccurrence {
  offset: number;
}

export interface FileDifference {
  offset: number;
  val1: number;
  val2: number;
}

export interface CompareResult {
  differences: FileDifference[];
  sizeDifference: {
    file1Size: number;
    file2Size: number;
  } | null;
}

const normalizePattern = (pattern: string) => pattern.replace(/\s+/g, '').toUpperCase();

export const validatePattern = (pattern: string): boolean => {
  const cleanPattern = normalizePattern(pattern);
  if (cleanPattern.length === 0 || cleanPattern.length % 2 !== 0) return false;

  for (let index = 0; index < cleanPattern.length; index += 2) {
    const pair = cleanPattern.slice(index, index + 2);
    if (pair === '??') {
      continue;
    }

    if (!/^[0-9A-F]{2}$/.test(pair)) {
      return false;
    }
  }

  return true;
};

const ensureValidPattern = (pattern: string, label: string) => {
  if (!validatePattern(pattern)) {
    throw new Error(`${label} must be a valid hex byte pattern.`);
  }
};

export const parsePattern = (pattern: string): (number | null)[] => {
  const cleanPattern = normalizePattern(pattern);
  const bytes: (number | null)[] = [];
  for (let i = 0; i < cleanPattern.length; i += 2) {
    const byteStr = cleanPattern.substring(i, i + 2);
    if (byteStr === '??') {
      bytes.push(null);
    } else {
      bytes.push(parseInt(byteStr, 16));
    }
  }
  return bytes;
};

export const ensureEqualPatternLength = (searchPattern: string, replacePattern: string) => {
  const searchLength = normalizePattern(searchPattern).length;
  const replaceLength = normalizePattern(replacePattern).length;

  if (searchLength !== replaceLength) {
    throw new Error('Search and replace patterns must have the same byte length.');
  }
};

export const searchBytes = (data: Uint8Array, pattern: string): number[] => {
  ensureValidPattern(pattern, 'Search pattern');
  const searchBytes = parsePattern(pattern);
  const occurrences: number[] = [];

  for (let i = 0; i <= data.length - searchBytes.length; i++) {
    let match = true;
    for (let j = 0; j < searchBytes.length; j++) {
      if (searchBytes[j] !== null && data[i + j] !== searchBytes[j]) {
        match = false;
        break;
      }
    }
    if (match) {
      occurrences.push(i);
    }
  }
  return occurrences;
};

export const applySearchReplace = (
  data: Uint8Array,
  searchPattern: string,
  replacePattern: string,
  firstOnly: boolean = false
): { patchedData: Uint8Array; occurrences: number[] } => {
  ensureValidPattern(searchPattern, 'Search pattern');
  ensureValidPattern(replacePattern, 'Replace pattern');
  ensureEqualPatternLength(searchPattern, replacePattern);

  const sBytes = parsePattern(searchPattern);
  const rBytes = parsePattern(replacePattern);

  const patchedData = new Uint8Array(data);
  const matchedOccurrences: number[] = [];

  for (let offset = 0; offset <= data.length - sBytes.length; offset++) {
    let matched = true;
    for (let index = 0; index < sBytes.length; index++) {
      if (sBytes[index] !== null && data[offset + index] !== sBytes[index]) {
        matched = false;
        break;
      }
    }

    if (!matched) {
      continue;
    }

    for (let index = 0; index < rBytes.length; index++) {
      if (rBytes[index] !== null) {
        patchedData[offset + index] = rBytes[index]!;
      }
    }

    matchedOccurrences.push(offset);
    if (firstOnly) break;
  }

  return { patchedData, occurrences: matchedOccurrences };
};

export const applyAddressPatch = (
  data: Uint8Array,
  address: string,
  newBytesPattern: string,
  expectedBytesPattern?: string
): Uint8Array => {
  ensureValidPattern(newBytesPattern, 'Replacement bytes');
  const addr = parseInt(address.replace(/^0x/i, ''), 16);
  const nBytes = parsePattern(newBytesPattern);

  if (Number.isNaN(addr) || addr < 0) {
    throw new Error('Address must be a valid hexadecimal offset.');
  }
  
  if (addr + nBytes.length > data.length) {
    throw new Error('Address patch exceeds data length.');
  }

  if (expectedBytesPattern && expectedBytesPattern.trim()) {
    ensureValidPattern(expectedBytesPattern, 'Expected bytes');
    const eBytes = parsePattern(expectedBytesPattern);
    for (let i = 0; i < eBytes.length; i++) {
      if (eBytes[i] !== null && data[addr + i] !== eBytes[i]) {
        throw new Error(
          `Verification failed at 0x${(addr + i).toString(16).toUpperCase()}: expected 0x${(eBytes[i] as number).toString(16).toUpperCase().padStart(2, '0')}, found 0x${data[addr + i].toString(16).toUpperCase().padStart(2, '0')}.`
        );
      }
    }
  }

  const patchedData = new Uint8Array(data);
  for (let i = 0; i < nBytes.length; i++) {
    if (nBytes[i] !== null) {
      patchedData[addr + i] = nBytes[i]!;
    }
  }
  return patchedData;
};

export const compareFiles = (
  data1: Uint8Array,
  data2: Uint8Array
): CompareResult => {
  const differences: FileDifference[] = [];
  const minLength = Math.min(data1.length, data2.length);

  for (let i = 0; i < minLength; i++) {
    if (data1[i] !== data2[i]) {
      differences.push({ offset: i, val1: data1[i], val2: data2[i] });
    }
  }

  return {
    differences,
    sizeDifference: data1.length === data2.length
      ? null
      : { file1Size: data1.length, file2Size: data2.length },
  };
};

export const calculateSHA256 = async (data: Uint8Array): Promise<string> => {
  const hashBuffer = await crypto.subtle.digest('SHA-256', data.buffer as ArrayBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return hashHex.toUpperCase();
};
