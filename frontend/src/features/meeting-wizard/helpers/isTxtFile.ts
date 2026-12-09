export const isTxtFile = (file: File): boolean =>
  file.name.toLowerCase().endsWith('.txt');
