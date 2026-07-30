import { CONVERSION_MATRIX } from './src/lib/formats/conversionMatrix';
for (const e of CONVERSION_MATRIX) {
  console.log(`${e.from}->${e.to}  lossless=${e.lossless}  |  ${e.notes}`);
}
console.log('total', CONVERSION_MATRIX.length);
