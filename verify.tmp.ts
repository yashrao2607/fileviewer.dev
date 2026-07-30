import { convert } from './src/lib/conversion/conversionEngine';
import { PAIR_CONTENT } from './src/seo/pages/conversionContent';
import type { FileFormat } from './src/types/file';

let bad = 0;
for (const [key, content] of Object.entries(PAIR_CONTENT)) {
  const [from, to] = key.split('->') as [FileFormat, FileFormat];
  const result = convert(content.example.input, from, to);
  const actual = (result.output ?? `ERROR: ${result.errors.join('; ')}`).trim();
  const expected = content.example.output.trim();
  if (actual !== expected) {
    bad++;
    console.log(`\n=== ${key} MISMATCH ===`);
    console.log('--- input ---');
    console.log(content.example.input);
    console.log('--- expected ---');
    console.log(JSON.stringify(expected));
    console.log('--- actual ---');
    console.log(JSON.stringify(actual));
  }
}
console.log(`\n${bad} of ${Object.keys(PAIR_CONTENT).length} mismatched`);
